import { describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'

vi.mock('@/api/stats', () => ({
  statsApi: {
    active: vi.fn(async () => ({ online: 7, windows: [{ key: 'hour', people: 19 }], hourly: [], areas: [] })),
    home: vi.fn(async () => ({
      generatedAt: '2026-12-14T15:00:00Z',
      since: '2026-10-01',
      today: { people: 42, returning: 12, fresh: 30, signedIn: 3, leftAtOnce: 0 },
      yesterday: { people: 51, returning: 14 },
      yesterdayByNow: { people: 30, returning: 15, fresh: 15, signedIn: 3 },
      week: { people: 318, returning: 64, fresh: 254, signedIn: 20, leftAtOnce: 9 },
      weekBeforeByNow: { people: 636, returning: 90, fresh: 546, signedIn: 20 },
      daily: [{ day: '2026-12-14', people: 42, returning: 12 }],
      newAccounts: { today: 1, week: 5, yesterdayByNow: 0, weekBeforeByNow: 5 },
      untrackedViews: 4,
      retention: { of: 100, back: 14, pct: 14 },
      features: [
        { key: 'planner', label: 'Account Planner', today: 9, week: 60, all: 200, of: 40, back: 16, pct: 40, enough: true },
        { key: 'prices', label: 'GE prices', today: 20, week: 90, all: 400, of: 80, back: 8, pct: 10, enough: true },
      ],
    })),
    homeVisitors: vi.fn(async () => ({
      days: 1,
      total: 2,
      scanners: 0,
      visitors: [
        { key: 'a:1', kind: 'account', label: 'Zezima', sub: '', last: '2026-12-14T14:59:00Z', returning: true, daysEver: 4, source: 'Reddit', events: 40, activeSecs: 1500, time: [{ area: 'planner', secs: 900 }, { area: 'player', secs: 300 }], latest: { key: 'search', label: 'Looked up a player', about: ['Lynx'] }, areas: [{ area: 'planner', n: 3 }], did: [{ key: 'search', label: 'Looked up a player', n: 2, about: ['Lynx'] }] },
        { key: `v:${'ab'.repeat(16)}`, kind: 'visitor', label: 'Visitor ababab', sub: '', last: '2026-12-14T14:00:00Z', returning: false, daysEver: 1, source: '', areas: [], did: [] },
      ],
    })),
    journey: vi.fn(async (key) => ({ key, sessions: [{ start: '2026-12-14T14:00:00Z', end: '2026-12-14T14:01:00Z', events: [{ at: '2026-12-14T14:00:00Z', name: 'spa_page_view', props: { page_path: '/planner' } }] }] })),
    traffic: vi.fn(async () => ({ total: 10, previous: 8, sources: [{ source: 'reddit', label: 'Reddit', visits: 10, pct: 100 }], sites: [], tags: [] })),
    topPages: vi.fn(async () => ({ pages: [{ path: '/planner', views: 30, people: 1 }] })),
    sharers: vi.fn(async () => ({ sharers: [{ key: 'a:1', label: 'Zezima', shares: 3, things: [{ kind: 'Goal', item: 'Zezima', n: 3 }] }] })),
    shares: vi.fn(async () => ({ items: [{ kind: 'goal', label: 'Goal', item: 'Zezima', shares: 3, visits: 7, sources: [] }], players: [{ player: 'Zezima', shares: 3, visits: 7, kinds: [{ label: 'Goal' }] }] })),
  },
}))

import StatsHome from '@/components/admin/stats/home/StatsHome.vue'
import { statsApi } from '@/api/stats'

const make = async () => {
  const w = mount(StatsHome, { global: { stubs: { teleport: true, StatChart: true, RouterLink: { template: '<a><slot /></a>' } } } })
  await flushPromises()
  return w
}

describe('the front of the statistics page', () => {
  it('shows everything on one page, in the order it is looked for', async () => {
    const w = await make()
    expect(w.findAll('.sx-part').map((s) => s.attributes('id')).filter(Boolean)).toEqual(['sx-people', 'sx-visitors', 'sx-traffic', 'sx-features', 'sx-sharing'])
    // The footnote's sentences stay apart.
    expect(w.find('#sx-people > .sx-note').text()).toContain('one day. 9 visits this week')
    expect(w.find('#sx-people > .sx-note').text()).toContain('counted. 4 page views')
    expect(w.find('.sx-live').text()).toContain('7 people')
    expect(w.find('.sx-live').text()).toContain('19 in the last hour')
    const today = w.findAll('.sx-period')[0].text()
    expect(today).toContain('42 people')
    expect(today).toContain('Returning12')
    // Set against yesterday up to the same time, not the whole of it.
    expect(today).toContain('Up 40%')
    expect(today).toContain('Yesterday by')
    expect(today).toContain('Down 3')
    expect(today).toContain('Yesterday ended at 51.')
    const week = w.findAll('.sx-period')[1].text()
    expect(week).toContain('Down 50%')
    expect(week).toContain('same')
    expect(w.findAll('.sx-period')[1].text()).toContain('318 people')
    expect(w.find('#sx-traffic').text()).toContain('Reddit')
    expect(w.find('#sx-traffic').text()).toContain('Account Planner')
    expect(w.find('.sx-take').text()).toContain('Account Planner brings people back the most: 40%')
    expect(w.find('#sx-sharing').text()).toContain('Goal: Zezima')
    // Moving between reports is the page's one bar, not links of its own.
    expect(w.find('nav').exists()).toBe(false)
  })

  it('says what each visitor did without opening them, and opens their steps on a click', async () => {
    const w = await make()
    const rows = w.findAll('.sx-row')
    expect(rows[0].text()).toContain('Returning · 4 days')
    // Four facts to read at a glance: where from, most time on, the latest thing done, and how active.
    const facts = rows[0].findAll('.sx-fact').map((f) => f.text())
    expect(facts).toHaveLength(4)
    expect(facts[0]).toBe('Came fromReddit')
    expect(facts[1]).toContain('Account Planner · 15m')
    expect(facts[1]).toContain('then Player profiles · 5m')
    expect(facts[2]).toBe('LatestLooked up a player: Lynx')
    expect(facts[3]).toContain('Active')
    expect(facts[3]).toContain('40 steps · 25m on the site')
    // One with nothing recorded still reads cleanly.
    expect(rows[1].findAll('.sx-fact').map((f) => f.text())).toEqual(['Came fromNot recorded', 'Most time onNo page views', 'LatestNothing yet', 'Just looking0 steps'])
    expect(statsApi.journey).not.toHaveBeenCalled()
    await rows[0].trigger('click')
    await flushPromises()
    expect(statsApi.journey).toHaveBeenCalledWith('a:1', 30)
    expect(w.find('[role="dialog"] .vz-steps').text()).toContain('Viewed Account Planner')
    expect(w.find('[role="dialog"] h2').text()).toBe('Zezima')
    // The panel opens with the same facts, then what they did and where, then the steps.
    const panel = w.find('[role="dialog"]')
    expect(panel.findAll('.sx-fact')).toHaveLength(4)
    expect(panel.text()).toContain('Did Looked up a player ×2: Lynx')
    expect(panel.text()).toContain('Looked at Account Planner ×3')
  })

  it('leaves a visitor by the close button, the Escape key or a click beside the panel', async () => {
    const w = await make()
    const open = async () => {
      await w.findAll('.sx-row')[0].trigger('click')
      await flushPromises()
      expect(w.find('[role="dialog"]').exists()).toBe(true)
    }
    await open()
    await w.find('.sx-drawer-close').trigger('click')
    expect(w.find('[role="dialog"]').exists()).toBe(false)
    await open()
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(w.find('[role="dialog"]').exists()).toBe(false)
    await open()
    await w.find('.sx-drawer-overlay').trigger('click')
    expect(w.find('[role="dialog"]').exists()).toBe(false)
  })

  it('narrows the visitors to the returning or the new', async () => {
    const w = await make()
    await w.findAll('.sx-chips button').find((b) => b.text() === 'New').trigger('click')
    expect(w.findAll('.sx-row')).toHaveLength(1)
    expect(w.find('.sx-row').text()).toContain('Visitor ababab')
  })
})
