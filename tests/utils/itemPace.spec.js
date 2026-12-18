import { describe, expect, it } from 'vitest'
import { etaText, weeklyPace } from '@/utils/itemGoals'

const now = Date.parse('2026-12-31T00:00:00Z')
const at = (daysAgo, score) => ({ at: new Date(now - daysAgo * 86_400_000).toISOString(), score })

describe('pace from a kill count history', () => {
  it('measures the last 30 days, from the count that held when they began', () => {
    expect(weeklyPace([at(60, 10), at(45, 40), at(5, 100)], { now })).toEqual({ perWeek: 14, days: 30 })
  })

  it('measures what there is of a shorter history, and nothing of under three days', () => {
    expect(weeklyPace([at(7, 10), at(1, 24)], { now })).toEqual({ perWeek: 14, days: 7 })
    expect(weeklyPace([at(2, 10), at(1, 24)], { now })).toBeNull()
    expect(weeklyPace([], { now })).toBeNull()
  })

  it('is zero for a count that has not moved', () => {
    expect(weeklyPace([at(90, 50)], { now })).toEqual({ perWeek: 0, days: 30 })
  })

  it('says how long in round words', () => {
    expect(etaText(5, 70)).toBe('under a day')
    expect(etaText(100, 100)).toBe('about 7 days')
    expect(etaText(264, 70)).toBe('about 4 weeks')
    expect(etaText(877, 70)).toBe('about 3 months')
    expect(etaText(10000, 7)).toBe('about 27 years')
    expect(etaText(100, 0)).toBe('')
  })
})
