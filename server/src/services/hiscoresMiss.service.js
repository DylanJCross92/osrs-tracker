import { pool } from '../db.js'
import { nextNotFound, isOffHiscores, OFF_HISCORES_DAYS } from '../utils/hiscoresMiss.js'
import { updatePlayerInList } from './players.service.js'
import { notifyNameMissing } from './nameChangeNotice.service.js'

/** A check did not find this player on the hiscores. Counts days in a row (see utils/hiscoresMiss.js). */
export async function recordNotFound(playerId) {
  const { rows } = await pool.query('SELECT not_found_days AS days, not_found_since AS since, not_found_at AS at FROM players WHERE id = $1', [playerId])
  if (!rows[0]) return null
  const next = nextNotFound(rows[0])
  await pool.query('UPDATE players SET not_found_days = $2, not_found_since = $3, not_found_at = $4 WHERE id = $1', [playerId, next.days, next.since, next.at])
  // The day it crosses the line, the cached player list picks the mark up, and the owner of the profile (if it has one) is told it may need renaming.
  if (isOffHiscores(next.days) && !isOffHiscores(rows[0].days)) {
    await updatePlayerInList(playerId)
    notifyNameMissing(playerId).catch(() => {})
  }
  return next
}

// The rows to show as off the hiscores. Normal accounts only: a Hardcore Worlds character leaving has its own marker (see hardcore.service.js).
export const OFF_HISCORES_WHERE = `p.mode = 'main' AND p.not_found_days >= ${OFF_HISCORES_DAYS}`

/** Everyone currently marked, as { "<lowercase username>": <days in a row> }. */
export async function allOffHiscores() {
  const { rows } = await pool.query(`SELECT lower(p.username) AS username, p.not_found_days AS days FROM players p WHERE ${OFF_HISCORES_WHERE}`)
  return Object.fromEntries(rows.map((r) => [r.username, r.days]))
}
