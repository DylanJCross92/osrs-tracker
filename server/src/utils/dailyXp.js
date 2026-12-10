// Day-by-day XP gained across the whole site (for the admin view on Discover). Pure, so the gap filling is easy to test.
import { bucketLabels } from './statsRange.js'

/**
 * rows: [{ day: 'YYYY-MM-DD', xp, players }] (only days that had any gain), today: 'YYYY-MM-DD'.
 * Returns exactly `days` entries, oldest first and ending today, with zeros for quiet days.
 */
export function fillDailyXp(rows, days, today) {
  const byDay = new Map(rows.map((r) => [r.day, r]))
  return bucketLabels(days, today).map((day) => {
    const r = byDay.get(day)
    return { day, xp: r ? Number(r.xp) : 0, players: r ? Number(r.players) : 0 }
  })
}
