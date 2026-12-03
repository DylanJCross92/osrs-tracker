import { describe, it, expect, vi, afterEach } from 'vitest'
import { siteActivity } from '../../src/utils/time'

describe('siteActivity', () => {
  afterEach(() => {
    vi.useRealTimers()
  })
  const at = (ms) => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-03T15:00:00Z'))
    return new Date(Date.now() - ms).toISOString()
  }
  const MIN = 60_000
  const DAY = 1440 * MIN

  it('says the owner is on now for a visit in the last ten minutes', () => {
    expect(siteActivity(at(7 * MIN))).toEqual({ now: true, text: 'On TickGains now' })
  })

  it('says how long ago within the week', () => {
    expect(siteActivity(at(25 * MIN)).text).toBe('On TickGains 25m ago')
    expect(siteActivity(at(5 * 60 * MIN)).text).toBe('On TickGains 5h ago')
    expect(siteActivity(at(3 * DAY)).text).toBe('On TickGains 3d ago')
  })

  it('gives the date for anything older, with the year once it is another one', () => {
    expect(siteActivity(at(20 * DAY)).text).toMatch(/^Last on TickGains \S+ 13th$/)
    expect(siteActivity(at(400 * DAY)).text).toMatch(/, 2025$/)
  })

  it('says nothing when it is not known', () => {
    expect(siteActivity(undefined)).toBeNull()
    expect(siteActivity('nonsense')).toBeNull()
  })
})
