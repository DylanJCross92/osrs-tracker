// The line under the dashboard's week chart: how fast the week went, against the week before, and what that speed reaches.
// Pure: it reads the player's tracked snapshots (oldest first) and their latest stats.
import { dailyXp } from '@/utils/compare'
import { paceRates, paceSpanDays } from '@/utils/weekDays'
import { levelAtXp, xpAtLevel } from '@/utils/xpLevels'
import { SKILL_NAMES } from '@/utils/osrsSkills'

const DAY = 86_400_000
// A 99 further off than this is not a forecast, it is a wish.
const MAX_DAYS = 730

/**
 * { avg, prev, change, next }
 * avg    XP a day over the last 7 game days (the real time they cover, so a morning is not counted as an empty day)
 * prev   XP a day over the 7 days before them, or null when there is no history for them
 * change percent up or down on that week (whole number), or null when it cannot be told
 * next   the 99 this pace reaches soonest: { skill, days, date, left }, or null
 * Returns null when there is not enough tracked history for a pace.
 */
export function weeklyPace({ tracked = [], latest = null, now = Date.now() } = {}) {
  const span = paceSpanDays(tracked, now)
  if (!span) return null
  const last14 = dailyXp(tracked, 14, now)
  const thisWeek = last14.slice(7).reduce((n, d) => n + d.xp, 0)
  const before = last14.slice(0, 7).reduce((n, d) => n + d.xp, 0)
  const avg = thisWeek / span
  if (!(avg > 0)) return null
  // The week before only counts when the history reaches back that far (a new player has no "last week").
  const firstAt = new Date(tracked[0].capturedAt).getTime()
  const hasBefore = firstAt <= now - 8 * DAY && before > 0
  const prev = hasBefore ? before / 7 : null
  const change = prev ? Math.round((avg / prev - 1) * 100) : null

  let next = null
  const pace = paceRates(tracked, now)
  if (pace && latest?.skills) {
    for (const skill of SKILL_NAMES) {
      if (skill === 'Overall') continue
      const xp = Number(latest.skills[skill]?.xp)
      const rate = pace.rates.get(skill) || 0
      // Only skills being trained now: one left alone for days is not on its way to anything.
      if (!Number.isFinite(xp) || !(rate > 0) || levelAtXp(xp) >= 99 || (pace.recent.size && !pace.recent.has(skill))) continue
      const left = xpAtLevel(99) - xp
      const days = left / rate
      if (days > MAX_DAYS || (next && days >= next.days)) continue
      next = { skill, days, left, date: new Date(now + days * DAY) }
    }
  }
  return { avg, prev, change, next }
}
