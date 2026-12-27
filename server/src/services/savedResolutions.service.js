import { pool } from '../db.js'
import { cleanResolutions } from '../utils/userData.js'

/**
 * The resolutions the owner of this profile saved on the site, for the Discord bot to show: only when the profile has a verified owner (a claim that is
 * not a lapsed trial), and only when that owner left "bring them into Discord" on. Cleaned again on the way out. Null when there is nothing to show.
 */
export async function savedResolutionsFor(playerId) {
  const { rows } = await pool.query(
    `SELECT u.data -> 'resolutions' -> 'value' AS saved
       FROM profile_claims c JOIN users u ON u.id = c.user_id
      WHERE c.player_id = $1 AND c.status = 'verified' AND (c.provisional_until IS NULL OR c.provisional_until > now())
      LIMIT 1`,
    [playerId],
  )
  const saved = cleanResolutions(rows[0]?.saved)
  return saved && saved.discord ? saved : null
}
