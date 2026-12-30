// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { nextNotFound, isOffHiscores, OFF_HISCORES_DAYS } from '../../server/src/utils/hiscoresMiss.js'

const at = (s) => new Date(s)

describe('counting the days a player was not found on the hiscores', () => {
  it('starts at one day on the first miss', () => {
    const n = nextNotFound({ days: 0, since: null, at: null }, at('2026-12-20T15:00:00Z'))
    expect(n.days).toBe(1)
    expect(n.since).toEqual(at('2026-12-20T15:00:00Z'))
  })

  it('does not count a second miss on the same day, however many checks there are', () => {
    let s = nextNotFound(null, at('2026-12-20T15:00:00Z'))
    s = nextNotFound(s, at('2026-12-20T18:00:00Z'))
    s = nextNotFound(s, at('2026-12-20T20:30:00Z'))
    expect(s.days).toBe(1)
    expect(s.since).toEqual(at('2026-12-20T15:00:00Z'))
  })

  it('counts each new day, and keeps when the first miss was', () => {
    let s = nextNotFound(null, at('2026-12-20T15:00:00Z'))
    s = nextNotFound(s, at('2026-12-21T15:00:00Z'))
    s = nextNotFound(s, at('2026-12-22T15:00:00Z'))
    expect(s.days).toBe(3)
    expect(s.since).toEqual(at('2026-12-20T15:00:00Z'))
  })

  it('goes by the site\'s own day, not UTC', () => {
    // 11 PM and 1 AM Eastern are two different days, though 4 hours apart.
    let s = nextNotFound(null, at('2026-12-21T04:00:00Z'))
    s = nextNotFound(s, at('2026-12-21T06:00:00Z'))
    expect(s.days).toBe(2)
  })
})

describe('when a player counts as off the hiscores', () => {
  it('takes three days in a row', () => {
    expect(OFF_HISCORES_DAYS).toBe(3)
    expect([0, 1, 2, 3, 9].map(isOffHiscores)).toEqual([false, false, false, true, true])
    expect(isOffHiscores(null)).toBe(false)
  })
})
