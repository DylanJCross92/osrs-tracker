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

  describe('with the browser\'s own seconds (the heartbeat)', () => {
    const beat = (account, at, area, secs) => ({ account, at, name: 'page_interacted', area, secs })

    it('adds the counted seconds to the page they were spent on, however long the pauses between events were', () => {
      const out = summarizeUsage([view(1, t(0), 'planner'), beat(1, t(1), 'planner', 60), beat(1, t(2), 'planner', 60), beat(1, t(3), 'planner', 45), view(1, t(4), 'items'), beat(1, t(5), 'items', 20)])
      expect(out.areas.find((a) => a.key === 'planner').ms).toBe(165_000)
      expect(out.areas.find((a) => a.key === 'items').ms).toBe(20_000)
    })

    it('keeps the seconds against the page named on the heartbeat, even after the person has moved on', () => {
      const out = summarizeUsage([view(1, t(0), 'planner'), view(1, t(1), 'items'), beat(1, t(1, 1), 'planner', 40)])
      // The planner gets its minute from before the first heartbeat (the gap to the next page view) and the 40 counted seconds; items gets nothing.
      expect(out.areas.find((a) => a.key === 'planner').ms).toBe(60_000 + 40_000)
      expect(out.areas.find((a) => a.key === 'items').ms).toBe(0)
    })

    it('uses the gaps only before a person\'s first heartbeat, and never counts a stretch twice', () => {
      const out = summarizeUsage([view(1, t(0), 'planner'), view(1, t(2), 'items'), beat(1, t(3), 'items', 50), act(1, t(6), 'x'), beat(1, t(7), 'items', 10)])
      // Before the first heartbeat: 2 minutes on the planner (its heartbeat covers the minute before it, so the gap to it is not counted too). After it: only the 50 + 10 seconds.
      expect(out.areas.find((a) => a.key === 'planner').ms).toBe(120_000)
      expect(out.areas.find((a) => a.key === 'items').ms).toBe(60_000)
    })

    it('leaves another account that has no heartbeat on the gap method, and does not list heartbeats as actions', () => {
      const out = summarizeUsage([view(1, t(0), 'planner'), beat(1, t(1), 'planner', 30), view(2, t(0), 'planner'), act(2, t(2), 'planner_goal_added')])
      expect(out.areas.find((a) => a.key === 'planner').ms).toBe(30_000 + 120_000)
      expect(out.actions.map((a) => a.name)).toEqual(['planner_goal_added'])
    })

    it('names the home page when the heartbeat has no first part', () => {
      const out = summarizeUsage([view(1, t(0), ''), { account: 1, at: t(1), name: 'page_interacted', area: '', secs: 30 }])
      expect(out.areas.find((a) => a.key === 'home').ms).toBe(30_000)
    })
  })
})
