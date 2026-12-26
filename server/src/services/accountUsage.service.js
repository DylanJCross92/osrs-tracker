import { pool } from '../db.js'
import { NOT_ACTIONS, TIME_CAP_MS, shapeUsage, summarizeUsage } from '../utils/accountUsage.js'
import { INTERACTION_EVENT, SESSION_GAP_MINUTES, STAYED_MS } from '../utils/journeys.js'

// The first part of the page address: 'player', 'planner', '' for the home page.
const AREA = `lower(split_part(ltrim(split_part(split_part(e.props->>'page_path', '#', 1), '?', 1), '/'), '/', 1))`
// A page_interacted event that carries active seconds (the heartbeat, see utils/accountUsage.js).
const HEARTBEAT = `jsonb_typeof(e.props->'secs') = 'number'`
// Safety net so a very busy range cannot pull the whole table into memory.
const MAX_ROWS = 300_000

/**
 * What signed-up accounts used in the last `days` days and where their time went (see utils/accountUsage.js). Events from a browser
 * count for the account it later signed in as. Admins and owners are never recorded, so they are not in it. With `accountId`, only that one account.
 */
export async function accountUsage(days, accountId = null) {
  const { rows } = await pool.query(
    `SELECT COALESCE(e.account_id, vl.account_id) AS account, e.at, e.name,
            CASE WHEN e.name = 'spa_page_view' OR (e.name = '${INTERACTION_EVENT}' AND ${HEARTBEAT}) THEN ${AREA} ELSE '' END AS area,
            CASE WHEN e.name = '${INTERACTION_EVENT}' AND ${HEARTBEAT} THEN (e.props->>'secs')::float8 END AS secs
     FROM events e LEFT JOIN visitor_links vl ON vl.visitor_id = e.visitor_id
     WHERE e.at >= now() - $1::int * interval '1 day' AND COALESCE(e.account_id, vl.account_id) IS NOT NULL
       AND ($2::int IS NULL OR COALESCE(e.account_id, vl.account_id) = $2::int)
     ORDER BY 1, e.at, e.id
     LIMIT ${MAX_ROWS}`,
    [days, accountId],
  )
  return { days, account: accountId, ...summarizeUsage(rows) }
}

export const USAGE_WHO = ['all', 'accounts', 'visitors']

/**
 * The same figures for everybody who is counted, signed in or not (`who`: 'all', 'accounts' or 'visitors'). A person is an account, or a
 * browser that has never signed in. Browsers that only opened the site and left (utils/journeys.js, silentVisitor) are left out, as on the
 * Visitors report. There are far too many events to read into memory, so the database does the adding up, the way summarizeUsage does.
 */
export async function siteUsage(days, who = 'all') {
  const { rows } = await pool.query(
    `WITH ev AS (
       SELECT COALESCE('a:' || COALESCE(e.account_id, vl.account_id), 'v:' || e.visitor_id) AS who, e.id, e.at, e.name,
              CASE WHEN e.name = 'spa_page_view' THEN COALESCE(NULLIF(${AREA}, ''), 'home') END AS area,
              CASE WHEN e.name = $3 AND ${HEARTBEAT} THEN (e.props->>'secs')::float8 END AS secs,
              CASE WHEN e.name = $3 AND ${HEARTBEAT} THEN COALESCE(NULLIF(${AREA}, ''), 'home') END AS hb_area
       FROM events e LEFT JOIN visitor_links vl ON vl.visitor_id = e.visitor_id
       WHERE e.at >= now() - $1::int * interval '1 day' AND (e.account_id IS NOT NULL OR e.visitor_id IS NOT NULL)
     ), shipped AS (
       SELECT min(at) AS at FROM events WHERE name = $3
     ), people AS (
       SELECT who FROM ev, shipped
       WHERE $2::text = 'all' OR ($2::text = 'accounts') = (who LIKE 'a:%')
       GROUP BY who, shipped.at
       HAVING who LIKE 'a:%' OR bool_or(name = $3) OR shipped.at IS NULL OR min(ev.at) < shipped.at
          OR max(ev.at) - min(ev.at) >= $4::int * interval '1 millisecond'
     ), steps AS (
       SELECT ev.who, ev.at, ev.name, ev.area, ev.secs, ev.hb_area, count(ev.area) OVER upto AS step, lag(ev.at) OVER w AS prev_at, lead(ev.at) OVER w AS next_at,
              min(ev.at) FILTER (WHERE ev.secs IS NOT NULL) OVER (PARTITION BY ev.who) AS hb_from
       FROM ev JOIN people USING (who)
       WINDOW w AS (PARTITION BY ev.who ORDER BY ev.at, ev.id), upto AS (w ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)
     ), placed AS (
       SELECT *, max(area) OVER (PARTITION BY who, step) AS here FROM steps
     )
     SELECT
       (SELECT count(*)::int FROM people) AS people,
       (SELECT count(*)::int FROM placed WHERE prev_at IS NULL OR at - prev_at > $5::int * interval '1 minute') AS visits,
       (SELECT coalesce(json_agg(a), '[]') FROM (
          SELECT coalesce(hb_area, here) AS key, count(*) FILTER (WHERE name = 'spa_page_view')::int AS views, count(DISTINCT who)::int AS people,
                 -- The heartbeat's own seconds; before a person's first heartbeat, the gaps between their steps as before.
                 (coalesce(sum(least(extract(epoch FROM next_at - at) * 1000, $6::int))
                   FILTER (WHERE next_at > at AND next_at - at <= $5::int * interval '1 minute' AND (hb_from IS NULL OR next_at < hb_from)), 0)
                  + coalesce(sum(secs) * 1000, 0))::float8 AS ms
          FROM placed WHERE coalesce(hb_area, here) IS NOT NULL GROUP BY 1) a) AS areas,
       (SELECT coalesce(json_agg(x), '[]') FROM (
          SELECT name, count(*)::int AS count, count(DISTINCT who)::int AS people
          FROM placed WHERE name <> ALL($7::text[]) GROUP BY name ORDER BY 2 DESC, 1 LIMIT 12) x) AS actions`,
    [days, who, INTERACTION_EVENT, STAYED_MS, SESSION_GAP_MINUTES, TIME_CAP_MS, [...NOT_ACTIONS]],
  )
  return { days, who, ...shapeUsage(rows[0] || {}) }
}
