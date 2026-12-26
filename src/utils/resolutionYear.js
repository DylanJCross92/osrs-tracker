/** The year new year's resolutions are for: next year from November on (people plan ahead then), else this one. Kept on its own so a page that only links to /resolutions does not load the planner. */
export const resolutionYear = (now = new Date()) => now.getFullYear() + (now.getMonth() >= 10 ? 1 : 0)

const MINUTE = 60_000
const DAY = 86_400_000

/**
 * How far off the year is: { started: false, days, hours, minutes } until 1 January (local time), then { started: true, daysIn, weeksLeft } once it has begun.
 * Kept here with resolutionYear so the page's countdown loads no planner code.
 */
export function newYearCountdown(year, now = new Date()) {
  const start = new Date(year, 0, 1)
  const end = new Date(year, 11, 31, 23, 59, 59)
  if (now >= start) {
    return { started: true, daysIn: Math.floor((now - start) / DAY), weeksLeft: Math.max(0, Math.ceil((end - now) / (7 * DAY))) }
  }
  const left = start - now
  return { started: false, days: Math.floor(left / DAY), hours: Math.floor((left % DAY) / (60 * MINUTE)), minutes: Math.floor((left % (60 * MINUTE)) / MINUTE) }
}

/** The countdown in words: "5 days, 3 hours to 2027", "under an hour to 2027", or "2027 is 12 days old, with 51 weeks left". */
export function countdownText(year, now = new Date()) {
  const c = newYearCountdown(year, now)
  const n = (v, word) => `${v} ${word}${v === 1 ? '' : 's'}`
  if (c.started) return c.daysIn === 0 ? `${year} has begun, with ${n(c.weeksLeft, 'week')} to make it count` : `${year} is ${n(c.daysIn, 'day')} old, with ${n(c.weeksLeft, 'week')} left`
  if (c.days > 0) return `${n(c.days, 'day')}${c.hours ? `, ${n(c.hours, 'hour')}` : ''} to ${year}`
  if (c.hours > 0) return `${n(c.hours, 'hour')}${c.minutes ? `, ${n(c.minutes, 'minute')}` : ''} to ${year}`
  return `${n(Math.max(c.minutes, 1), 'minute')} to ${year}`
}
