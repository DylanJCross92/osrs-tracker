// A name that is no longer on the hiscores: most likely the player changed their name in game (their old name then stops being found), though it
// can also be a ban, a deleted account or a name that is not shown any more. The sweep notes each check that does not find a player; once that
// has happened on OFF_HISCORES_DAYS different days in a row (with no successful check between them), the player is marked as off the hiscores,
// everywhere they show up. One successful check clears it again.

export const OFF_HISCORES_DAYS = 3

const TZ = process.env.APP_TIMEZONE || 'America/New_York'
// "2026-12-30" in the site's own time zone, so a day means the same day it does everywhere else on the site.
const dayKey = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: TZ })

/**
 * The count after one more check that did not find the player. `state` is what is stored ({ days, since, at }: how many separate days in a row,
 * when the first miss was, when the latest was); a second miss on the same day adds nothing.
 */
export function nextNotFound(state, now = new Date()) {
  const days = Number(state?.days) || 0
  if (!days || !state?.at) return { days: 1, since: now, at: now }
  const sameDay = dayKey(state.at) === dayKey(now)
  return { days: sameDay ? days : days + 1, since: state.since || state.at, at: now }
}

/** Has the player been missing for long enough to say so? */
export const isOffHiscores = (days) => Number(days) >= OFF_HISCORES_DAYS
