// A tracked player's hiscores, read from the table their account belongs on. An ironman is on the normal hiscores too, with a different rank in
// everything, so the ranks shown for one have to come from the ironman table (levels and xp are the same on both). Which table that is comes from
// the hiscores themselves (see accountType.service.js), not from what the owner says, so it works for anyone, claimed or not.
import { pool } from '../db.js'
import { fetchHiscores } from './osrsHiscores.service.js'
import { rankTableFor } from '../utils/accountKind.js'

/**
 * `player` is { id, username, mode }. A normal-hiscores player who has never had their account type read gets it read now (one request, once, more
 * only for an ironman), so even the first ranks shown are the right ones.
 */
export async function fetchPlayerHiscores(player) {
  if (player.mode && player.mode !== 'main') return fetchHiscores(player.username, player.mode)
  const { rows } = await pool.query('SELECT account_type, account_type_checked_at FROM players WHERE id = $1', [player.id])
  let type = rows[0]?.account_type || null
  if (rows[0] && !rows[0].account_type_checked_at && process.env.ACCOUNT_TYPE_CHECK !== 'off') {
    try {
      const { checkAccountType } = await import('./accountType.service.js')
      type = (await checkAccountType({ id: player.id, username: player.username }, { refresh: false })).type
    } catch (err) {
      // The hiscores that were being asked about are not answering: the normal ranks now, and the type is read again later.
      console.error(`[account-type] "${player.username}": ${err.message}`)
    }
  }
  return fetchHiscores(player.username, 'main', rankTableFor(type))
}
