import { describe, expect, it } from 'vitest'
import { summarizePages } from '../../server/src/utils/events.js'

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
