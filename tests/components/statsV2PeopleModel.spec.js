import { describe, expect, it } from 'vitest'
import { buildPeriods, changeOf, footnoteOf, hourBars } from '@/components/admin/statsv2/peopleModel'

const period = (people, returning = 0, extra = {}) => ({ people, returning, fresh: people - returning, signedIn: 0, leftAtOnce: 0, ...extra })
const data = (over = {}) => ({
  generatedAt: '2026-12-29T19:57:00Z',
  since: '2020-01-01',
  today: period(82, 42),
  yesterday: period(153),
  yesterdayByNow: period(97),
  week: period(603, 154, { leftAtOnce: 4 }),
  weekBeforeByNow: period(959),
  newAccounts: { today: 3, yesterdayByNow: 9, week: 50, weekBeforeByNow: 27 },
  untrackedViews: 2,
  ...over,
})

describe('the People block figures', () => {
  it('says how a figure moved, in per cent and in people', () => {
    expect(changeOf(82, 97)).toMatchObject({ dir: 'down', text: '15%', by: '15' })
    expect(changeOf(10, 5)).toMatchObject({ dir: 'up', text: '100%' })
    expect(changeOf(5, 5)).toMatchObject({ dir: 'flat', text: 'Same' })
    expect(changeOf(1000, 999).text).toBe('<1%')
  })

  it('compares today and the week with the same stretch before, and gives each small figure its share', () => {
    const [today, week] = buildPeriods(data())
    expect(today.change.text).toBe('15%')
    expect(today.bars.map((b) => b.n)).toEqual([82, 97])
    expect(today.stats.map((s) => s.label)).toEqual(['Returning', 'New', 'Signed in', 'Signed up'])
    expect(today.stats[0].share).toBe(51)
    expect(week.change.dir).toBe('down')
    expect(week.projected).toBeNull()
  })

  it('guesses the day total from how much of yesterday had passed, only with enough to go on', () => {
    expect(buildPeriods(data())[0].projected).toBe(129)
    expect(buildPeriods(data({ yesterdayByNow: period(6) }))[0].projected).toBeNull()
  })

  it('gives no comparison before the records reach back that far', () => {
    const [today, week] = buildPeriods(data({ since: '2999-01-01' }))
    expect(today.change).toBeNull()
    expect(today.foot).toBe('No yesterday to compare with yet.')
    expect(week.bars).toEqual([])
  })

  it('writes the small print, and sizes the hour bars against the busiest hour', () => {
    expect(footnoteOf(data())).toContain('4 visits this week opened a page and left at once')
    expect(footnoteOf(data())).toContain('2 page views came from browsers that ask not to be tracked')
    const bars = hourBars([{ at: 'a', people: 0 }, { at: 'b', people: 5 }, { at: 'c', people: 10 }])
    expect(bars.map((b) => b.height)).toEqual(['2px', '50%', '100%'])
  })
})
