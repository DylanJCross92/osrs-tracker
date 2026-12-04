import { pool } from '../db.js'
import { audienceStart, summarizeAudience } from '../utils/audience.js'
import { INTERACTION_EVENT } from '../utils/journeys.js'
import { personLabel } from '../utils/personLabel.js'
import { STATS_TZ, sqlStatsDay, statsDay } from '../utils/statsDay.js'

// The numbers behind the Visitors tab's summary (see utils/audience.js). The database is small, so events are first reduced to one row
// per person and day, and only those and one row per person and kind of thing done come back.

const PERSON = `COALESCE('a:' || e.account_id, 'a:' || vl.account_id, 'v:' || e.visitor_id)`
const FROM = 'FROM events e LEFT JOIN visitor_links vl ON vl.visitor_id = e.visitor_id'
const KNOWN = 'e.at IS NOT NULL AND (e.account_id IS NOT NULL OR e.visitor_id IS NOT NULL)'
/** Midnight Eastern at the start of the day given as parameter $n. */
const startOf = (n) => `($${n}::date::timestamp AT TIME ZONE '${STATS_TZ}')`
// The first part of the page address: 'player', 'planner', '' for the home page.
const AREA = `lower(split_part(ltrim(split_part(split_part(e.props->>'page_path', '#', 1), '?', 1), '/'), '/', 1))`

const PEOPLE_DAYS_SQL = `
  WITH pd AS (
    SELECT ${PERSON} AS pk, ${sqlStatsDay('e.at')} AS day,
           count(*) FILTER (WHERE e.name = 'spa_page_view')::int AS pages,
           bool_or(e.name = '${INTERACTION_EVENT}') AS interacted,
           min(e.at) AS first, max(e.at) AS last
    ${FROM} WHERE ${KNOWN}
    GROUP BY 1, 2
  ), f AS (SELECT pk, min(day) AS first_day, count(*)::int AS days_ever FROM pd GROUP BY pk)
  SELECT pd.pk, pd.day::text AS day, pd.pages, pd.interacted, pd.first, pd.last, f.first_day::text AS "firstDay", f.days_ever AS "daysEver"
  FROM pd JOIN f USING (pk)
  WHERE pd.day >= $1::date`

const WHAT_SQL = `
  SELECT ${PERSON} AS pk, e.name, CASE WHEN e.name = 'spa_page_view' THEN ${AREA} ELSE '' END AS area, count(*)::int AS n
  ${FROM} WHERE ${KNOWN} AND e.at >= ${startOf(1)} AND e.name <> '${INTERACTION_EVENT}'
  GROUP BY 1, 2, 3`

const LANDINGS_SQL = `
  SELECT DISTINCT ON (1) ${PERSON} AS pk, ${AREA} AS area, e.props->>'page_path' AS path, e.at,
         e.props->>'source' AS source, e.props->>'referrer' AS site, e.props->>'link_kind' AS "linkKind", e.props->>'link_item' AS "linkItem"
  ${FROM} WHERE ${KNOWN} AND e.at >= ${startOf(1)} AND e.name = 'spa_page_view'
  ORDER BY 1, e.at, e.id`

// Shares that said what was shared, from a month before the range too: a link can be opened long after it was posted.
const SHARES_SQL = `
  SELECT ${PERSON} AS pk, e.props->>'shared_kind' AS kind, e.props->>'shared_item' AS item, e.at
  ${FROM} WHERE ${KNOWN} AND e.at >= ${startOf(1)} - interval '30 days' AND e.props ? 'shared_item'`

/** Names for the sharers and the players on the links: people as the other owner pages name them, players as they spell themselves. */
async function nameOrigins(origins) {
  const keys = [...new Set([...origins.sharers.map((s) => s.key), ...origins.players.flatMap((p) => p.sharers.map((s) => s.key))])]
  const accountIds = keys.filter((k) => k.startsWith('a:')).map((k) => Number(k.slice(2)))
  const [{ rows: accounts }, { rows: players }] = await Promise.all([
    accountIds.length
      ? pool.query(
          `SELECT u.id, u.email, coalesce((SELECT array_agg(p.display_name ORDER BY p.display_name) FROM profile_claims c JOIN players p ON p.id = c.player_id
                    WHERE c.user_id = u.id AND c.status = 'verified'), '{}') AS players
           FROM users u WHERE u.id = ANY($1::int[])`,
          [accountIds],
        )
      : { rows: [] },
    origins.players.length ? pool.query('SELECT lower(username) AS key, min(display_name) AS name FROM players WHERE lower(username) = ANY($1::text[]) GROUP BY 1', [origins.players.map((p) => p.player)]) : { rows: [] },
  ])
  const account = new Map(accounts.map((a) => [`a:${a.id}`, a]))
  const label = (key) => {
    const a = account.get(key)
    return personLabel({ players: a?.players, email: a?.email, visitorId: key.startsWith('v:') ? key.slice(2) : '', accountId: key.startsWith('a:') ? Number(key.slice(2)) : null }).label
  }
  const spelled = new Map(players.map((p) => [p.key, p.name]))
  return {
    ...origins,
    sharers: origins.sharers.map((s) => ({ ...s, label: label(s.key) })),
    players: origins.players.map((p) => ({ ...p, name: spelled.get(p.player) || p.player, sharers: p.sharers.map((s) => ({ ...s, label: label(s.key) })) })),
  }
}

export async function audience(days) {
  const today = statsDay()
  const from = new Date(Date.parse(`${today}T00:00:00Z`) - (days - 1) * 86_400_000).toISOString().slice(0, 10)
  const [{ rows }, { rows: whatRows }, { rows: landings }, { rows: shares }, { rows: info }] = await Promise.all([
    pool.query(PEOPLE_DAYS_SQL, [audienceStart(days, today)]),
    pool.query(WHAT_SQL, [from]),
    pool.query(LANDINGS_SQL, [from]),
    pool.query(SHARES_SQL, [from]),
    pool.query(
      `SELECT (SELECT ${sqlStatsDay('min(e.at)')}::text ${FROM} WHERE ${KNOWN}) AS since,
              (SELECT min(at) FROM events WHERE name = '${INTERACTION_EVENT}') AS ship_at,
              (SELECT count(*)::int FROM events WHERE name = 'spa_page_view' AND visitor_id IS NULL AND account_id IS NULL AND at >= ${startOf(1)}) AS untracked`,
      [from],
    ),
  ])
  const summary = summarizeAudience({ rows, whatRows, landings, shares, days, today, since: info[0]?.since || null, shipAt: info[0]?.ship_at || null, untrackedViews: info[0]?.untracked })
  return { ...summary, origins: await nameOrigins(summary.origins) }
}
