import { describe, expect, it } from 'vitest'
import { barHeight, dayLabel, rangeLabel, shareText, wrappedSeason, wrappedYear } from '@/utils/wrapped'

describe('wrapped season', () => {
  it('is on in December and January, for the year that is ending or just ended', () => {
    expect(wrappedSeason(new Date(2026, 11, 2))).toEqual({ open: true, year: 2026 })
    expect(wrappedSeason(new Date(2027, 0, 10))).toEqual({ open: true, year: 2026 })
    expect(wrappedSeason(new Date(2027, 5, 10))).toEqual({ open: false, year: 2027 })
  })
  it('takes a sensible ?year= and ignores anything else', () => {
    const now = new Date(2026, 11, 2)
    expect(wrappedYear('2025', now)).toBe(2025)
    expect(wrappedYear('2030', now)).toBe(2026)
    expect(wrappedYear('abc', now)).toBe(2026)
    expect(wrappedYear(undefined, new Date(2027, 0, 5))).toBe(2026)
  })
})

describe('wrapped words', () => {
  it('writes days and ranges', () => {
    expect(dayLabel('2026-03-04')).toBe('Mar 4')
    expect(rangeLabel('2026-03-04', '2026-03-04')).toBe('Mar 4')
    expect(rangeLabel('2026-03-04', '2026-03-09')).toBe('Mar 4 to Mar 9')
  })
  it('writes the post', () => {
    expect(shareText({ year: 2026, totalXp: 41_171_233, daily: true, activeDays: 293, persona: { title: 'The Grinder' } })).toBe("My 2026 in OSRS: 41.2M XP on 293 days. I'm The Grinder. #TickGainsWrapped")
    expect(shareText({ year: 2026, totalXp: 250_000, daily: true, activeDays: 5, persona: { title: 'The Adventurer' } })).toContain('250K XP')
    expect(shareText({ year: 2026, totalXp: 250_000, daily: false, activeDays: 0, persona: { title: 'The Adventurer' } })).toBe("My 2026 in OSRS: 250K XP. I'm The Adventurer. #TickGainsWrapped")
  })
  it('can ask the reader to beat it, before the hashtag', () => {
    const w = { year: 2026, totalXp: 41_171_233, daily: true, activeDays: 293, persona: { title: 'The Grinder' } }
    expect(shareText(w, { challenge: true })).toBe("My 2026 in OSRS: 41.2M XP on 293 days. I'm The Grinder. Think you can beat it? #TickGainsWrapped")
  })
  it('sizes the month bars against the biggest month', () => {
    expect(barHeight(0, 100)).toBe(0)
    expect(barHeight(100, 100)).toBe(100)
    expect(barHeight(50, 100)).toBe(50)
    expect(barHeight(1, 1000)).toBe(6)
  })
})
