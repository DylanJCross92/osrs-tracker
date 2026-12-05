import { pool } from '../db.js'
import { addNotification, ownerOfPlayer } from './inbox.service.js'
import { ETERNAL_WINS } from '../utils/campfires.js'

// Tells the owner of a claimed profile when a campfire win has unlocked a theme: once for Firekeeper (their first, or their first since themes
// arrived) and once for Eternal flame.

const noticeFor = (username, key, text) => ({ type: 'theme_unlocked', text, link: `/player/${encodeURIComponent(username)}?themes=${key}`, subject: username })

/** `keeperIds`: the players who kept a fire on the day just closed. Never throws: the day is closed whether or not anyone could be told. */
export async function tellNewKeepers(keeperIds) {
  for (const id of new Set(keeperIds)) {
    try {
      const owner = await ownerOfPlayer(id)
      if (!owner) continue
      const { rows } = await pool.query(
        `SELECT p.username, (SELECT count(*)::int FROM campfire_days d WHERE d.keeper_id = p.id) AS wins FROM players p WHERE p.id = $1 AND p.mode = 'main'`,
        [id],
      )
      const player = rows[0]
      if (!player) continue
      await addNotification(owner, { ...noticeFor(player.username, 'firekeeper', 'You kept a campfire, so the Firekeeper theme is unlocked for your profile.'), dedupeKey: `theme:firekeeper:${id}` })
      if (player.wins >= ETERNAL_WINS) {
        await addNotification(owner, { ...noticeFor(player.username, 'eternal', `${ETERNAL_WINS} campfires won: the Eternal flame theme is unlocked for your profile.`), dedupeKey: `theme:eternal:${id}` })
      }
    } catch (err) {
      console.error(`[themes] a Firekeeper could not be told: ${err.message}`)
    }
  }
}
