import { describe, expect, it } from 'vitest'
import { addPageUse, summarizePages } from '../../server/src/utils/events.js'

const today = '2026-12-11'
const rows = [
  { path: '/discover', day: '2026-12-10', n: 5, people: 3 },
  { path: '/discover', day: '2026-12-11', n: 2, people: 2 },
  { path: '/discover', day: null, n: 7, people: 4 },
  { path: '/player/oo%20jake', day: '2026-12-11', n: 9, people: 1 },
  { path: '/player/oo%20jake', day: null, n: 9, people: 1 },
]

describe('visits to each page', () => {
  it('lists the most viewed first, with each day and the visitors over the whole range', () => {
    const out = summarizePages(rows, 7, today)
    expect(out).toMatchObject({ day: '', count: 2, views: 16 })
    expect(out.pages.map((p) => [p.path, p.views, p.people])).toEqual([['/player/oo jake', 9, 1], ['/discover', 7, 4]])
    expect(out.pages[1].daily.slice(-2)).toEqual([5, 2])
    expect(out.pages[1].dailyPeople.slice(-2)).toEqual([3, 2])
  })

  it('ranks one day alone, leaving out pages not visited that day', () => {
    const out = summarizePages(rows, 7, today, { day: '2026-12-10' })
    expect(out).toMatchObject({ day: '2026-12-10', count: 1, views: 5 })
    expect(out.pages[0]).toMatchObject({ path: '/discover', views: 5, people: 3 })
  })

  it('finds pages by their address as it is read, and ignores a day outside the range', () => {
    expect(summarizePages(rows, 7, today, { q: 'OO Ja' }).pages.map((p) => p.path)).toEqual(['/player/oo jake'])
    expect(summarizePages(rows, 7, today, { day: '2020-01-01' }).day).toBe('')
    expect(summarizePages(rows, 7, today, { limit: 1 })).toMatchObject({ count: 2, views: 16, pages: [expect.anything()] })
  })
})

describe('what people did on a page', () => {
  const pages = summarizePages(rows, 7, today).pages
  const use = [
    { kind: 'page', page: '/discover', views: 20, acted: 5, went_on: 12, ms: 41000.4, people: 8, returned: 2 },
    { kind: 'action', page: '/discover', name: 'footer_link', n: 1 },
    { kind: 'action', page: '/discover', name: 'discover_journey_open', n: 6 },
    { kind: 'next', page: '/discover', name: '/player/oo%20jake', n: 12 },
    { kind: 'next', page: '/discover', name: null, n: 8 },
  ]

  it('shares out the views, with the most used things and the next pages first', () => {
    const discover = addPageUse(pages, use).find((p) => p.path === '/discover')
    expect(discover.use).toEqual({
      followed: 20,
      acted: 0.25,
      wentOn: 0.6,
      ms: 41000,
      cameBack: 0.25,
      actions: [{ name: 'discover_journey_open', n: 6 }, { name: 'footer_link', n: 1 }],
      next: [{ path: '/player/oo jake', share: 0.6 }],
      left: 0.4,
    })
    // The address as stored is only for matching; it is not sent on.
    expect(discover.key).toBeUndefined()
  })

  it('says nothing about a page nobody could be followed on, or who came back within one day', () => {
    const out = addPageUse(pages, use, { oneDay: true })
    expect(out.find((p) => p.path === '/discover').use.cameBack).toBeNull()
    expect(out.find((p) => p.path === '/player/oo jake').use).toBeNull()
  })
})

