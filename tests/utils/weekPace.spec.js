import { describe, it, expect } from 'vitest'
import { weeklyPace } from '@/utils/weekPace'
import { xpAtLevel } from '@/utils/xpLevels'

const now = new Date('2026-11-14T15:00:00Z').getTime()
const DAY = 86_400_000
// One snapshot a day at 12:00 UTC for `days` days up to now, gaining `perDay` Mining XP (and overall) each day, `old` a day before day 7.
function history(days, perDay, { older = perDay } = {}) {
  const out = []
  let xp = xpAtLevel(80)
  for (let i = days; i >= 0; i--) {
    const rate = i > 7 ? older : perDay
    xp += i === days ? 0 : rate
    out.push({ capturedAt: new Date(now - i * DAY).toISOString(), overallXp: xp, skills: { Mining: { xp, level: 80 } } })
  }
  return out
}
const latestOf = (snaps) => snaps[snaps.length - 1]

describe('weeklyPace', () => {
  it('has nothing to say without history', () => {
    expect(weeklyPace({ tracked: [], now })).toBeNull()
    expect(weeklyPace({ tracked: history(0, 100_000), now })).toBeNull()
  })

  it('averages a day of the week and compares it with the week before', () => {
    const tracked = history(16, 200_000, { older: 100_000 })
    const p = weeklyPace({ tracked, latest: latestOf(tracked), now })
    expect(p.avg).toBeGreaterThan(150_000)
    expect(p.prev).toBeGreaterThan(0)
    expect(p.change).toBeGreaterThan(40)
  })

  it('does not invent a last week for a new player', () => {
    const tracked = history(5, 200_000)
    const p = weeklyPace({ tracked, latest: latestOf(tracked), now })
    expect(p.prev).toBeNull()
    expect(p.change).toBeNull()
  })

  it('names the 99 this pace reaches soonest, and when', () => {
    const tracked = history(10, 300_000)
    const latest = latestOf(tracked)
    const p = weeklyPace({ tracked, latest, now })
    expect(p.next.skill).toBe('Mining')
    expect(p.next.left).toBe(xpAtLevel(99) - latest.skills.Mining.xp)
    expect(p.next.date.getTime()).toBeGreaterThan(now)
    expect(Math.round(p.next.days)).toBe(Math.round(p.next.left / 300_000))
  })

  it('leaves out a 99 that is years away', () => {
    const tracked = history(10, 1_000)
    expect(weeklyPace({ tracked, latest: latestOf(tracked), now }).next).toBeNull()
  })
})
