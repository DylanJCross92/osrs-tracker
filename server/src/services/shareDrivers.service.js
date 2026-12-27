import { pool } from '../db.js'
import { TIME_CAP_MS } from '../utils/accountUsage.js'
import { INTERACTION_EVENT, SESSION_GAP_MINUTES } from '../utils/journeys.js'
import { SHARE_EVENT_NAMES, summarizeDrivers } from '../utils/shareDrivers.js'
import { SQL_STATS_TODAY, sqlStatsDay, statsDay } from '../utils/statsDay.js'
import { SQL_HOUR_START, bucketLabels, isHourly, sqlBucket, sqlSince } from '../utils/statsRange.js'

// A person is an account, or a browser that has never signed in, as on the Visitors report.
const PERSON = `COALESCE('a:' || e.account_id, 'a:' || vl.account_id, 'v:' || e.visitor_id)`
// The site's own people (owner and admin accounts, and the browsers that signed in as them) are not counted: this is about everyone else.
const FROM = `FROM events e LEFT JOIN visitor_links vl ON vl.visitor_id = e.visitor_id
  LEFT JOIN users su ON su.id = COALESCE(e.account_id, vl.account_id)`
const NOT_STAFF = `NOT COALESCE(su.roles && ARRAY['owner', 'admin']::text[], false)`
const KNOWN = `e.at IS NOT NULL AND (e.account_id IS NOT NULL OR e.visitor_id IS NOT NULL) AND ${NOT_STAFF}`

// One row per person who first came in the range or opened a shared link in it, with what they did from that moment on. The database does the adding up.
const peopleSql = (days) => `
  WITH ev AS (
    SELECT ${PERSON} AS pk, e.id, e.at, e.name, e.props ${FROM} WHERE ${KNOWN}
  ), landed AS (
    SELECT DISTINCT ON (pk) pk, props->>'link_kind' AS kind, at FROM ev
    WHERE name = 'spa_page_view' AND props ? 'link_kind' AND ${sqlSince(days, 'at')}
    ORDER BY pk, at, id
  ), firsts AS (
    SELECT pk, min(at) AS at FROM ev GROUP BY pk
  ), who AS (
    SELECT f.pk, f.at AS first_at, l.kind, COALESCE(l.at, f.at) AS since
    FROM firsts f LEFT JOIN landed l USING (pk)
    WHERE l.pk IS NOT NULL OR ${sqlSince(days, 'f.at')}
  ), steps AS (
    SELECT ev.pk, ev.at, ev.name, lead(ev.at) OVER (PARTITION BY ev.pk ORDER BY ev.at, ev.id) AS next_at,
           CASE WHEN ev.name = $2 AND jsonb_typeof(ev.props->'secs') = 'number' THEN (ev.props->>'secs')::float8 END AS secs,
           min(ev.at) FILTER (WHERE ev.name = $2 AND jsonb_typeof(ev.props->'secs') = 'number') OVER (PARTITION BY ev.pk) AS hb_from
    FROM ev JOIN who w ON w.pk = ev.pk AND ev.at >= w.since
  )
  SELECT w.pk, w.kind, ${sqlBucket(days, 'w.since')} AS bucket,
         w.first_at >= w.since - interval '5 minutes' AS fresh,
         min(s.at) AS first, max(s.at) AS last,
         bool_or(s.name = $2) AS interacted,
         count(*) FILTER (WHERE s.name = 'spa_page_view')::int AS pages,
         -- The seconds the browser counted (the heartbeat); before a person's first heartbeat, the gaps between their steps.
         (coalesce(sum(least(extract(epoch FROM s.next_at - s.at) * 1000, $3::int))
            FILTER (WHERE s.next_at > s.at AND s.next_at - s.at <= $4::int * interval '1 minute' AND (s.hb_from IS NULL OR s.next_at < s.hb_from)), 0)
          + coalesce(sum(s.secs) * 1000, 0))::float8 AS ms,
         max(${sqlStatsDay('s.at')}) > ${sqlStatsDay('w.since')} AS back,
         ${sqlStatsDay('w.since')} < ${SQL_STATS_TODAY} AS eligible,
         bool_or(s.name = ANY($5::text[])) AS shared,
         coalesce(u.created_at >= w.since - interval '5 minutes', false) AS "signedUp",
         coalesce(u.created_at >= w.since - interval '5 minutes' AND EXISTS (SELECT 1 FROM profile_claims c WHERE c.user_id = u.id AND c.status = 'verified'), false) AS claimed
  FROM who w JOIN steps s USING (pk)
  LEFT JOIN users u ON w.pk = 'a:' || u.id
  GROUP BY w.pk, w.kind, w.first_at, w.since, u.id, u.created_at`

/** Sharers, visitors and their activity for each kind of shared content over the last `days` days (1 is the last 24 hours). */
export async function shareDrivers(days) {
  const hourly = isHourly(days)
  const [{ rows: people }, { rows: shareEvents }, { rows: shareRows }, { rows: info }] = await Promise.all([
    pool.query(peopleSql(days), [days, INTERACTION_EVENT, TIME_CAP_MS, SESSION_GAP_MINUTES, SHARE_EVENT_NAMES]),
    pool.query(
      `SELECT ${PERSON} AS pk, e.name, e.props->>'method' AS method, ${sqlBucket(days, 'e.at', 'e.day')} AS bucket, count(*)::int AS n
       ${FROM} WHERE e.name = ANY($2::text[]) AND ${NOT_STAFF} AND ${sqlSince(days, 'e.at', 'e.day')}
       GROUP BY 1, 2, 3, 4`,
      [days, SHARE_EVENT_NAMES],
    ),
    pool.query(
      hourly
        ? `SELECT kind, detail, sum(n)::int AS n FROM share_hours WHERE type = 'share' AND hour >= ${SQL_HOUR_START} AND $1::int = 1 GROUP BY 1, 2`
        : `SELECT kind, detail, sum(n)::int AS n FROM share_stats WHERE type = 'share' AND day > ${SQL_STATS_TODAY} - $1::int GROUP BY 1, 2`,
      [days],
    ),
    pool.query(`SELECT min(at) AS at FROM events WHERE name = $1`, [INTERACTION_EVENT]),
  ])
  const sharers = [...new Set(shareEvents.map((r) => r.pk).filter(Boolean))]
  const { rows: active } = sharers.length
    ? await pool.query(
        `SELECT ${PERSON} AS pk, count(DISTINCT ${sqlStatsDay('e.at')})::int AS days
         ${FROM} WHERE ${KNOWN} AND ${sqlSince(days, 'e.at')} AND ${PERSON} = ANY($2::text[])
         GROUP BY 1`,
        [days, sharers],
      )
    : { rows: [] }
  return { days, ...summarizeDrivers({ people, shareEvents, shareRows, activeDays: new Map(active.map((r) => [r.pk, r.days])), shipAt: info[0]?.at || null, labels: bucketLabels(days, statsDay()) }) }
}
