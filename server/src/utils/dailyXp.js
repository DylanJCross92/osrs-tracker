// Day-by-day XP gained across the whole site (for the admin view on Discover). Pure, so the gap filling is easy to test.
import { addDays } from './dates.js'

/**
 * rows: [{ day: 'YYYY-MM-DD', hr, xp, players }]: a row with no `hr` is a whole day (only days that had any gain), one with `hr` (0 to 23, 0 being the game
 * day's first hour) is that hour of the day. today: 'YYYY-MM-DD'.
 * Returns exactly `days` entries, oldest first and ending today, with zeros for quiet days: { day, xp, players, hours: [24 numbers] }.
 */
export function fillDailyXp(rows, days, today) {
  const byDay = new Map()
  const hours = new Map()
  for (const r of rows) {
    if (r.hr == null) byDay.set(r.day, r)
    else {
      if (!hours.has(r.day)) hours.set(r.day, new Array(24).fill(0))
      hours.get(r.day)[Number(r.hr)] = Number(r.xp)
    }
  }
  return Array.from({ length: days }, (_, i) => {
    const day = addDays(today, i - (days - 1))
    const r = byDay.get(day)
    return { day, xp: r ? Number(r.xp) : 0, players: r ? Number(r.players) : 0, hours: hours.get(day) || new Array(24).fill(0) }
  })
}
