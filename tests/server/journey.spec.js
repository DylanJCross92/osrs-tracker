import { describe, it, expect } from 'vitest'
import { buildJourney } from '../../server/src/utils/journey.js'

const at = (day, hour = 18) => new Date(Date.UTC(2026, 10, day, hour)).toISOString()
const row = (day, xp, level, hour) => ({ at: at(day, hour), xp, level })

describe('the journey to 99', () => {
  const rows = [row(1, 2_000_000, 80), row(2, 2_500_000, 82), row(3, 3_500_000, 85), row(20, 11_000_000, 97), row(21, 13_100_000, 99), row(25, 14_000_000, 99)]
  const j = buildJourney(rows)

  it('runs from the first save to the one that reached 99', () => {
    expect(j.reachedAt).toBe(at(21))
    expect(j.from).toEqual({ at: at(1), level: 80, xp: 2_000_000 })
    expect(j.days).toBe(20)
    expect(j.gained).toBe(11_100_000)
    expect(j.points[0][1]).toBe(2_000_000)
    expect(j.points.at(-1)[1]).toBe(13_100_000)
  })

  it('does not count a long gap between saves as one great day', () => {
    // 7.5M arrived across 17 days without a save; the best day is the 2.1M between two close saves.
    expect(j.bestDay.xp).toBe(2_100_000)
  })

  it('dates each level reached while tracked, and leaves earlier ones undated', () => {
    expect(j.levels.map((l) => [l.level, l.at])).toEqual([[50, null], [70, null], [80, null], [90, at(20)], [99, at(21)]])
  })

  it('starts at the last save before the XP moved, not years earlier', () => {
    const out = buildJourney([row(1, 0, 1), row(2, 0, 1), row(10, 0, 1), row(11, 500_000, 65), row(12, 13_100_000, 99)])
    expect(out.from.at).toBe(at(10))
    expect(out.days).toBe(2)
    expect(out.points).toHaveLength(3)
  })

  it('thins a very long climb but keeps both ends', () => {
    const long = Array.from({ length: 900 }, (_, i) => ({ at: new Date(Date.UTC(2023, 0, 1 + i, 18)).toISOString(), xp: i * 14_500, level: i === 899 ? 99 : 90 }))
    const out = buildJourney(long)
    expect(out.points.length).toBeLessThanOrEqual(185)
    expect(out.points[0][1]).toBe(0)
    expect(out.points.at(-1)[1]).toBe(899 * 14_500)
  })

  it('has nothing to draw when 99 was already there, or has not come', () => {
    expect(buildJourney([row(1, 14_000_000, 99), row(2, 15_000_000, 99)])).toMatchObject({ reachedAt: null, before: true, points: [] })
    expect(buildJourney([row(1, 1000, 10)])).toMatchObject({ reachedAt: null, before: false })
    expect(buildJourney([])).toMatchObject({ reachedAt: null })
  })
})
