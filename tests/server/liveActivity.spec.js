import { describe, expect, it } from 'vitest'
import { LIVE_FEED_LIMIT, LIVE_MINUTES, isBackground, pageOf, personKey, shapeLive } from '../../server/src/utils/liveActivity.js'

const now = new Date('2026-12-29T20:00:30Z').getTime()
const at = (secondsAgo) => new Date(now - secondsAgo * 1000).toISOString()
const V1 = 'a'.repeat(32)
const V2 = 'b'.repeat(32)
const ev = (secondsAgo, name, extra = {}) => ({ at: at(secondsAgo), name, props: {}, account_id: null, visitor_id: null, linked_account: null, ...extra })

describe('personKey', () => {
  it('names an account, a browser linked to one, a browser, or no one', () => {
    expect(personKey({ account_id: 4 })).toBe('a:4')
    expect(personKey({ visitor_id: V1, linked_account: 9 })).toBe('a:9')
    expect(personKey({ visitor_id: V1 })).toBe(`v:${V1}`)
    expect(personKey({})).toBe('n:anon')
  })
})

describe('pageOf', () => {
  it('drops the query and hash and keeps it short', () => {
    expect(pageOf({ page_path: '/player/Zezima?x=1#top' })).toBe('/player/Zezima')
    expect(pageOf({})).toBeNull()
    expect(pageOf({ page_path: `/${'a'.repeat(200)}` })).toHaveLength(80)
  })
})

describe('isBackground', () => {
  it('treats the site\'s own events as background, but not a page view or a chosen search', () => {
    expect(isBackground('page_interacted')).toBe(true)
    expect(isBackground('guide_view')).toBe(true)
    expect(isBackground('spa_page_view')).toBe(false)
    expect(isBackground('player_search', { matches: 3 })).toBe(true)
    expect(isBackground('player_search', { player: 'Zezima' })).toBe(false)
  })
})

describe('shapeLive', () => {
  const rows = [
    ev(5, 'player_search', { visitor_id: V1, props: { player: 'Zezima' } }),
    ev(8, 'page_interacted', { visitor_id: V1 }),
    ev(20, 'spa_page_view', { visitor_id: V1, props: { page_path: '/player/Zezima?x=1' } }),
    ev(150, 'spa_page_view', { account_id: 7, props: { page_path: '/planner' } }),
    ev(400, 'spa_page_view', { visitor_id: V2, props: { page_path: '/' } }),
    ev(1700, 'spa_page_view', { account_id: 7, props: { page_path: '/old' } }),
    ev(10, 'spa_page_view', { props: { page_path: '/secret' } }),
    ev(4000, 'spa_page_view', { visitor_id: 'c'.repeat(32), props: { page_path: '/too-old' } }),
  ]
  const who = new Map([[7, { email: 'a@example.test', players: ['Zezima'] }]])
  const out = shapeLive(rows, who, { now })

  it('counts different people by how recently they were seen', () => {
    expect(out.counts).toEqual({ m1: 1, m5: 2, m15: 3, m30: 3 })
  })
  it('gives a minute chart of the last 30 minutes ending now', () => {
    expect(out.minutes).toHaveLength(LIVE_MINUTES)
    expect(out.minutes.at(-1).people).toBe(1)
    expect(out.minutes.reduce((s, m) => s + m.people, 0)).toBeGreaterThanOrEqual(3)
  })
  it('lists people latest first with their page, name and last actions', () => {
    expect(out.people.map((p) => p.key)).toEqual([`v:${V1}`, 'a:7', `v:${V2}`])
    expect(out.people[0]).toMatchObject({ kind: 'visitor', page: '/player/Zezima', signedIn: false })
    expect(out.people[0].recent).toHaveLength(1)
    expect(out.people[0].recent[0].name).toBe('player_search')
    expect(out.people[1]).toMatchObject({ kind: 'account', label: 'Zezima', sub: 'a@example.test', page: '/planner', signedIn: true })
  })
  it('keeps people with no id out of the counts, and counts their recent actions on the side', () => {
    expect(out.people.some((p) => p.key === 'n:anon')).toBe(false)
    expect(out.untracked).toBe(1)
    expect(out.feed.find((f) => f.key === 'n:anon')?.label).toBe('Not followed')
  })
  it('shows where people are from their latest page, for those seen in the last 5 minutes', () => {
    expect(out.pages).toEqual([{ page: '/planner', people: 1 }, { page: '/player/Zezima', people: 1 }])
  })
  it('leaves the site\'s own events out of the feed but still counts the person as here', () => {
    expect(out.feed.some((f) => f.name === 'page_interacted')).toBe(false)
    const only = shapeLive([ev(3, 'page_interacted', { visitor_id: V1 })], new Map(), { now })
    expect(only.counts.m1).toBe(1)
    expect(only.people[0].events).toBe(0)
  })
  it('caps the feed and copes with nothing at all', () => {
    const many = Array.from({ length: 200 }, (_, i) => ev(i % 100, 'share_clicked', { visitor_id: V1 }))
    expect(shapeLive(many, new Map(), { now }).feed).toHaveLength(LIVE_FEED_LIMIT)
    const empty = shapeLive([], new Map(), { now })
    expect(empty.counts).toEqual({ m1: 0, m5: 0, m15: 0, m30: 0 })
    expect(empty.people).toEqual([])
    expect(empty.minutes).toHaveLength(LIVE_MINUTES)
  })
  it('counts an account whose last request was recent as here, even with nothing clicked, without doubling someone already listed', () => {
    const out = shapeLive([ev(1200, 'spa_page_view', { account_id: 7, props: { page_path: '/planner' } })], new Map([[7, { email: 'a@example.test', players: [] }]]), {
      now,
      requests: [{ id: 7, at: at(90) }, { id: 9, at: at(100) }, { id: 11, at: at(4000) }],
    })
    expect(out.counts).toEqual({ m1: 0, m5: 2, m15: 2, m30: 2 })
    expect(out.people.map((p) => p.key)).toEqual(['a:7', 'a:9'])
    expect(out.people[0].page).toBe('/planner')
    expect(out.people[1]).toMatchObject({ signedIn: true, page: null, events: 0 })
  })
})
