import { pool } from '../db.js'
import { playersByPeriod, summarize, summarizeSignups, summarizeInvites, summarizeItems, summarizePlayers, summarizeTraffic } from '../utils/shareStats.js'
import { APP_TIMEZONE, addDays, localDay } from '../utils/dates.js'
import { staleCache } from '../utils/staleCache.js'
import { SQL_STATS_TODAY, statsDay } from '../utils/statsDay.js'
import { SQL_HOUR_START, isHourly, sqlSince, sqlStatsHour } from '../utils/statsRange.js'
import { fillDailyXp } from '../utils/dailyXp.js'
import { playersByDay } from '../utils/dailyPlayers.js'
import { originOf } from '../utils/playerOrigin.js'
import { adminPlanShare, groupPlansByPlayer } from '../utils/adminPlans.js'

const today = () => statsDay()

// One row per day, type, kind and detail, counted up. No identifiers are stored.
const bump = (type, kind, detail) =>
  pool.query(
    `INSERT INTO share_stats (day, type, kind, detail, n) VALUES (${SQL_STATS_TODAY}, $1, $2, $3, 1)
     ON CONFLICT (day, type, kind, detail) DO UPDATE SET n = share_stats.n + 1`,
    [type, kind, detail],
  )

// The most different items kept for one day: a script cannot fill the table, and a real day is far below it.
const MAX_ITEMS_PER_DAY = 3000
const bumpItem = (type, kind, item) =>
  pool.query(
    `INSERT INTO share_items (day, type, kind, item, n)
     SELECT ${SQL_STATS_TODAY}, $1, $2, $3, 1
     WHERE (SELECT count(*) FROM share_items WHERE day = ${SQL_STATS_TODAY}) < $4
     ON CONFLICT (day, type, kind, item) DO UPDATE SET n = share_items.n + 1`,
    [type, kind, item, MAX_ITEMS_PER_DAY],
  )

// The same item with how it was shared or where the visitor came from. Capped like the items.
const bumpItemDetail = (type, kind, item, detail) =>
  pool.query(
    `INSERT INTO share_item_detail (day, type, kind, item, detail, n)
     SELECT ${SQL_STATS_TODAY}, $1, $2, $3, $4, 1
     WHERE (SELECT count(*) FROM share_item_detail WHERE day = ${SQL_STATS_TODAY}) < $5
     ON CONFLICT (day, type, kind, item, detail) DO UPDATE SET n = share_item_detail.n + 1`,
    [type, kind, item, detail, MAX_ITEMS_PER_DAY * 3],
  )

// The hour-by-hour tally behind the 24 hour view. Named items are capped like the others; the plain counts are always kept.
const bumpHour = (type, kind, item, detail) =>
  pool.query(
    `INSERT INTO share_hours (hour, type, kind, item, detail, n)
     SELECT date_trunc('hour', now()), $1, $2, $3::text, $4, 1
     WHERE $3::text = '' OR (SELECT count(*) FROM share_hours WHERE hour = date_trunc('hour', now())) < $5
     ON CONFLICT (hour, type, kind, item, detail) DO UPDATE SET n = share_hours.n + 1`,
    [type, kind, item, detail, MAX_ITEMS_PER_DAY],
  )

// Hourly rows are only read for the last 48 hours (the 24 shown and the 24 before them).
export async function purgeShareHours() {
  const { rowCount } = await pool.query(`DELETE FROM share_hours WHERE hour < now() - interval '3 days'`)
  return rowCount
}

// When hour-by-hour counting began, as far as the kept rows show (null with none yet).
async function hourlySince() {
  const { rows } = await pool.query('SELECT min(hour) AS at FROM share_hours')
  return rows[0]?.at ? new Date(rows[0].at) : null
}
// For the 24 hour view: says when counting began, while it is still too recent to cover the whole of it.
async function partial(hours) {
  const since = await hourlySince()
  return reaches(since, hours) ? {} : { countingSince: since ? since.toISOString() : new Date().toISOString() }
}
// Whether the rows reach back `hours` hours.
const reaches = (since, hours) => !!since && since.getTime() <= Math.floor(Date.now() / 3_600_000) * 3_600_000 - (hours - 1) * 3_600_000

export async function recordShare({ kind, method, item }) {
  await bump('share', kind, method)
  if (item) {
    await bumpItem('share', kind, item)
    await bumpItemDetail('share', kind, item, method)
  }
  // Last, so a problem with the hourly tally never loses the daily counts.
  await bumpHour('share', kind, item || '', method)
}
export async function recordVisit({ kind, source, item }) {
  await bump('visit', kind, source)
  if (item) {
    await bumpItem('visit', kind, item)
    await bumpItemDetail('visit', kind, item, source)
  }
  // Last, so a problem with the hourly tally never loses the daily counts.
  await bumpHour('visit', kind, item || '', source)
}

/**
 * The accounts made in the last `days` days, each with the first shared link its browser opened before it signed up (the landing page view
 * carries link_kind and link_item, and signing up joins the browser to the account in visitor_links), and whether it started or finished a
 * claim. Only accounts from a browser that kept an id can be matched, so this is a floor.
 */
async function shareSignups(days) {
  const { rows } = await pool.query(
    `SELECT f.kind, f.item, f.source,
            EXISTS (SELECT 1 FROM profile_claims c WHERE c.user_id = u.id) AS claim_started,
            EXISTS (SELECT 1 FROM profile_claims c WHERE c.user_id = u.id AND c.status = 'verified') AS claimed
       FROM users u
       LEFT JOIN LATERAL (
         SELECT e.props->>'link_kind' AS kind, e.props->>'link_item' AS item, e.props->>'source' AS source
           FROM visitor_links l JOIN events e ON e.visitor_id = l.visitor_id
          WHERE l.account_id = u.id AND e.name = 'spa_page_view' AND e.at IS NOT NULL AND e.at <= u.created_at AND e.props->>'link_kind' IS NOT NULL
          ORDER BY e.at ASC LIMIT 1
       ) f ON true
      WHERE ${sqlSince(days, 'u.created_at')}`,
    [days],
  )
  const linked = rows.filter((r) => r.kind && r.item)
  // How the links that brought people had been shared, over everything that is kept (a link can be shared long before it is opened).
  const { rows: shareRows } = linked.length
    ? await pool.query(
        `SELECT kind, item, detail, sum(n)::int AS n FROM share_item_detail WHERE type = 'share' AND kind = ANY($1::text[]) AND lower(item) = ANY($2::text[]) GROUP BY kind, item, detail`,
        [[...new Set(linked.map((r) => r.kind))], [...new Set(linked.map((r) => String(r.item).toLowerCase()))]],
      )
    : { rows: [] }
  return summarizeSignups(rows.map((r) => ({ kind: r.kind, item: r.item, source: r.source, claimStarted: r.claim_started, claimed: r.claimed })), shareRows)
}

/**
 * The accounts whose friend invite link brought a new account in the last `days` days: how many signed up and how many of those have claimed a
 * profile, with the profiles each account owns (the link is named by one of them). Counted from the invite records, so it is exact.
 */
async function inviteSignups(days) {
  const { rows } = await pool.query(
    `SELECT fi.inviter_user_id, count(*)::int AS signups, count(*) FILTER (WHERE fi.claimed_at IS NOT NULL)::int AS claimed,
            (SELECT json_agg(json_build_object('u', p.username, 'd', p.display_name) ORDER BY c.decided_at, c.id)
               FROM profile_claims c JOIN players p ON p.id = c.player_id WHERE c.user_id = fi.inviter_user_id AND c.status = 'verified') AS names
       FROM friend_invites fi
      WHERE fi.source = 'invite' AND ${sqlSince(days, 'fi.created_at')}
      GROUP BY fi.inviter_user_id`,
    [days],
  )
  return rows
}

/** Shares and shared-link visits for the last `days` days (including today). */
export async function shareOverview(days) {
  const hourly = isHourly(days)
  const since = `hour >= ${SQL_HOUR_START} AND $1::int = 1`
  const [{ rows }, { rows: itemRows }, { rows: detailRows }, { rows: weekItems }, { rows: weekDetail }] = await Promise.all([
    pool.query(hourly ? `SELECT ${sqlStatsHour('hour')} AS day, type, kind, detail, sum(n)::int AS n FROM share_hours WHERE ${since} GROUP BY 1, 2, 3, 4` : `SELECT day::text AS day, type, kind, detail, n FROM share_stats WHERE day > ${SQL_STATS_TODAY} - $1::int`, [days]),
    pool.query(hourly ? `SELECT type, kind, item, sum(n)::int AS n FROM share_hours WHERE ${since} AND item <> '' GROUP BY type, kind, item` : `SELECT type, kind, item, sum(n)::int AS n FROM share_items WHERE day > ${SQL_STATS_TODAY} - $1::int GROUP BY type, kind, item`, [days]),
    pool.query(hourly ? `SELECT type, kind, item, detail, sum(n)::int AS n FROM share_hours WHERE ${since} AND item <> '' GROUP BY type, kind, item, detail` : `SELECT type, kind, item, detail, sum(n)::int AS n FROM share_item_detail WHERE day > ${SQL_STATS_TODAY} - $1::int GROUP BY type, kind, item, detail`, [days]),
    // The last 7 days a day at a time (`ago` 0 is today), for the players of today, yesterday and the week whatever range is picked.
    pool.query(`SELECT (${SQL_STATS_TODAY} - day)::int AS ago, type, kind, item, n FROM share_items WHERE day > ${SQL_STATS_TODAY} - 7`),
    pool.query(`SELECT (${SQL_STATS_TODAY} - day)::int AS ago, type, kind, item, detail, n FROM share_item_detail WHERE day > ${SQL_STATS_TODAY} - 7`),
  ])
  return {
    ...summarize(rows, days, today()),
    items: summarizeItems(itemRows, 60, detailRows),
    players: summarizePlayers(itemRows, detailRows),
    playersBy: playersByPeriod(weekItems, weekDetail),
    signups: await shareSignups(days),
    invites: summarizeInvites(itemRows, await inviteSignups(days)),
    ...(hourly ? await partial(24) : {}),
  }
}

/**
 * Where visitors came from over the last `days` days (including today): each source with its share, the sites that sent people, and a
 * point per day. A visit is one browser's first visit of the day. `previous` counts the same length of time before, for a comparison.
 */
export async function trafficOverview(days) {
  if (isHourly(days)) return hourlyTraffic(days)
  const [{ rows }, { rows: itemRows }, { rows: before }, { rows: tagRows }] = await Promise.all([
    pool.query(`SELECT day::text AS day, detail, n FROM share_stats WHERE type = 'visit' AND kind = 'site' AND day > ${SQL_STATS_TODAY} - $1::int`, [days]),
    pool.query(`SELECT item, sum(n)::int AS n FROM share_items WHERE type = 'visit' AND kind = 'site' AND day > ${SQL_STATS_TODAY} - $1::int GROUP BY item ORDER BY 2 DESC LIMIT 40`, [days]),
    pool.query(`SELECT COALESCE(sum(n), 0)::int AS n FROM share_stats WHERE type = 'visit' AND kind = 'site' AND day > ${SQL_STATS_TODAY} - $1::int AND day <= ${SQL_STATS_TODAY} - $2::int`, [days * 2, days]),
    pool.query(`SELECT item, sum(n)::int AS n FROM share_items WHERE type = 'visit' AND kind = 'utm' AND day > ${SQL_STATS_TODAY} - $1::int GROUP BY item ORDER BY 2 DESC LIMIT 40`, [days]),
  ])
  return summarizeTraffic(rows, itemRows, days, today(), before[0].n, tagRows)
}

// The same for the last 24 hours, compared with the 24 before once there is that much to compare.
async function hourlyTraffic(days) {
  const site = `type = 'visit' AND kind = 'site'`
  const [{ rows }, { rows: itemRows }, { rows: before }, since, { rows: tagRows }] = await Promise.all([
    pool.query(`SELECT ${sqlStatsHour('hour')} AS day, detail, sum(n)::int AS n FROM share_hours WHERE ${site} AND hour >= ${SQL_HOUR_START} AND $1::int = 1 GROUP BY 1, 2`, [days]),
    pool.query(`SELECT item, sum(n)::int AS n FROM share_hours WHERE ${site} AND item <> '' AND hour >= ${SQL_HOUR_START} AND $1::int = 1 GROUP BY item ORDER BY 2 DESC LIMIT 40`, [days]),
    pool.query(`SELECT COALESCE(sum(n), 0)::int AS n FROM share_hours WHERE ${site} AND hour >= ${SQL_HOUR_START} - interval '24 hours' AND hour < ${SQL_HOUR_START}`),
    hourlySince(),
    pool.query(`SELECT item, sum(n)::int AS n FROM share_hours WHERE type = 'visit' AND kind = 'utm' AND item <> '' AND hour >= ${SQL_HOUR_START} AND $1::int = 1 GROUP BY item ORDER BY 2 DESC LIMIT 40`, [days]),
  ])
  const out = summarizeTraffic(rows, itemRows, days, today(), reaches(since, 48) ? before[0].n : 0, tagRows)
  return reaches(since, 24) ? out : { ...out, countingSince: (since || new Date()).toISOString() }
}

// Tracked players, counted by name: every normal character, plus names that only exist on Hardcore Worlds (a name with both is one player).
// Used for the counts and lists of who is tracked; `p` must be the players table.
export const COUNTED_PLAYER = `(p.mode = 'main' OR NOT EXISTS (SELECT 1 FROM players m WHERE m.username = p.username AND m.mode = 'main'))`

/** The players most recently added to the tracker, newest first, with where they stand now (for the admin view on Discover). */
export async function recentPlayers(limit = 25) {
  const n = Math.min(Math.max(Math.floor(Number(limit)) || 25, 1), 100)
  const [{ rows }, { rows: total }] = await Promise.all([
    pool.query(
      `SELECT p.username, p.display_name, p.badge, p.created_at, p.mode, s.overall_level, s.overall_xp,
              EXISTS (SELECT 1 FROM profile_claims pc JOIN players cp ON cp.id = pc.player_id WHERE cp.username = p.username AND pc.status = 'verified') AS claimed,
              land.source, land.link_kind
       FROM players p
       LEFT JOIN LATERAL (SELECT overall_level, overall_xp FROM snapshots WHERE player_id = p.id ORDER BY captured_at DESC LIMIT 1) s ON true
       -- How they got here: the browser that added this player (the site logs player_added with the name, a moment after the player is
       -- created), and the first page of that browser's latest visit before then.
       LEFT JOIN LATERAL (
         SELECT a.visitor_id, a.at FROM events a
         WHERE a.name = 'player_added' AND a.visitor_id IS NOT NULL
           AND a.day BETWEEN (p.created_at AT TIME ZONE 'America/New_York')::date - 1 AND (p.created_at AT TIME ZONE 'America/New_York')::date + 1
           AND a.at BETWEEN p.created_at - interval '10 minutes' AND p.created_at + interval '10 minutes'
           AND lower(regexp_replace(a.props->>'player_name', '[_-]', ' ', 'g')) IN (lower(regexp_replace(p.username, '[_-]', ' ', 'g')), lower(regexp_replace(p.display_name, '[_-]', ' ', 'g')))
         ORDER BY abs(extract(epoch FROM a.at - p.created_at)) LIMIT 1
       ) added ON true
       LEFT JOIN LATERAL (
         SELECT l.props->>'source' AS source, l.props->>'link_kind' AS link_kind FROM events l
         WHERE added.visitor_id IS NOT NULL AND l.visitor_id = added.visitor_id AND l.name = 'spa_page_view' AND l.props->>'landing' = 'true'
           AND l.at <= added.at AND l.at > added.at - interval '1 day'
         ORDER BY l.at DESC LIMIT 1
       ) land ON true
       WHERE ${COUNTED_PLAYER}
       ORDER BY p.created_at DESC, p.id DESC
       LIMIT $1`,
      [n],
    ),
    pool.query(`SELECT count(*)::int AS n FROM players p WHERE ${COUNTED_PLAYER}`),
  ])
  return {
    total: total[0].n,
    players: rows.map((r) => ({
      username: r.username,
      displayName: r.display_name,
      mode: r.mode,
      badge: r.badge,
      claimed: Boolean(r.claimed),
      trackedAt: r.created_at,
      origin: originOf({ source: r.source, linkKind: r.link_kind }),
      level: r.overall_level ?? null,
      xp: r.overall_xp == null ? null : Number(r.overall_xp),
    })),
  }
}

/** How many players were being tracked at the end of each of the last `days` game days, oldest first, ending today. */
export async function dailyPlayers(days = 30) {
  const n = Math.min(Math.max(Math.floor(Number(days)) || 30, 7), 60)
  const { rows } = await pool.query(`SELECT p.created_at FROM players p WHERE ${COUNTED_PLAYER}`)
  return { days: playersByDay(rows.map((r) => r.created_at), n, localDay(Date.now())) }
}

/**
 * XP gained across every tracked player on each of the last `days` game days (6 AM to 6 AM Eastern), oldest first, ending with
 * today so far. Worked out from the gains between saved snapshots, so a day's figure is what players gained during it.
 *
 * Adding up two months of snapshots takes seconds, so it is not done for each visitor. The days that are over cannot change, so they are
 * worked out once in a while (and handed out stale while that happens); only the last few days, which are still filling up, are worked out
 * every few minutes, from a much smaller slice of snapshots. Any number of days is then cut from those two, in memory.
 */
const DAILY_XP_MAX_DAYS = 60
const DAILY_XP_RECENT_DAYS = 4

async function queryDailyXp(n, { fromDay = null, beforeDay = null } = {}) {
  const hourly = isHourly(n)
  const { rows } = await pool.query(
    `WITH tracked AS (
       SELECT s.player_id, s.captured_at, s.overall_xp, s.gap_from
       FROM snapshots s JOIN players p ON p.id = s.player_id
       -- A few days of padding, so the first snapshot in the window still has one before it to measure against.
       WHERE s.captured_at >= now() - (${hourly ? '$1' : '$2'}::int + 10) * interval '1 day'
         AND s.captured_at >= p.created_at - interval '1 minute'
         AND p.mode = 'main'
     ), deltas AS (
       SELECT player_id,
              ${hourly ? `CASE WHEN captured_at >= ${SQL_HOUR_START} THEN ${sqlStatsHour('captured_at')} END` : `to_char((captured_at AT TIME ZONE $1) - interval '6 hours', 'YYYY-MM-DD')`} AS day,
              CASE WHEN gap_from IS NULL THEN overall_xp - LAG(overall_xp) OVER (PARTITION BY player_id ORDER BY captured_at) END AS delta
       FROM tracked
     )
     SELECT day, SUM(GREATEST(delta, 0))::bigint AS xp, COUNT(DISTINCT player_id) FILTER (WHERE delta > 0)::int AS players
     FROM deltas WHERE delta IS NOT NULL AND day IS NOT NULL${hourly ? '' : ' AND ($3::text IS NULL OR day >= $3::text) AND ($4::text IS NULL OR day < $4::text)'} GROUP BY day`,
    // The hourly view names no timezone parameter, so it is not given one.
    hourly ? [n] : [APP_TIMEZONE, n, fromDay, beforeDay],
  )
  return rows
}

const dailyXpHours = staleCache({ build: () => queryDailyXp(1), ttl: 300_000, maxStale: 3_600_000 })
// The days that are over: everything before the last few days, as of when it was worked out.
const dailyXpClosed = staleCache({
  build: () => queryDailyXp(DAILY_XP_MAX_DAYS, { beforeDay: addDays(localDay(Date.now()), -(DAILY_XP_RECENT_DAYS - 2)) }),
  ttl: 6 * 3_600_000,
  // Still good for the next game day too, because the recent slice reaches back one day further than this one's end needs.
  maxStale: 20 * 3_600_000,
})
const dailyXpRecent = staleCache({
  build: () => queryDailyXp(DAILY_XP_RECENT_DAYS, { fromDay: addDays(localDay(Date.now()), -(DAILY_XP_RECENT_DAYS - 1)) }),
  ttl: 300_000,
  maxStale: 3_600_000,
})

/** Works the cached pieces out ahead of the first visitor. */
export const warmDailyXp = () => Promise.all([dailyXpClosed(), dailyXpRecent(), dailyXpHours()])

export async function dailyXp(days = 30) {
  if (isHourly(days)) return { days: fillDailyXp(await dailyXpHours(), 1, localDay(Date.now())) }
  const n = Math.min(Math.max(Math.floor(Number(days)) || 30, 7), DAILY_XP_MAX_DAYS)
  const [closed, recent] = await Promise.all([dailyXpClosed(), dailyXpRecent()])
  const today = localDay(Date.now())
  const from = addDays(today, -(DAILY_XP_RECENT_DAYS - 1))
  return { days: fillDailyXp([...closed.filter((r) => r.day < from), ...recent.filter((r) => r.day >= from)], n, today) }
}

/** Every plan accounts have saved (and the planner left in progress), grouped by player name. For the site owner only. */
export async function plansByPlayer() {
  const [{ rows }, { rows: visitorRows }] = await Promise.all([
    pool.query(`SELECT id, data->'plans' AS plans, data->'planner' AS planner FROM users WHERE data ? 'plans' OR data ? 'planner'`),
    // Visitors who later signed in are left out once their plans are in the account's own data (until then this copy is all there is).
    pool.query(
      `SELECT v.visitor_id AS id, v.plans, v.planner, v.updated_at
       FROM visitor_data v WHERE NOT EXISTS (
         SELECT 1 FROM visitor_links l JOIN users u ON u.id = l.account_id
         WHERE l.visitor_id = v.visitor_id AND u.data ? 'plans')`,
    ),
  ])
  return groupPlansByPlayer(rows, visitorRows.map((v) => ({ ...v, updatedAt: v.updated_at ? new Date(v.updated_at).toISOString() : null })))
}

/** One plan from the Player plans page, to look at read-only (ref as given on each plan: 'a<account id>.<plan id>' or 'v<visitor id>.<plan id>'). Null when it is gone. */
export async function planByRef(ref) {
  const m = /^([av])([a-f0-9]{1,32})\.([\w-]{1,40})$/.exec(String(ref || ''))
  if (!m) return null
  const [, kind, owner, planId] = m
  if (kind === 'a') {
    if (!/^\d{1,10}$/.test(owner)) return null
    const { rows } = await pool.query(`SELECT data->'plans' AS plans, data->'planner' AS planner FROM users WHERE id = $1`, [Number(owner)])
    return rows[0] ? adminPlanShare(rows[0], planId) : null
  }
  const { rows } = await pool.query('SELECT plans, planner, updated_at FROM visitor_data WHERE visitor_id = $1', [owner])
  const v = rows[0]
  return v ? adminPlanShare({ plans: v.plans, planner: v.planner, updatedAt: v.updated_at ? new Date(v.updated_at).toISOString() : null }, planId) : null
}

/**
 * The admin ref ('a<account id>.<plan id>' or 'v<visitor id>.<plan id>') of whichever account or visitor holds a plan with this id, or null.
 * Lets a /planner/<plan id> address that was copied from someone else's browser open for the site owner.
 */
export async function refForPlanId(planId) {
  const id = String(planId || '')
  if (!/^[\w-]{1,40}$/.test(id)) return null
  // `_` is a wildcard in LIKE, so a hit is only a candidate: adminPlanShare below checks the real id.
  const like = `%${id}%`
  const { rows } = await pool.query(
    `SELECT id, data->'plans' AS plans, data->'planner' AS planner FROM users WHERE (data->'plans')::text LIKE $1 OR (data->'planner')::text LIKE $1 LIMIT 20`,
    [like],
  )
  for (const r of rows) if (adminPlanShare(r, id)) return `a${r.id}.${id}`
  const { rows: vrows } = await pool.query(
    `SELECT visitor_id AS id, plans, planner, updated_at FROM visitor_data WHERE plans::text LIKE $1 OR planner::text LIKE $1 LIMIT 20`,
    [like],
  )
  for (const v of vrows) {
    const entry = { plans: v.plans, planner: v.planner, updatedAt: v.updated_at ? new Date(v.updated_at).toISOString() : null }
    if (adminPlanShare(entry, id)) return `v${v.id}.${id}`
  }
  return null
}

const MAX_VISITOR_PLANS = 30
const MAX_VISITOR_JSON = 150_000

/**
 * Keeps the plans saved in a signed-out visitor's browser under their visitor id (replacing what was there). An empty set removes
 * the row. Returns false when what was sent is too large to keep.
 */
export async function saveVisitorPlans(visitorId, plans, planner) {
  const list = (Array.isArray(plans) ? plans : []).filter((p) => p && typeof p === 'object').slice(0, MAX_VISITOR_PLANS)
  const draft = planner && typeof planner === 'object' && !Array.isArray(planner) && Array.isArray(planner.goals) && planner.goals.length ? planner : null
  if (!list.length && !draft) {
    await pool.query('DELETE FROM visitor_data WHERE visitor_id = $1', [visitorId])
    return true
  }
  const json = JSON.stringify({ list, draft })
  if (json.length > MAX_VISITOR_JSON) return false
  await pool.query(
    `INSERT INTO visitor_data (visitor_id, plans, planner, updated_at) VALUES ($1, $2::jsonb, $3::jsonb, now())
     ON CONFLICT (visitor_id) DO UPDATE SET plans = EXCLUDED.plans, planner = EXCLUDED.planner, updated_at = now()`,
    [visitorId, JSON.stringify(list), draft ? JSON.stringify(draft) : null],
  )
  return true
}
