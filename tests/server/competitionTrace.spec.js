// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { buildTrace, groupTotals, traceTimes } from '../../server/src/utils/competitionTrace.js'

const H = 3_600_000

describe('traceTimes', () => {
  it('reads hourly for a short race and spreads out a long one, always ending at the end', () => {
    const day = traceTimes(0, 24 * H)
    expect(day).toHaveLength(25)
    expect(day[1] - day[0]).toBe(H)
    const week = traceTimes(0, 7 * 24 * H)
    expect(week.length).toBeLessThanOrEqual(48)
    expect(week[week.length - 1]).toBe(7 * 24 * H)
    expect(week[0]).toBe(0)
    const month = traceTimes(0, 30 * 24 * H)
    expect(month.length).toBeLessThanOrEqual(48)
  })
  it('has nothing to read for a race with no time passed', () => {
    expect(traceTimes(1000, 1000)).toEqual([])
    expect(traceTimes(2000, 1000)).toEqual([])
  })
})

describe('buildTrace', () => {
  const times = [0, 10 * H, 20 * H, 30 * H]
  const members = [
    { playerId: 1, username: 'ann', displayName: 'Ann', startValue: 1000, startAtMs: 0 },
    { playerId: 2, username: 'bob', displayName: 'Bob', startValue: 500, startAtMs: 0 },
  ]
  const readings = new Map([
    [1, [{ at: -5 * H, value: 1000 }, { at: 8 * H, value: 1400 }, { at: 25 * H, value: 2000 }]],
    [2, [{ at: 12 * H, value: 900 }, { at: 22 * H, value: 2500 }]],
  ])

  it('reads each entrant\'s gain at each moment from their newest check up to then, biggest finisher first', () => {
    const out = buildTrace({ members, readings, times })
    expect(out.map((s) => s.username)).toEqual(['bob', 'ann'])
    expect(out[0].values).toEqual([0, 0, 400, 2000])
    expect(out[1].values).toEqual([0, 400, 400, 1000])
  })

  it('starts a late joiner\'s line when they began, and leaves out someone whose start was never taken', () => {
    const out = buildTrace({
      members: [{ ...members[0], startAtMs: 15 * H }, { playerId: 3, username: 'cy', displayName: 'Cy', startValue: null, startAtMs: null }],
      readings,
      times,
    })
    expect(out).toHaveLength(1)
    expect(out[0].values).toEqual([null, null, 400, 1000])
  })

  it('never goes below nothing', () => {
    const out = buildTrace({ members: [members[0]], readings: new Map([[1, [{ at: 1, value: 900 }]]]), times })
    expect(out[0].values.every((v) => v === 0)).toBe(true)
  })
})

describe('groupTotals', () => {
  it('adds everyone up at each moment, and counts a late joiner as nothing until they start', () => {
    const series = [
      { values: [0, 100, 300] },
      { values: [0, 50, 50] },
      { values: [null, null, 25] },
    ]
    expect(groupTotals(series, 3)).toEqual([0, 150, 375])
  })
  it('is all zeros with nobody', () => {
    expect(groupTotals([], 2)).toEqual([0, 0])
  })
})
