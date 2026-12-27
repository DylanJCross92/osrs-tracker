import { KEYS } from '@/utils/accountData'

// The resolutions someone set up on /resolutions, kept in this browser and, because the key is one the account keeps in step (utils/accountData.js), with
// their account, so they come back on any device and the Discord bot can bring them in. The shape is cleaned again by the server (utils/userData.js):
//   { ids, hoursPerWeek, ordered, strategy, discord, year, name, summary: { headline, pace, rows: [{ title, when, tone }] } }
// `summary` is what the page said when it was saved (the bot shows it as it is; the page itself always works the answer out fresh).
const KEY = KEYS.resolutions

/** The saved resolutions, or null when there are none (or the stored copy is not one). */
export function readSavedResolutions() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || 'null')
    return v && typeof v === 'object' && Array.isArray(v.ids) && v.ids.length ? v : null
  } catch {
    return null
  }
}

/** Keeps these resolutions. Storage that is blocked only means they are not kept. */
export function writeSavedResolutions(value) {
  try {
    localStorage.setItem(KEY, JSON.stringify(value))
  } catch {
    /* not kept */
  }
}
