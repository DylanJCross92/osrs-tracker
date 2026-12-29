import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import StatsV2Nav from '@/components/admin/statsv2/StatsV2Nav.vue'
import StatsV2Overview from '@/components/admin/statsv2/StatsV2Overview.vue'
import { SECTIONS } from '@/components/admin/statsv2/sections'

const api = vi.hoisted(() => ({
  active: vi.fn(),
  shares: vi.fn(),
  overview: vi.fn(),
  dailyActive: vi.fn(),
  events: vi.fn(),
  features: vi.fn(),
  home: vi.fn(),
  audience: vi.fn(),
  traffic: vi.fn(),
  topPages: vi.fn(),
}))
vi.mock('@/api/stats', () => ({ statsApi: api }))
vi.mock('vue-router', () => ({ useRoute: () => ({ query: { range: '30' } }) }))

const days = ['2026-12-27', '2026-12-28', '2026-12-29']
const period = (people, returning = 0) => ({ people, returning, fresh: people - returning, signedIn: Math.floor(people / 4), leftAtOnce: 0 })
const homeFigures = () => ({
  generatedAt: '2026-12-29T19:57:00Z',
  since: '2026-01-01',
  today: period(82, 42),
  yesterday: period(153, 70),
  yesterdayByNow: period(97, 46),
  week: period(603, 154),
  weekBeforeByNow: period(959, 139),
  newAccounts: { today: 3, yesterdayByNow: 9, week: 50, weekBeforeByNow: 27 },
  daily: days.map((day, i) => ({ day, people: 80 + i, returning: 30 + i })),
  features: [
    { key: 'planner', label: 'Planner', today: 4, week: 30, all: 90, pct: 40, of: 30, enough: true },
    { key: 'clans', label: 'Clans', today: 1, week: 8, all: 20, pct: 10, of: 5, enough: false },
  ],
  retention: { pct: 25 },
  untrackedViews: 0,
})
beforeEach(() => {
  api.audience.mockResolvedValue({ totals: { people: 3548, cameBack: { n: 1681, of: 3487 } } })
  api.home.mockResolvedValue(homeFigures())
  api.traffic.mockResolvedValue({ total: 100, previous: 80, sources: [{ source: 'direct', label: 'Direct', visits: 60, pct: 60 }, { source: 'google', label: 'Google', visits: 40, pct: 40 }], sites: [], tags: [] })
  api.topPages.mockResolvedValue({ pages: [{ path: '/discover', views: 50, people: 20 }] })
  api.active.mockResolvedValue({ online: 2, windows: [{ key: 'hour', label: 'Last hour', people: 5, signedIn: 1 }, { key: 'day', label: 'Last 24 hours', people: 30, signedIn: 9 }, { key: 'week', label: 'Last 7 days', people: 90, signedIn: 20 }] })
  api.shares.mockResolvedValue({ daily: days.map((day, i) => ({ day, site: 10 + i, shares: i })), totals: { shares: 3, link: 1, image: 1, social: 1, visits: 4, siteVisits: 33 }, items: [], sources: [] })
  api.overview.mockResolvedValue({ growth: [{ key: 'accounts', label: 'Accounts', total: 50, added: 3, daily: [0, 1, 2] }, { key: 'players', label: 'Players', total: 900, added: 9, daily: [3, 3, 3] }], pendingClaims: 2, unverified: 0, activeWeek: 7, feed: [{ at: new Date().toISOString(), kind: 'claim', text: 'Zezima', detail: 'verified' }] })
  api.dailyActive.mockResolvedValue({ total: 4, days: days.map((day, i) => ({ day, active: i + 1 })) })
  api.events.mockResolvedValue({ events: [{ name: 'share_clicked', total: 12, daily: [4, 4, 4] }] })
  api.features.mockResolvedValue({ labels: days, features: [{ key: '', total: 40, daily: [10, 15, 15] }, { key: 'planner', total: 20, daily: [5, 5, 10] }, { key: 'clans', total: 0, daily: [0, 0, 0] }] })
})

const open = async () => {
  const w = mount(StatsV2Overview, { props: { days: 30 }, global: { stubs: { RouterLink: RouterLinkStub, StatChart: true } } })
  await flushPromises()
  return w
}

describe('the new statistics page', () => {
  it('lists each section once', () => {
    const items = SECTIONS.flatMap((g) => g.items)
    expect(new Set(items.map((i) => i.key)).size).toBe(items.length)
  })

  it('keeps the time range when going back to the overview', () => {
    const w = mount(StatsV2Nav, { props: { section: 'overview' }, global: { stubs: { RouterLink: RouterLinkStub } } })
    const links = w.findAllComponents(RouterLinkStub)
    expect(links[0].props('to')).toEqual({ query: { range: '30' } })
    expect(links[1].props('to')).toEqual({ query: { range: '30', s: 'live' } })
    expect(links[2].props('to')).toEqual({ query: { range: '30', s: 'visitors' } })
    expect(links[3].props('to')).toEqual({ query: { range: '30', s: 'traffic' } })
    expect(links[5].props('to')).toEqual({ query: { range: '30', s: 'usage' } })
    expect(w.find('.sv2-nav-link.on').text()).toBe('Overview')
  })

  it('shows who is online, the six figures, the busiest parts and what needs attention', async () => {
    const w = await open()
    expect(w.find('.sv2-headline').text()).toBe('3,548 people visited, 48% of them on more than one day.')
    const cols = w.findAll('.sv2-ppl-col')
    expect(cols).toHaveLength(3)
    expect(cols[0].text()).toContain('Online now')
    expect(cols[0].find('.sv2-ppl-big b').text()).toBe('2')
    expect(cols[0].text()).toContain('5 in the last hour')
    expect(cols[1].find('.sv2-ppl-big b').text()).toBe('82')
    expect(cols[1].find('.sv2-pill').text()).toContain('15%')
    expect(cols[2].find('.sv2-ppl-big b').text()).toBe('603')
    expect(cols[1].text()).toContain('42 returning · 40 new')
    expect(w.findAll('.sv2-compare li')).toHaveLength(4)
    expect(w.find('.sv2-rank-name').text()).toContain('Direct')
    expect(w.findAll('.sv2-kpis li')).toHaveLength(6)
    expect(w.find('.sv2-kpis li').text()).toContain('33')
    expect(w.findAll('.sv2-table')[0].findAll('tbody tr').map((r) => r.find('th').text())).toEqual(['Home', 'Planner'])
    expect(w.findAll('.sv2-table')[1].findAll('tbody tr').map((r) => r.find('th').text())).toEqual(['Planner', 'Clans'])
    expect(w.text()).not.toContain('claims waiting')
    expect(w.text()).toContain('Planner brings people back the most')
    expect(w.find('.sv2-feed').text()).toContain('Profile claimed')
    // The other tab lists what people did, page views left out.
    await w.findAll('.sv2-tabs button')[1].trigger('click')
    expect(w.findAll('.sv2-table')[0].findAll('tbody tr').map((r) => r.find('th').text())).toEqual(['Share clicked'])
    w.unmount()
  })

  it('shows loading shapes, not gaps, until the data arrives', () => {
    const w = mount(StatsV2Overview, { props: { days: 7 }, global: { stubs: { RouterLink: RouterLinkStub, StatChart: true } } })
    expect(w.find('.sv2-ppl.is-sk').exists()).toBe(true)
    expect(w.find('.sv2-table.is-sk').exists()).toBe(true)
    expect(w.findAll('.sv2-kpis li.is-sk')).toHaveLength(6)
    expect(w.find('.sv2-chart-sk').exists()).toBe(true)
    w.unmount()
  })
})
