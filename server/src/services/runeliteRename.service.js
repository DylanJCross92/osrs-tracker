import { pool } from '../db.js'
import { pendingRename } from '../utils/runeliteSync.js'
import { ClaimError } from './claims.service.js'
import { addNotification } from './inbox.service.js'
import { getPlayerByUsername } from './players.service.js'
import { renameProfile } from './playerRename.service.js'

// A name change in the game, noticed by the RuneLite plugin. The plugin sends the game's account hash with every sync, and the hash does not change
// when the name does, so when a character the account already synced turns up under a new name (the sync history says renamed) it is the same
// character. If the account is the verified owner of the profile with the old name, the profile is moved to the new name, with everything it holds,
// instead of the owner having to do it by hand. Nobody else's profile is touched: a name the plugin reports proves nothing about who owns it.

/**
 * Called after each sync of a character. Returns { renamed: { from, to } } when the profile was moved, { waiting: message } when it could not be yet
 * (usually the new name is not on the hiscores yet, so the next sync tries again), or null when there is nothing to do. Never throws.
 */
export async function renameFromSync(userId, accountKey) {
  try {
    const { rows } = await pool.query('SELECT history FROM runelite_characters WHERE user_id = $1 AND account_key = $2', [userId, accountKey])
    const change = pendingRename(rows[0]?.history)
    if (!change) return null
    const [from, to] = change
    const player = await getPlayerByUsername(from)
    // The profile under the old name must be this account's own, fully verified (not temporary access); otherwise there is nothing to move.
    if (!player || player.username.toLowerCase() === to.toLowerCase()) return null
    const { rows: own } = await pool.query(
      `SELECT 1 FROM profile_claims c JOIN players p ON p.id = c.player_id
       WHERE c.status = 'verified' AND c.provisional_until IS NULL AND c.user_id = $1 AND lower(p.username) = lower($2) LIMIT 1`,
      [userId, player.username],
    )
    if (!own.length) return null
    try {
      const done = await renameProfile({ id: userId }, player, to, { skipWait: true })
      await addNotification(userId, {
        type: 'profile_renamed',
        text: `${player.displayName} is now ${done.displayName} on TickGains. RuneLite saw the name change, so your history, goals and followers moved with it.`,
        link: `/player/${encodeURIComponent(done.username)}`,
        dedupeKey: `rename:${player.id}:${done.username.toLowerCase()}`,
        subject: done.username,
      })
      console.log(`[runelite] renamed "${player.username}" to "${done.username}" for account ${userId}`)
      return { renamed: { from: player.username, to: done.username } }
    } catch (err) {
      if (err instanceof ClaimError) return { waiting: err.message }
      throw err
    }
  } catch (err) {
    console.error('[runelite] could not follow a name change:', err.message)
    return null
  }
}
