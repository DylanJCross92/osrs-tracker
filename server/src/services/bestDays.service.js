import { pool } from '../db.js'
import { APP_TIMEZONE, addDays, diffDays } from '../utils/dates.js'
import { FRESH_MIN_TRACKED_DAYS } from '../utils/records.js'

// Whose biggest day ever was today or yesterday, for many players at once. The same rule as the Records tab (utils/records.js), but worked out in the
// database from total XP alone: reading every player's full history, skills and all, took seconds each.

// The 6 AM to 6 AM game day of a snapshot, as 'YYYY-MM-DD'.
const GAME_DAY = `to_char((s.captured_at AT TIME ZONE $2) - interval '6 hours', 'YYYY-MM-DD')`
const TRACKED = `s.captured_at >= p.created_at - interval '1 minute'`

/** [{ playerId, day, xp, skill }] for those of `ids` whose record is fresh. */
export async function recentBestDays(ids, today) {
  if (!ids.length) return []
  const { rows } = await pool.query(
    `WITH steps AS (
       SELECT s.player_id, ${GAME_DAY} AS day,
              GREATEST(CASE WHEN s.gap_from IS NULL THEN s.overall_xp - lag(s.overall_xp) OVER (PARTITION BY s.player_id ORDER BY s.captured_at) END, 0) AS gained
       FROM snapshots s JOIN players p ON p.id = s.player_id
       WHERE s.player_id = ANY($1::int[]) AND ${TRACKED}
     ), days AS (
       SELECT player_id, day, COALESCE(SUM(gained), 0) AS xp FROM steps GROUP BY player_id, day
     )
     SELECT DISTINCT ON (player_id) player_id, day, xp, MIN(day) OVER (PARTITION BY player_id) AS since
     FROM days ORDER BY player_id, xp DESC, day`,
    [ids, APP_TIMEZONE],
  )
  const yesterday = addDays(today, -1)
  const fresh = rows.filter((r) => Number(r.xp) > 0 && r.day >= yesterday && diffDays(r.since, today) + 1 >= FRESH_MIN_TRACKED_DAYS)
  return Promise.all(fresh.map(async (r) => ({ playerId: r.player_id, day: r.day, xp: Number(r.xp), skill: await topSkill(r.player_id, r.day) })))
}

/** The skill that gained most that day: the day's last reading against the last one before it (or the first of the day, for a first day). */
async function topSkill(playerId, day) {
  const { rows } = await pool.query(
    `WITH tracked AS (
       SELECT s.captured_at, s.skills, ${GAME_DAY} AS day
       FROM snapshots s JOIN players p ON p.id = s.player_id
       WHERE s.player_id = $1 AND ${TRACKED}
     )
     (SELECT skills, 'end' AS at FROM tracked WHERE day = $3 ORDER BY captured_at DESC LIMIT 1)
     UNION ALL
     (SELECT skills, 'start' AS at FROM tracked WHERE day <= $3 ORDER BY (day < $3) DESC, CASE WHEN day < $3 THEN captured_at END DESC, captured_at ASC LIMIT 1)`,
    [playerId, APP_TIMEZONE, day],
  )
  const end = rows.find((r) => r.at === 'end')?.skills
  const start = rows.find((r) => r.at === 'start')?.skills
  let top = null
  let most = 0
  for (const [name, s] of Object.entries(end || {})) {
    const gained = start?.[name] ? s.xp - start[name].xp : 0
    if (name !== 'Overall' && gained > most) {
      most = gained
      top = name
    }
  }
  return top
}
