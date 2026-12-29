import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ traffic: vi.fn(), pages: vi.fn(), funnels: vi.fn(), pageFlow: vi.fn() }))
vi.mock('@/api/stats', () => ({ statsApi: api }))
vi.mock('@/components/admin/stats/StatChart.vue', () => ({ default: { template: '<div class="chart" />' } }))

import StatsV2Funnels from '@/components/admin/statsv2/StatsV2Funnels.vue'
import StatsV2TrafficPage from '@/components/admin/statsv2/StatsV2TrafficPage.vue'

const stubs = { RouterLink: { template: '<a><slot /></a>' } }

beforeEach(() => {
  api.traffic.mockResolvedValue({
    days: 30,
    total: 1000,
    previous: 800,
    direct: 600,
    referred: 400,
    sources: [{ source: 'direct', label: 'Direct or app', visits: 600, pct: 60 }, { source: 'google', label: 'Google', visits: 400, pct: 40 }],
    sites: [{ site: 'example.com', visits: 5 }],
    tags: [],
    daily: [{ day: '2026-12-28', total: 100, referred: 40 }, { day: '2026-12-29', total: 300, referred: 90 }],
  })
  api.pages.mockResolvedValue({
    days: 30,
    labels: ['2026-12-28', '2026-12-29'],
    count: 1,
    views: 40,
    pages: [{ path: '/planner', views: 40, people: 30, daily: [10, 30], dailyPeople: [8, 22], use: { followed: 20, acted: 0.3, ms: 60000, cameBack: 0.1, actions: [], next: [], left: 0.5 } }],
  })
  api.funnels.mockResolvedValue({
    cohort: 100,
    segments: [{ key: 'all', label: 'Everyone', people: 100 }],
    insights: [],
    funnels: [
      { key: 'registration', label: 'Registration', biggestDrop: 1, steps: [{ key: 'a', label: 'Visited', value: 100 }, { key: 'b', label: 'Signed up', value: 10, ofFirst: 10, ofPrevious: 10, lost: 90 }] },
    ],
  })
  api.pageFlow.mockResolvedValue({ pages: [], chain: [], next: [], visits: 0 })
})

describe('Traffic and pages', () => {
  it('shows the visits, where they came from, and the pages', async () => {
    const w = mount(StatsV2TrafficPage, { props: { days: 30 }, global: { stubs } })
    await flushPromises()
    const figs = w.findAll('.sv2-vsum-figs > div').map((d) => d.find('dd').text())
    expect(figs).toEqual(['1,000', '400', '600', '300'])
    expect(w.text()).toContain('▲ 25% on the 30 days before')
    expect(w.text()).toContain('Google')
    expect(w.text()).toContain('example.com')
    expect(w.text()).toContain('/planner')
    w.unmount()
  })

  it('opens a page to show what is under it', async () => {
    const w = mount(StatsV2TrafficPage, { props: { days: 30 }, global: { stubs } })
    await flushPromises()
    expect(w.find('.sv2-pgt-detail').exists()).toBe(false)
    await w.find('.sv2-pgt-page').trigger('click')
    expect(w.find('.sv2-pgt-detail').text()).toContain('Where they went next')
    w.unmount()
  })
})

describe('Funnels', () => {
  it('sums up the funnel and shows every step', async () => {
    const w = mount(StatsV2Funnels, { props: { days: 30 }, global: { stubs } })
    await flushPromises()
    expect(api.funnels).toHaveBeenCalledWith(30, 'all')
    expect(w.findAll('.sv2-fn-step').map((x) => x.find('b').text())).toEqual(['100', '10'])
    expect(w.find('.sv2-fn-worst').text()).toContain('Biggest drop: between “Visited” and “Signed up”, 90 people (90%) did not go on.')
    expect(w.find('.sv2-fn-drop.is-worst').text()).toContain('10% carried on')
    expect(w.find('.sv2-fn-drop.is-worst').text()).toContain('90 lost')
    w.unmount()
  })
})
