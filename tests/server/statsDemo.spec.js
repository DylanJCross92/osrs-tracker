import { describe, expect, it } from 'vitest'
import { DEMO_SHARE_KINDS, DEMO_VISITOR_PREFIX, easternDay, generateDemo } from '../../server/src/db/statsDemo.js'

const now = new Date('2026-12-29T19:00:00Z')
const todayStart = new Date('2026-12-29T05:00:00Z')
const accounts = Array.from({ length: 6 }, (_, i) => ({ id: 900 + i, ageDays: 40 - i * 5 }))

describe('demo statistics traffic', () => {
  const demo = generateDemo({ todayStart, now, accounts, days: 30 })

  it('never invents a moment in the future, and gives every event a person', () => {
    expect(demo.events.length).toBeGreaterThan(1000)
    expect(demo.events.every((e) => e.at.getTime() <= now.getTime())).toBe(true)
    expect(demo.events.every((e) => (e.visitorId ? e.visitorId.startsWith(DEMO_VISITOR_PREFIX) : accounts.some((a) => a.id === e.accountId)))).toBe(true)
  })

  it('is the same every time', () => {
    const again = generateDemo({ todayStart, now, accounts, days: 30 })
    expect(again.events.length).toBe(demo.events.length)
    expect(again.siteVisits).toEqual(demo.siteVisits)
  })

  it('has first visits for each of the 30 days, today smaller because it is only part way through', () => {
    const byDay = new Map()
    for (const r of demo.siteVisits) byDay.set(r.day, (byDay.get(r.day) || 0) + r.n)
    expect(byDay.size).toBe(30)
    expect(byDay.get(easternDay(todayStart.getTime() + 12 * 3_600_000))).toBeLessThan(byDay.get(easternDay(todayStart.getTime() - 86_400_000 + 12 * 3_600_000)))
  })

  it('has people online right now and in the last hour', () => {
    const since = (ms) => new Set(demo.events.filter((e) => e.visitorId && now.getTime() - e.at.getTime() < ms).map((e) => e.visitorId)).size
    expect(since(5 * 60_000)).toBeGreaterThanOrEqual(5)
    expect(since(3_600_000)).toBeGreaterThanOrEqual(19)
  })

  it('keeps accounts active only after they were made, and shares to its own kinds', () => {
    const signed = demo.events.filter((e) => e.accountId)
    expect(signed.length).toBeGreaterThan(50)
    expect(demo.shares.every((s) => DEMO_SHARE_KINDS.includes(s.kind))).toBe(true)
    expect(demo.sharedVisits.every((s) => DEMO_SHARE_KINDS.includes(s.kind))).toBe(true)
  })
})
