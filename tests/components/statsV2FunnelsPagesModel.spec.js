import { describe, expect, it } from 'vitest'
import { funnelSummary, insightsFor, pctText, stepRows } from '@/components/admin/statsv2/funnelModel'
import { daysOf, enough, figuresOf, pageName, sortPages } from '@/components/admin/statsv2/pagesModel'

const funnel = {
  biggestDrop: 1,
  steps: [
    { key: 'a', label: 'Visited', value: 200 },
    { key: 'b', label: 'Signed up', value: 50, independent: 60, bypassed: 10, ofFirst: 25, ofPrevious: 25, lost: 150, medianLabel: '2m', lowSample: false },
    { key: 'c', label: 'Claimed', value: 10, ofFirst: 5, ofPrevious: 20, lost: 40, lowSample: true },
  ],
}

describe('funnel model', () => {
  it('turns steps into rows with widths and drops', () => {
    const rows = stepRows(funnel)
    expect(rows.map((r) => r.width)).toEqual([100, 25, 5])
    expect(rows[0].drop).toBeNull()
    expect(rows[1].drop).toMatchObject({ carried: 25, lost: 150, time: '2m', worst: true })
    expect(rows[2].drop).toMatchObject({ worst: false, small: true })
    expect(rows[1].skipped).toEqual({ did: 60, without: 10 })
    expect(rows[1].ghost).toBe(30)
  })

  it('sums up how far people got and where they stopped', () => {
    expect(funnelSummary(funnel)).toEqual({
      started: 200,
      startLabel: 'Visited',
      finished: 10,
      finishLabel: 'Claimed',
      finishedPct: 5,
      worst: { from: 'Visited', to: 'Signed up', lost: 150, lostPct: 75 },
    })
    expect(funnelSummary({ steps: [{ key: 'a', label: 'x', value: 0 }] })).toBeNull()
  })

  it('keeps the notes for everyone and for the funnel shown, and formats percentages', () => {
    const list = [{ title: 'all' }, { title: 'mine', funnel: 'planner' }, { title: 'other', funnel: 'clans' }, { title: 'x', kind: 'drop' }, { title: 'Planner: nobody got there', funnel: 'planner' }]
    expect(insightsFor(list, 'planner').map((i) => i.title)).toEqual(['all', 'mine', 'Planner: nobody got there'])
    expect(insightsFor(list, 'planner', 'Planner').map((i) => i.title)).toEqual(['all', 'mine', 'Nobody got there'])
    expect(pctText(12.34)).toBe('12.3%')
    expect(pctText(50)).toBe('50%')
    expect(pctText(null)).toBe('–')
  })
})

describe('pages model', () => {
  const page = (path, views, use) => ({ path, views, use, daily: [1, 0, 3], dailyPeople: [1, 0, 2] })
  it('names pages and knows when a page has enough views', () => {
    expect(pageName('/')).toBe('Home and dashboard')
    expect(enough({ use: { followed: 10 } })).toBe(true)
    expect(enough({ use: { followed: 9 } })).toBe(false)
  })

  it('sorts by a measure and puts pages with too few views last', () => {
    const pages = [page('/a', 100, { followed: 5, acted: 0.9 }), page('/b', 50, { followed: 20, acted: 0.2 }), page('/c', 40, { followed: 20, acted: 0.5 })]
    expect(sortPages(pages, 'views').map((p) => p.path)).toEqual(['/a', '/b', '/c'])
    expect(sortPages(pages, 'acted').map((p) => p.path)).toEqual(['/c', '/b', '/a'])
  })

  it('writes the figures for a phone and lists only the days a page was opened', () => {
    expect(figuresOf(page('/a', 100, { followed: 20, acted: 0.12, ms: 58000, cameBack: 0.16 }))).toBe('12% used it · 58s · 16% came back')
    expect(figuresOf(page('/a', 100, { followed: 2 }))).toBe('')
    expect(daysOf(page('/a', 4), ['d1', 'd2', 'd3'])).toEqual([
      { label: 'd3', views: 3, people: 2 },
      { label: 'd1', views: 1, people: 1 },
    ])
  })
})
