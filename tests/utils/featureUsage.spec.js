import { describe, it, expect } from 'vitest'
import { buildUsage, weekStart } from '@/utils/featureUsage'

// 14 days ending Tue 2026-12-01 (a Tuesday): 2026-11-18 (Wed) ... 2026-12-01.
const labels = Array.from({ length: 14 }, (_, i) => new Date(Date.parse('2026-11-18T00:00:00Z') + i * 86_400_000).toISOString().slice(0, 10))
const flat = (n) => labels.map(() => n)
const data = { labels, features: [{ key: 'planner', daily: flat(10) }, { key: 'items', daily: flat(3) }, { key: 'home', daily: flat(1) }] }

describe('weekStart', () => {
  it('finds the Monday of a day\'s week', () => {
    expect(weekStart('2026-12-01')).toBe('2026-11-30')
    expect(weekStart('2026-11-29')).toBe('2026-11-23') // a Sunday
    expect(weekStart('2026-11-30')).toBe('2026-11-30')
  })
})

describe('buildUsage', () => {
  it('lists the busiest parts first with readable names and the last days per day', () => {
    const u = buildUsage(data, { mode: 'day', days: 7 })
    expect(u.labels).toHaveLength(7)
    expect(u.rows.map((r) => r.label)).toEqual(['Account Planner', 'GE prices', 'Home and dashboard'])
    expect(u.rows[0].total).toBe(70)
    expect(u.top[0].key).toBe('planner')
  })
  it('compares the last seven days with the seven before', () => {
    const grown = { labels, features: [{ key: 'planner', daily: labels.map((_, i) => (i < 7 ? 10 : 15)) }, { key: 'items', daily: flat(0) }] }
    const u = buildUsage(grown, { days: 14 })
    expect(u.rows[0]).toMatchObject({ recent: 105, before: 70 })
    expect(u.rows[0].change).toBeCloseTo(0.5)
    expect(u.rows[1].change).toBeNull()
  })
  it('groups by whole week, dropping a first week that starts part way, and keeps the running one', () => {
    const u = buildUsage(data, { mode: 'week' })
    // 11-18 (Wed) .. 11-22 is a part week and is dropped; 11-23..11-29 is whole; 11-30..12-01 is the running one.
    expect(u.labels).toEqual(['2026-11-23', '2026-11-30'])
    expect(u.rows[0].values).toEqual([70, 20])
    expect(u.partial).toBe(true)
  })
  it('folds the rest into one row past the limit', () => {
    const many = { labels, features: ['a', 'b', 'c', 'd'].map((k, i) => ({ key: k, daily: flat(10 - i) })) }
    const u = buildUsage(many, { days: 14, limit: 2 })
    expect(u.rows.map((r) => r.key)).toEqual(['a', 'b', '_rest'])
    expect(u.rows[2].total).toBe((8 + 7) * 14)
  })
  it('copes with no data', () => {
    expect(buildUsage(null).rows).toEqual([])
  })
})
