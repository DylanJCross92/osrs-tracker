import { pool } from '../db.js'
import { compareActivities } from '../utils/activities.js'

/**
 * Saves a player's activity scores (bosses, clues, minigames) from a hiscores check, as history. A new row is written when any score changed (and
 * for the first check ever, even if the player is ranked in nothing); a check where only ranks moved updates the newest row in place, the same
 * way skill ranks are handled. Returns { saved }. `activities` is the normalized { name: [score, rank] } from fetchHiscores.
 */
export async function recordActivities(playerId, activities) {
  if (!activities || typeof activities !== 'object') return { saved: false }
  const { rows } = await pool.query('SELECT id, activities FROM activity_snapshots WHERE player_id = $1 ORDER BY captured_at DESC LIMIT 1', [playerId])
  const prev = rows[0]
  if (!prev) {
    await pool.query('INSERT INTO activity_snapshots (player_id, activities) VALUES ($1, $2)', [playerId, JSON.stringify(activities)])
    return { saved: true }
  }
  const { scores, ranks } = compareActivities(prev.activities, activities)
  if (scores) {
    await pool.query('INSERT INTO activity_snapshots (player_id, activities) VALUES ($1, $2)', [playerId, JSON.stringify(activities)])
    return { saved: true }
  }
  if (ranks) await pool.query('UPDATE activity_snapshots SET activities = $2 WHERE id = $1', [prev.id, JSON.stringify({ ...prev.activities, ...activities })])
  return { saved: false }
}

/** The same, but a failure is only logged: tracking these must never break a player's normal update. */
export async function recordActivitiesSafe(playerId, activities) {
  try {
    return await recordActivities(playerId, activities)
  } catch (err) {
    console.error(`[activities] could not save for player ${playerId}: ${err.message}`)
    return { saved: false }
  }
}
