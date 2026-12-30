import { describe, expect, it } from 'vitest'
import { busiestDay, feedEvents, leadChanges, leadersAt, niceScale } from '@/utils/competitionRace'

const trace = (rows, times = ['2026-12-14T00:00:00Z', '2026-12-15T00:00:00Z', '2026-12-16T00:00:00Z', '2026-12-17T00:00:00Z']) => ({
  times,
  series: rows.map(([username, values]) => ({ username, displayName: username.toUpperCase(), values })),
})

describe('who led the race', () => {
  const t = trace([
    ['ann', [0, 100, 150, 200]],
    ['bob', [0, 50, 400, 450]],
  ])
  it('is nobody until somebody gains, then whoever is ahead', () => {
    expect(leadersAt(trace([['ann', [0, 0, 5, 9]]]))).toEqual([-1, -1, 0, 0])
    expect(leadersAt(t)).toEqual([-1, 0, 1, 1])
  })
  it('counts each time the lead changed hands, not the first leader', () => {
    expect(leadChanges(t)).toEqual([{ index: 2, at: '2026-12-16T00:00:00Z', username: 'bob', displayName: 'BOB' }])
    expect(leadChanges(trace([['ann', [0, 10, 20, 30]], ['bob', [0, 5, 6, 7]]]))).toEqual([])
  })
  it('keeps the lead on a tie', () => {
    const tie = trace([['ann', [0, 10, 20, 30]], ['bob', [0, 10, 20, 30]]])
    expect(leadersAt(tie)).toEqual([-1, 0, 0, 0])
  })
  it('skips an entrant who had not started yet', () => {
    const late = trace([['ann', [0, 10, 10, 10]], ['bob', [null, null, 30, 30]]])
    expect(leadersAt(late)).toEqual([-1, 0, 1, 1])
  })
})

describe('busiestDay', () => {
  it('finds the day with the most growth across everyone', () => {
    const t = trace([['ann', [0, 100, 150, 200]], ['bob', [0, 50, 400, 450]]])
    const day = (ms) => new Date(ms).toISOString().slice(0, 10)
    expect(busiestDay(t, day)).toEqual({ day: '2026-12-15', total: 400 })
  })
  it('has no answer with too few points or no growth', () => {
    expect(busiestDay(trace([['a', [0, 1]]], ['2026-12-14T00:00:00Z', '2026-12-15T00:00:00Z']))).toBeNull()
    expect(busiestDay(trace([['a', [0, 0, 0, 0]]]))).toBeNull()
  })
})

describe('niceScale', () => {
  it('rounds the top up to a tidy number with even steps', () => {
    expect(niceScale(7_440_000, 4)).toEqual({ max: 8_000_000, ticks: [0, 2_000_000, 4_000_000, 6_000_000, 8_000_000] })
    expect(niceScale(0)).toEqual({ max: 1, ticks: [0, 1] })
    expect(niceScale(950).max).toBeGreaterThanOrEqual(950)
  })
})

describe('feedEvents', () => {
  const trace = {
    times: ['2026-12-14T00:00:00Z', '2026-12-15T00:00:00Z', '2026-12-16T00:00:00Z'],
    series: [
      { username: 'a', displayName: 'Ann', values: [0, 100, 9_000_000] },
      { username: 'b', displayName: 'Bob', values: [0, 500, 2_000_000] },
    ],
    totals: [0, 600, 11_000_000],
  }
  const events = feedEvents(trace, { fmt: (v) => `${v}`, startsAt: '2026-12-14T00:00:00Z', entrants: 2 })
  const of = (kind) => events.filter((e) => e.kind === kind)

  it('is newest first and has the lead changes and the round numbers the group passed', () => {
    expect(events[0].at).toBe('2026-12-16T00:00:00Z')
    expect(of('lead')[0]).toMatchObject({ title: 'Ann took the lead', detail: 'Overtook Bob' })
    expect(of('group').map((e) => e.title)).toContain('10000000 gained together')
    expect(of('group').length).toBeLessThanOrEqual(5)
  })
  it('says how the race began and who was first on the board', () => {
    expect(of('start')[0]).toMatchObject({ title: 'The race began', detail: '2 players at zero' })
    expect(of('first')[0].title).toBe('Bob was first on the board')
  })
  it('notes the busiest hour, the biggest hour of one player and players passing round numbers', () => {
    expect(of('hour')[0].title).toBe('10999400 gained together in one hour')
    expect(of('burst')[0].title).toBe('Ann gained 8999900 in one hour')
    expect(of('player').map((e) => e.title)).toEqual(expect.arrayContaining(['Ann was first to pass 5000000', 'Ann was first to pass 1000000']))
    expect(of('player').find((e) => e.title.endsWith('1000000')).detail).toBe('2 players have passed it so far')
  })
  it('is empty when nothing happened', () => {
    expect(feedEvents({ times: [], series: [], totals: [] })).toEqual([])
  })
})
