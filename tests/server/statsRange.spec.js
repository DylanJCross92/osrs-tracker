import { describe, expect, it } from 'vitest'
import { bucketLabels, isHourly, lastHours, sqlSince, statsHour } from '../../server/src/utils/statsRange.js'
import { summarize, summarizeTraffic } from '../../server/src/utils/shareStats.js'
import { summarizeEvents } from '../../server/src/utils/events.js'
import { statsDay } from '../../server/src/utils/statsDay.js'
import { dayLabel, dayLong, lastBuckets, rangeText } from '@/components/admin/stats/statsFormat'
import { buildUsage } from '@/utils/featureUsage'

// A range of 1 day on the statistics pages is the last 24 hours, an hour at a time.
const NOW = Date.parse('2026-12-10T15:30:00Z') // 10:30 AM Eastern

describe('the last 24 hours', () => {
  it('is 24 Eastern hours ending with this one, the same on the server and the page', () => {
    const hours = lastHours(24, NOW)
    expect(hours).toHaveLength(24)
    expect(hours[0]).toBe('2026-12-09T11')
    expect(hours.at(-1)).toBe('2026-12-10T10')
    expect(lastBuckets(1, NOW)).toEqual(hours)
    expect(statsHour(Date.parse('2026-12-10T05:00:00Z'))).toBe('2026-12-10T00')
  })

  it('leaves longer ranges as whole days', () => {
    expect(isHourly(7)).toBe(false)
    expect(bucketLabels(3, '2026-12-10')).toEqual(['2026-12-08', '2026-12-09', '2026-12-10'])
    expect(sqlSince(7, 'at', 'day')).toMatch(/^day > .* - \$1::int$/)
    // The hourly condition still names the parameter, so the same query parameters work for both.
    expect(sqlSince(1, 'at', 'day')).toContain('$1::int')
  })

  it('counts shares, visits and events into hours, with "today" meaning since midnight', () => {
    const today = statsDay()
    const hour = lastHours().at(-1)
    const shared = summarize([{ day: hour, type: 'visit', kind: 'site', detail: 'google', n: 3 }], 1, today)
    expect(shared.daily).toHaveLength(24)
    expect(shared.daily.at(-1)).toMatchObject({ day: hour, site: 3 })
    expect(summarizeTraffic([{ day: hour, detail: 'direct', n: 2 }], [], 1, today).daily.at(-1).total).toBe(2)
    const [event] = summarizeEvents([{ name: 'login', day: hour, n: 4 }], [{ name: 'login', total: 4, accounts: 1 }], 1, today)
    expect(event.daily.at(-1)).toBe(4)
    expect(event.today).toBe(4)
  })

  it('reads as hours on the page', () => {
    expect(rangeText(1)).toBe('24 hours')
    expect(rangeText(30)).toBe('30 days')
    expect(dayLabel('2026-12-10T00')).toBe('12 AM')
    expect(dayLong('2026-12-10T15')).toContain('3 PM ET')
  })

  it('shows every hour of feature use and compares the last 12 with the 12 before', () => {
    const daily = Array.from({ length: 24 }, (_, i) => (i < 12 ? 1 : 2))
    const out = buildUsage({ labels: lastHours(24, NOW), features: [{ key: 'planner', daily }] }, { days: 1 })
    expect(out.labels).toHaveLength(24)
    expect(out.rows[0]).toMatchObject({ total: 36, recent: 24, before: 12, change: 1 })
  })
})
