import { pool } from '../db.js'
import { audienceStart, summarizeAudience } from '../utils/audience.js'
import { INTERACTION_EVENT } from '../utils/journeys.js'
import { personLabel } from '../utils/personLabel.js'
import { STATS_TZ, sqlStatsDay, statsDay } from '../utils/statsDay.js'
import { isHourly, sqlBucket, statsHour } from '../utils/statsRange.js'

// The numbers behind the Visitors tab's summary (see utils/audience.js). The database is small, so events are first reduced to one row
// per person and day, and only those and one row per person and kind of thing done come back.

const PERSON = `COALESCE('a:' || e.account_id, 'a:' || vl.account_id, 'v:' || e.visitor_id)`
const FROM = 'FROM events e LEFT JOIN visitor_links vl ON vl.visitor_id = e.visitor_id'
const KNOWN = 'e.at IS NOT NULL AND (e.account_id IS NOT NULL OR e.visitor_id IS NOT NULL)'
/** Midnight Eastern at the start of the day given as parameter $n. */
const startOfDay = (n) => `($${n}::date::timestamp AT TIME ZONE '${STATS_TZ}')`
// The range starts at midnight on a day, or (for the last 24 hours) at a moment.
const startOf = (n, hourly) => (hourly ? `$${n}::timestamptz` : startOfDay(n))
// The first part of the page address: 'player', 'planner', '' for the home page.
const AREA = `lower(split_part(ltrim(split_part(split_part(e.props->>'page_path', '#', 1), '?', 1), '/'), '/', 1))`

const peopleSql = (days) => `
  WITH pd AS (
    SELECT ${PERSON} AS pk, ${sqlBucket(days, 'e.at')} AS day, min(${sqlStatsDay('e.at')}) AS date,
           count(*) FILTER (WHERE e.name = 'spa_page_view')::int AS pages,
           bool_or(e.name = '${INTERACTION_EVENT}') AS interacted,
           min(e.at) AS first, max(e.at) AS last
    ${FROM} WHERE ${KNOWN}
    GROUP BY 1, 2
  ), f AS (SELECT pk, min(day) AS first_day, count(DISTINCT date)::int AS days_ever FROM pd GROUP BY pk)
  SELECT pd.pk, pd.day AS day, pd.pages, pd.interacted, pd.first, pd.last, f.first_day AS "firstDay", f.days_ever AS "daysEver"
  FROM pd JOIN f USING (pk)
  WHERE pd.day >= $1`

const whatSql = (h) => `
  SELECT ${PERSON} AS pk, e.name, CASE WHEN e.name = 'spa_page_view' THEN ${AREA} ELSE '' END AS area, count(*)::int AS n
  ${FROM} WHERE ${KNOWN} AND e.at >= ${startOf(1, h)} AND e.name <> '${INTERACTION_EVENT}'
  GROUP BY 1, 2, 3`

const landingsSql = (h) => `
  SELECT DISTINCT ON (1) ${PERSON} AS pk, ${AREA} AS area, e.props->>'page_path' AS path, e.at,
         e.props->>'source' AS source, e.props->>'referrer' AS site, e.props->>'link_kind' AS "linkKind", e.props->>'link_item' AS "linkItem"
  ${FROM} WHERE ${KNOWN} AND e.at >= ${startOf(1, h)} AND e.name = 'spa_page_view'
  ORDER BY 1, e.at, e.id`

// Shares that said what was shared, from a month before the range too: a link can be opened long after it was posted.
const sharesSql = (h) => `
  SELECT ${PERSON} AS pk, e.props->>'shared_kind' AS kind, e.props->>'shared_item' AS item, e.at
  ${FROM} WHERE ${KNOWN} AND e.at >= ${startOf(1, h)} - interval '30 days' AND e.props ? 'shared_item'`

// The accounts made in the range, and whether each has a verified claim: what "signed up" and "claimed" by source are counted from.
const accountsSql = (h) => `
  SELECT u.id, EXISTS (SELECT 1 FROM profile_claims c WHERE c.user_id = u.id AND c.status = 'verified') AS claimed
  FROM users u WHERE u.created_at >= ${startOf(1, h)}`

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
  const hourly = isHourly(days)
  const hourStart = (back) => new Date(Math.floor(Date.now() / 3_600_000) * 3_600_000 - back * 3_600_000)
  const from = hourly ? hourStart(23).toISOString() : new Date(Date.parse(`${today}T00:00:00Z`) - (days - 1) * 86_400_000).toISOString().slice(0, 10)
  // The hourly view needs the 24 hours before as well, to compare with.
  const rowsFrom = hourly ? statsHour(hourStart(47)) : audienceStart(days, today)
  const [{ rows }, { rows: whatRows }, { rows: landings }, { rows: shares }, { rows: accounts }, { rows: info }] = await Promise.all([
    pool.query(peopleSql(days), [rowsFrom]),
    pool.query(whatSql(hourly), [from]),
    pool.query(landingsSql(hourly), [from]),
    pool.query(sharesSql(hourly), [from]),
    pool.query(accountsSql(hourly), [from]),
    pool.query(
      `SELECT (SELECT ${sqlStatsDay('min(e.at)')}::text ${FROM} WHERE ${KNOWN}) AS since,
              (SELECT min(at) FROM events WHERE name = '${INTERACTION_EVENT}') AS ship_at,
              (SELECT count(*)::int FROM events WHERE name = 'spa_page_view' AND visitor_id IS NULL AND account_id IS NULL AND at >= ${startOf(1, hourly)}) AS untracked`,
      [from],
    ),
  ])
  const summary = summarizeAudience({ rows, whatRows, landings, shares, accounts, days, today, since: info[0]?.since || null, shipAt: info[0]?.ship_at || null, untrackedViews: info[0]?.untracked })
  return { ...summary, origins: await nameOrigins(summary.origins) }
}
