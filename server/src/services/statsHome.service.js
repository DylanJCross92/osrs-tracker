import { pool } from '../db.js'
import { INTERACTION_EVENT } from '../utils/journeys.js'
import { personLabel } from '../utils/personLabel.js'
import { SQL_STATS_TODAY, STATS_TZ, sqlStatsDay, statsDay } from '../utils/statsDay.js'
import { CHART_DAYS, SHARE_EVENT_KINDS, summarizeHome, summarizeSharers, summarizeVisitors } from '../utils/statsHome.js'
import { searchVisitors } from './events.service.js'

// The front of the statistics page (see utils/statsHome.js). The database is small, so events are first reduced to one row per person, and
// per person and kind of step, before anything is counted.

const PERSON = `COALESCE('a:' || e.account_id, 'a:' || vl.account_id, 'v:' || e.visitor_id)`
const FROM = 'FROM events e LEFT JOIN visitor_links vl ON vl.visitor_id = e.visitor_id'
const KNOWN = 'e.at IS NOT NULL AND (e.account_id IS NOT NULL OR e.visitor_id IS NOT NULL)'
// The first part of the page address: 'player', 'planner', '' for the home page.
const AREA = `CASE WHEN e.name = 'spa_page_view' THEN lower(split_part(ltrim(split_part(split_part(e.props->>'page_path', '#', 1), '?', 1), '/'), '/', 1)) ELSE '' END`

// The same part of the page address for any event, and a page_interacted event that carries active seconds (the heartbeat, see utils/accountUsage.js).
const PAGE_AREA = `lower(split_part(ltrim(split_part(split_part(e.props->>'page_path', '#', 1), '?', 1), '/'), '/', 1))`
const HEARTBEAT = `(e.name = '${INTERACTION_EVENT}' AND jsonb_typeof(e.props->'secs') = 'number')`

// Whether a moment falls at or before the present time of day, on whatever day it was.
const byNow = (ts) => `((${ts}) AT TIME ZONE '${STATS_TZ}')::time <= (now() AT TIME ZONE '${STATS_TZ}')::time`

async function shipAt() {
  const { rows } = await pool.query('SELECT min(at) AS at FROM events WHERE name = $1', [INTERACTION_EVENT])
  return rows[0]?.at || null
}

// The answer is kept for a minute, so refreshing does not run it again, and a failed run is not kept.
const CACHE_MS = 60_000
let cached = null
let running = null

async function compute() {
  // One after another: this database has little memory.
  const { rows: people } = await pool.query(
    `SELECT pk, min(day)::text AS "firstDay", count(DISTINCT day)::int AS days, bool_or(name = '${INTERACTION_EVENT}') AS interacted, min(at) AS first, max(at) AS last
     FROM (SELECT ${PERSON} AS pk, e.day, e.name, e.at ${FROM} WHERE ${KNOWN}) t GROUP BY pk`,
  )
  const { rows: uses } = await pool.query(
    `WITH ev AS (SELECT ${PERSON} AS pk, e.day, e.name, ${AREA} AS area ${FROM} WHERE ${KNOWN} AND e.name <> '${INTERACTION_EVENT}'),
          firsts AS (SELECT pk, min(day) AS first_day FROM ev GROUP BY pk)
     SELECT ev.pk, ev.name, ev.area, max(ev.day)::text AS "lastDay", bool_or(ev.day = firsts.first_day) AS "onFirstDay"
     FROM ev JOIN firsts USING (pk) GROUP BY ev.pk, ev.name, ev.area`,
  )
  const { rows: recent } = await pool.query(
    `SELECT pk, day::text AS day, bool_or(${byNow('at')}) AS "byNow"
     FROM (SELECT ${PERSON} AS pk, e.day, e.at ${FROM} WHERE ${KNOWN} AND e.day > ${SQL_STATS_TODAY} - $1::int) t GROUP BY pk, day`,
    [CHART_DAYS],
  )
  const { rows: extra } = await pool.query(
    `SELECT (SELECT count(*)::int FROM users WHERE email_verified_at IS NOT NULL AND ${sqlStatsDay('created_at')} = ${SQL_STATS_TODAY}) AS today_accounts,
            (SELECT count(*)::int FROM users WHERE email_verified_at IS NOT NULL AND ${sqlStatsDay('created_at')} > ${SQL_STATS_TODAY} - 7) AS week_accounts,
            (SELECT count(*)::int FROM users WHERE email_verified_at IS NOT NULL AND ${sqlStatsDay('created_at')} = ${SQL_STATS_TODAY} - 1 AND ${byNow('created_at')}) AS yesterday_accounts,
            (SELECT count(*)::int FROM users WHERE email_verified_at IS NOT NULL AND ${sqlStatsDay('created_at')} BETWEEN ${SQL_STATS_TODAY} - 13 AND ${SQL_STATS_TODAY} - 7
               AND (${sqlStatsDay('created_at')} < ${SQL_STATS_TODAY} - 7 OR ${byNow('created_at')})) AS before_accounts,
            (SELECT count(*)::int FROM events WHERE name = 'spa_page_view' AND visitor_id IS NULL AND account_id IS NULL AND day > ${SQL_STATS_TODAY} - 7) AS untracked,
            (SELECT min(day)::text FROM events WHERE account_id IS NOT NULL OR visitor_id IS NOT NULL) AS since`,
  )
  const summary = summarizeHome({ people, uses, recent, today: statsDay(), shipAt: await shipAt() })
  return {
    generatedAt: new Date().toISOString(),
    ...summary,
    newAccounts: { today: extra[0].today_accounts, week: extra[0].week_accounts, yesterdayByNow: extra[0].yesterday_accounts, weekBeforeByNow: extra[0].before_accounts },
    untrackedViews: extra[0].untracked,
    since: extra[0].since,
  }
}

/** Who is here today and this week, how many came back, and what brings people back. */
export async function statsHome() {
  if (cached && Date.now() - cached.at < CACHE_MS) return cached.data
  running ??= compute()
    .then((data) => {
      cached = { at: Date.now(), data }
      return data
    })
    .finally(() => {
      running = null
    })
  return running
}

/** Forgets the kept answer (tests). */
export function resetStatsHomeCache() {
  cached = null
  running = null
}

/** Names for a list of person keys, as the other owner pages name them: Map(key -> { label, sub }). */
async function names(keys) {
  const ids = keys.filter((k) => k.startsWith('a:')).map((k) => Number(k.slice(2)))
  const { rows } = ids.length
    ? await pool.query(
        `SELECT u.id, u.email, coalesce((SELECT array_agg(p.display_name ORDER BY p.display_name) FROM profile_claims c JOIN players p ON p.id = c.player_id
                  WHERE c.user_id = u.id AND c.status = 'verified'), '{}') AS players
         FROM users u WHERE u.id = ANY($1::int[])`,
        [ids],
      )
    : { rows: [] }
  const accounts = new Map(rows.map((a) => [`a:${a.id}`, a]))
  return new Map(
    keys.map((key) => {
      const a = accounts.get(key)
      return [key, personLabel({ players: a?.players, email: a?.email, visitorId: key.startsWith('v:') ? key.slice(2) : '', accountId: key.startsWith('a:') ? Number(key.slice(2)) : null })]
    }),
  )
}

// How many visitors are summarised at once, most recently active first.
const MOST_PEOPLE = 300

/**
 * The visitors of today (days 1) or the last 7 days, each with what they looked at and did. The time only picks who is listed: what is said about
 * each person (their steps, time on the site, pages, what they did, where they first came from) covers everything kept about them, not just that
 * time. With `query`, the people whose steps match it (see searchVisitors), each with the step that matched.
 */
export async function homeVisitors(days, query = '') {
  const q = String(query || '').trim()
  const found = q ? await searchVisitors(days, q) : null
  const matches = new Map((found?.visitors || []).filter((v) => v.key.includes(':') && v.kind !== 'anon').map((v) => [v.key, v]))
  if (found && !matches.size) return { days, total: 0, scanners: 0, visitors: [] }
  // A search looks back a whole number of days from now; the plain list keeps to the calendar, like the figures above it.
  const range = found ? `e.at > now() - $1::int * interval '1 day'` : `e.day > ${SQL_STATS_TODAY} - $1::int`
  const { rows: who } = await pool.query(
    `SELECT pk FROM (SELECT ${PERSON} AS pk, e.at ${FROM} WHERE ${KNOWN} AND ${range}) ev ${found ? 'WHERE pk = ANY($2::text[])' : ''} GROUP BY pk ORDER BY max(at) DESC LIMIT ${MOST_PEOPLE}`,
    found ? [days, [...matches.keys()]] : [days],
  )
  const keys = who.map((r) => r.pk)
  if (!keys.length) return { days, total: 0, scanners: 0, visitors: [] }
  // Everything kept about those people, whenever it happened (steps are kept for about 13 months).
  const { rows } = await pool.query(
    `SELECT ${PERSON} AS pk, e.name, ${AREA} AS area, coalesce(e.props->>'player', e.props->>'shared_item') AS about, count(*)::int AS n, min(e.at) AS first, max(e.at) AS last
     ${FROM} WHERE ${KNOWN} AND ${PERSON} = ANY($1::text[]) GROUP BY 1, 2, 3, 4`,
    [keys],
  )
  const { rows: history } = await pool.query(`SELECT ${PERSON} AS pk, count(DISTINCT e.day)::int AS days, min(e.day)::text AS "firstDay" ${FROM} WHERE ${KNOWN} AND ${PERSON} = ANY($1::text[]) GROUP BY 1`, [keys])
  const { rows: arrivals } = await pool.query(
    `SELECT DISTINCT ON (1) ${PERSON} AS pk, e.props->>'source' AS source, e.props->>'referrer' AS referrer, e.props->>'link_kind' AS "linkKind", e.props->>'link_item' AS "linkItem", e.props->>'utm_source' AS tag
     ${FROM} WHERE ${KNOWN} AND e.name = 'spa_page_view' AND e.props ? 'source' AND ${PERSON} = ANY($1::text[])
     ORDER BY 1, (e.props->>'source' = 'direct'), e.at`,
    [keys],
  )
  // How long each has stayed in each part of the site, in all. The seconds the browser counted while the page was in view and being used (the heartbeat) where
  // there are any; before a person's first heartbeat, from a page view to their next step of any kind, counting at most five minutes (they may have left the tab).
  const { rows: dwell } = await pool.query(
    `SELECT pk, area, round(sum(secs))::int AS secs FROM (
       SELECT pk, area, LEAST(EXTRACT(EPOCH FROM (next - at)), 300) AS secs FROM (
         SELECT ${PERSON} AS pk, ${AREA} AS area, e.name, e.at, lead(e.at) OVER (PARTITION BY ${PERSON} ORDER BY e.at, e.id) AS next,
                min(e.at) FILTER (WHERE ${HEARTBEAT}) OVER (PARTITION BY ${PERSON}) AS hb_from
         ${FROM} WHERE ${KNOWN} AND ${PERSON} = ANY($1::text[])
       ) t WHERE name = 'spa_page_view' AND next IS NOT NULL AND (hb_from IS NULL OR next < hb_from)
       UNION ALL
       SELECT ${PERSON} AS pk, ${PAGE_AREA} AS area, (e.props->>'secs')::float8 AS secs
       ${FROM} WHERE ${KNOWN} AND ${PERSON} = ANY($1::text[]) AND ${HEARTBEAT}
     ) x GROUP BY pk, area`,
    [keys],
  )
  const list = summarizeVisitors({ rows, history, arrivals, dwell, today: statsDay(), shipAt: await shipAt(), keepSilent: !!found })
  const named = await names(list.visitors.map((v) => v.key))
  return {
    days,
    ...list,
    visitors: list.visitors.map((v) => {
      const hit = matches.get(v.key)
      return { ...v, ...named.get(v.key), ...(hit && { match: hit.match, hits: hit.hits }) }
    }),
  }
}

/** Who has shared the most in the last `days` days. */
export async function homeSharers(days) {
  const { rows } = await pool.query(
    `SELECT ${PERSON} AS pk, e.name, e.props->>'shared_item' AS item, count(*)::int AS n
     ${FROM} WHERE ${KNOWN} AND e.name = ANY($2::text[]) AND e.day > ${SQL_STATS_TODAY} - $1::int
     GROUP BY 1, 2, 3`,
    [days, Object.keys(SHARE_EVENT_KINDS)],
  )
  const sharers = summarizeSharers(rows)
  const who = await names(sharers.map((s) => s.key))
  return { days, sharers: sharers.map((s) => ({ ...s, ...who.get(s.key) })) }
}
