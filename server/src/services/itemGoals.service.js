import { pool } from '../db.js'
import { cleanItemGoals } from '../utils/userData.js'

/**
 * A profile's item goals. The app saves them with `show` on and marks the ones hidden from their card; visitors never get those. (`show` is off only for a
 * list its owner switched off before every goal showed by default, until the app next saves it.) The owner always gets what is saved.
 */
export async function getProfileItemGoals(playerId, { owner = false } = {}) {
  const { rows } = await pool.query('SELECT show, goals FROM profile_item_goals WHERE player_id = $1', [playerId])
  const row = rows[0]
  if (!row) return { show: false, goals: [] }
  if (!row.show && !owner) return { show: false, goals: [] }
  const goals = cleanItemGoals(row.goals) || []
  return { show: row.show, goals: owner ? goals : goals.filter((g) => !g.hidden) }
}

/** Owner: replace the list. Nothing else about the profile changes. */
export async function setProfileItemGoals(playerId, body) {
  const show = body?.show === true
  const goals = cleanItemGoals(body?.goals) || []
  await pool.query(
    `INSERT INTO profile_item_goals (player_id, show, goals, updated_at) VALUES ($1, $2, $3::jsonb, now())
     ON CONFLICT (player_id) DO UPDATE SET show = EXCLUDED.show, goals = EXCLUDED.goals, updated_at = now()`,
    [playerId, show, JSON.stringify(goals)],
  )
  return getProfileItemGoals(playerId, { owner: true })
}
