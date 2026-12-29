import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import StatsV2Visitors from '@/components/admin/statsv2/StatsV2Visitors.vue'
import { FILTERS, ORIGINS, filterCounts, originCounts, originKey, sortVisitors, visitorRow } from '@/components/admin/statsv2/visitorRows'

const api = vi.hoisted(() => ({ homeVisitors: vi.fn(), journey: vi.fn(), audience: vi.fn(), deleteVisitor: vi.fn() }))
const route = vi.hoisted(() => ({ query: {} }))
vi.mock('@/api/stats', () => ({ statsApi: api }))
vi.mock('vue-router', () => ({ useRoute: () => route, useRouter: () => ({ replace: vi.fn() }) }))

const visitor = (over = {}) => ({
  key: 'v:1', kind: 'visitor', label: 'Visitor 1', sub: '', last: new Date(Date.now() - 5 * 60_000).toISOString(), events: 30, pages: 20, daysEver: 1, returning: false,
  source: 'Reddit', referrer: '', tag: '', link: null, areas: [{ area: 'planner', n: 12 }], did: [], time: [{ area: 'planner', secs: 190 }], activeSecs: 300, latest: { label: 'Planner started', about: [] }, lastArea: 'planner', ...over,
})
const list = [
  visitor(),
  visitor({ key: 'a:2', kind: 'account', label: 'Dyl', returning: true, daysEver: 4, events: 120, last: new Date(Date.now() - 3_600_000).toISOString(), source: '', time: [], areas: [{ area: 'home', n: 3 }], latest: null, lastArea: 'home' }),
  visitor({ key: 'v:3', label: 'Visitor 3', events: 2, last: new Date(Date.now() - 86_400_000).toISOString() }),
]
beforeEach(() => {
  api.audience.mockResolvedValue({
    since: '2026-01-01',
    daily: [{ day: '2026-12-01', people: 1, returning: 0 }],
    totals: { people: 3548, previous: 2861, signedIn: 35, perDay: 183, today: 141, fresh: 2394, cameBack: { n: 1681, of: 3487 } },
  })
  api.homeVisitors.mockResolvedValue({ total: 3, visitors: list })
  api.journey.mockResolvedValue({ key: 'v:1', sessions: [] })
})
// Chooses an option in one of the page's dropdowns (0 is where they came from, 1 is which visitors).
const pick = async (w, which, label) => {
  await w.findAll('.ssel-btn')[which].trigger('click')
  await w.findAll('.ssel-opt').find((o) => o.find('.ssel-opt-label').text() === label).trigger('click')
}
const open = async (days = 7) => {
  const w = mount(StatsV2Visitors, { props: { days }, global: { stubs: { RouterLink: RouterLinkStub, Teleport: true, VisitorTimeline: true } } })
  await flushPromises()
  return w
}

describe('the new Visitors list', () => {
  it('reads one visitor as where from, where they stayed, what they did last and how busy', () => {
    expect(visitorRow(list[0])).toMatchObject({ where: 'Account Planner · 3m', latest: 'Planner started', level: 'Active', meter: 3, steps: '30 steps', tag: 'New' })
    expect(visitorRow(list[1])).toMatchObject({ from: 'Not recorded', where: 'Home and dashboard', latest: 'Looked at Home and dashboard', level: 'Very active', tag: 'Returning · 4 days' })
  })

  it('sorts each visitor into the kind of place they came from, a shared link first', () => {
    expect(originKey(visitor({ source: 'Google' }))).toBe('search')
    expect(originKey(visitor({ source: 'Bing' }))).toBe('search')
    expect(originKey(visitor({ source: 'Reddit' }))).toBe('social')
    expect(originKey(visitor({ source: 'ChatGPT' }))).toBe('ai')
    expect(originKey(visitor({ source: 'Direct or app' }))).toBe('direct')
    expect(originKey(visitor({ source: 'OSRS Wiki' }))).toBe('sites')
    expect(originKey(visitor({ source: 'Something new' }))).toBe('sites')
    expect(originKey(visitor({ source: '' }))).toBe('unknown')
    expect(originKey(visitor({ source: 'Google', link: { kind: 'Record', item: 'Zezima' } }))).toBe('shared')
    expect(originCounts([visitor(), visitor({ source: 'Google' }), visitor({ source: 'Direct or app' })])).toMatchObject({ social: 1, search: 1, direct: 1, shared: 0 })
    expect(ORIGINS.map((o) => o.key)).toEqual(['search', 'direct', 'shared', 'social', 'ai', 'sites', 'unknown'])
    expect(visitorRow(visitor({ source: 'Google', referrer: 'google.com' }))).toMatchObject({ origin: 'Search', detail: 'google.com' })
    expect(visitorRow(visitor({ source: 'Direct or app' }))).toMatchObject({ origin: 'Direct', detail: '' })
    expect(visitorRow(visitor({ source: 'Reddit', link: { kind: 'Record', item: 'Zezima' } })).detail).toBe('Reddit, through a record link (Zezima)')
  })

  it('counts and sorts', () => {
    expect(filterCounts(list)).toEqual({ all: 3, returning: 1, new: 2, account: 1 })
    expect(FILTERS.map((f) => f.key)).toEqual(['all', 'returning', 'new', 'account'])
    expect(sortVisitors(list, 'recent').map((v) => v.key)).toEqual(['v:1', 'a:2', 'v:3'])
    expect(sortVisitors(list, 'active').map((v) => v.key)).toEqual(['a:2', 'v:1', 'v:3'])
  })

  it('lists everyone, asks for today when the range is 24h, and narrows with the chips', async () => {
    const w = await open(1)
    expect(api.homeVisitors).toHaveBeenCalledWith(1)
    expect(w.findAll('button.sv2-vis-row')).toHaveLength(3)
    await pick(w, 1, 'Signed in')
    expect(w.findAll('button.sv2-vis-row').map((r) => r.find('b').text())).toEqual(['Dyl'])
    w.unmount()
  })

  it('narrows the list to one kind of source, with the counts beside it', async () => {
    api.homeVisitors.mockResolvedValue({ total: 3, visitors: [visitor({ source: 'Google', referrer: 'google.com' }), visitor({ key: 'v:2', source: 'Direct or app' }), visitor({ key: 'v:3', source: 'Google', referrer: 'google.com' })] })
    const w = await open()
    await w.findAll('.ssel-btn')[0].trigger('click')
    expect(w.findAll('.ssel-opt').map((o) => `${o.find('.ssel-opt-label').text()} ${o.find('.ssel-hint').text()}`)).toEqual(['All sources 3', 'Search 2', 'Direct 1'])
    await w.findAll('.ssel-opt')[1].trigger('click')
    expect(w.findAll('button.sv2-vis-row')).toHaveLength(2)
    expect(w.find('button.sv2-vis-row .sv2-fact dd').text()).toContain('Search')
    await pick(w, 0, 'All sources')
    expect(w.findAll('button.sv2-vis-row')).toHaveLength(3)
    w.unmount()
  })

  it('opens a visitor in a panel with their steps, and closes it again', async () => {
    const w = await open()
    expect(api.homeVisitors).toHaveBeenCalledWith(7)
    await w.find('button.sv2-vis-row').trigger('click')
    await flushPromises()
    expect(api.journey).toHaveBeenCalledWith('v:1', 30)
    expect(w.find('.sv2-drawer').text()).toContain('Where they looked')
    await w.find('.sv2-drawer-close').trigger('click')
    expect(w.find('.sv2-drawer').exists()).toBe(false)
    w.unmount()
  })

  it('opens with four figures on how many came and how many came back', async () => {
    const w = await open(30)
    expect(api.audience).toHaveBeenCalledWith(30)
    expect(w.findAll('.sv2-vsum-figs > div').map((d) => d.find('dd').text())).toEqual(['3,548', '183', '2,394', '1,681'])
    expect(w.find('.sv2-vsum-figs').text()).toContain('▲ 24% · 35 signed in')
    expect(w.find('.sv2-vsum-figs').text()).toContain('67% of everyone')
    w.unmount()
  })

  it('shows loading shapes before the list arrives', () => {
    api.homeVisitors.mockReturnValue(new Promise(() => {}))
    const w = mount(StatsV2Visitors, { props: { days: 7 }, global: { stubs: { RouterLink: RouterLinkStub, Teleport: true } } })
    expect(w.find('.sv2-vis.is-sk').exists()).toBe(true)
    w.unmount()
  })

  it('opens the visitor a link asks for, even one older than the list, and can delete a browser visitor', async () => {
    route.query = { v: 'v:old' }
    api.journey.mockResolvedValue({ key: 'v:old', kind: 'visitor', label: 'Visitor old', sub: '', last: new Date().toISOString(), count: 9, sessions: [] })
    api.deleteVisitor.mockResolvedValue({ events: 9 })
    const w = mount(StatsV2Visitors, { props: { days: 7 }, global: { stubs: { RouterLink: RouterLinkStub, Teleport: true } } })
    await flushPromises()
    expect(api.journey).toHaveBeenCalledWith('v:old', 30)
    expect(w.find('.sv2-drawer').text()).toContain('Visitor old')
    await w.find('.sv2-drawer-delete').trigger('click')
    await w.find('.po-delete').trigger('click')
    await flushPromises()
    expect(api.deleteVisitor).toHaveBeenCalledWith('v:old')
    expect(w.find('.sv2-drawer').exists()).toBe(false)
    route.query = {}
    w.unmount()
  })
})
