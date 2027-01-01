import { pool } from '../db.js'
import { addNotification } from './inbox.service.js'
import { nameChangeEmail, nameChangeNoticeText } from '../utils/nameChangeEmail.js'
import { mailConfigured, sendMail } from '../utils/mailer.js'

// A claimed profile whose name stops being found on the hiscores (see utils/hiscoresMiss.js: a few days in a row) has most likely been renamed in game.
// Its owner gets a notice in the bell and an email that says how to rename the profile. Once for each time the name goes missing (a new notice only
// follows after it was found again and then lost again). Nothing here can throw into the hiscores sweep that calls it.

// A handful of profiles can go missing on the same day, a broken hiscores answer must not become a flood of emails: this many an hour, counted in memory.
const MAX_EMAILS_PER_HOUR = 30
const sent = []
function underHourlyCap(now = Date.now()) {
  while (sent.length && sent[0] < now - 3_600_000) sent.shift()
  if (sent.length >= MAX_EMAILS_PER_HOUR) return false
  sent.push(now)
  return true
}
export const resetNameChangeCap = () => (sent.length = 0)

const dayOf = (d) => new Date(d).toISOString().slice(0, 10)

/** The owner of a name who could rename it now: a verified claim that is not a provisional one. */
async function renamers(username) {
  const { rows } = await pool.query(
    `SELECT DISTINCT c.user_id, u.email, u.email_verified_at
     FROM profile_claims c JOIN players p ON p.id = c.player_id JOIN users u ON u.id = c.user_id
     WHERE c.status = 'verified' AND c.provisional_until IS NULL AND lower(p.username) = lower($1)`,
    [username],
  )
  return rows
}

/**
 * The player has just been missing from the hiscores for long enough to say so. Tells the owner of the profile, if it has one. Returns how many
 * owners got a notice (an email goes with each new notice, to a confirmed address only).
 */
export async function notifyNameMissing(playerId) {
  try {
    const { rows } = await pool.query('SELECT username, display_name, mode, not_found_days, not_found_since FROM players WHERE id = $1', [playerId])
    const p = rows[0]
    // A Hardcore Worlds character leaving has its own marker, and a missing name with nobody behind it has nobody to tell.
    if (!p || p.mode !== 'main') return 0
    const owners = await renamers(p.username)
    let told = 0
    for (const o of owners) {
      const added = await addNotification(o.user_id, {
        type: 'profile_missing',
        text: nameChangeNoticeText(p.display_name),
        link: '/account?tab=profiles',
        dedupeKey: `profile-missing:${playerId}:${dayOf(p.not_found_since || new Date())}`,
        subject: p.username,
      })
      if (!added) continue
      told++
      // The email only goes with a new notice, so a repeat of the same one is not emailed twice.
      if (mailConfigured() && o.email && o.email_verified_at && underHourlyCap()) {
        await sendMail({ to: o.email, ...nameChangeEmail({ displayName: p.display_name, days: p.not_found_days }) })
      }
    }
    return told
  } catch (err) {
    console.error('[name change] could not tell the owner:', err.message)
    return 0
  }
}

/**
 * The name is on the hiscores again (it was found, or the profile was renamed and the new name was): the "we can't find it" notice has done its job,
 * so it goes from the bell. Never throws.
 */
export async function clearNameMissing(playerId) {
  try {
    await pool.query(`DELETE FROM notifications WHERE type = 'profile_missing' AND dedupe_key LIKE $1`, [`profile-missing:${playerId}:%`])
  } catch (err) {
    console.error('[name change] could not clear the notice:', err.message)
  }
}
