import { describe, expect, it } from 'vitest'
import { TIME_CAP_MS, summarizeUsage } from '../../server/src/utils/accountUsage.js'

const t = (min, sec = 0) => `2026-12-08T10:${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}Z`
const view = (account, at, area) => ({ account, at, name: 'spa_page_view', area })
const act = (account, at, name) => ({ account, at, name, area: '' })

describe('summarizeUsage', () => {
  it('credits the time from each step to the next to the page the person was on', () => {
    const out = summarizeUsage([view(1, t(0), 'planner'), act(1, t(2), 'planner_goal_added'), view(1, t(3), 'items'), act(1, t(3, 30), 'page_interacted')])
    const planner = out.areas.find((a) => a.key === 'planner')
    const items = out.areas.find((a) => a.key === 'items')
    expect(planner.ms).toBe(3 * 60_000)
    expect(items.ms).toBe(30_000)
    expect(out.areas[0].key).toBe('planner')
  })

  it('counts a long pause inside a visit as at most the cap, and a gap that ends a visit as nothing', () => {
    const out = summarizeUsage([view(1, t(0), 'planner'), view(1, t(20), 'items'), { account: 1, at: '2026-12-08T13:00:00Z', name: 'spa_page_view', area: 'items' }])
    expect(out.areas.find((a) => a.key === 'planner').ms).toBe(TIME_CAP_MS)
    expect(out.areas.find((a) => a.key === 'items').ms).toBe(0)
  })

  it('does not carry time from one account to the next, and counts people per part', () => {
    const out = summarizeUsage([view(1, t(0), 'planner'), view(2, t(1), 'planner'), act(2, t(2), 'x')])
    const planner = out.areas[0]
    expect(planner.people).toBe(2)
    expect(planner.views).toBe(2)
    expect(planner.ms).toBe(60_000)
    expect(planner.avgMs).toBe(30_000)
    expect(out.people).toBe(2)
  })

  it('names the home page and keeps clicks and features apart from page views, ignoring sign-ins and interaction pings', () => {
    const out = summarizeUsage([
      view(1, t(0), ''),
      act(1, t(1), 'page_interacted'),
      act(1, t(2), 'login'),
      act(1, t(3), 'planner_goal_added'),
      act(2, t(0), 'planner_goal_added'),
      act(2, t(1), 'search_started'),
    ])
    expect(out.areas[0].key).toBe('home')
    expect(out.actions).toEqual([
      { name: 'planner_goal_added', count: 2, people: 2 },
      { name: 'search_started', count: 1, people: 1 },
    ])
  })

  it('counts a new visit after a quiet gap, for each account', () => {
    const out = summarizeUsage([view(1, t(0), 'planner'), act(1, t(10), 'x'), { account: 1, at: '2026-12-08T12:00:00Z', name: 'spa_page_view', area: 'items' }, view(2, t(0), 'planner')])
    expect(out.visits).toBe(3)
  })

  it('is empty when there is nothing', () => {
    expect(summarizeUsage([])).toEqual({ people: 0, visits: 0, areas: [], actions: [] })
  })
})
