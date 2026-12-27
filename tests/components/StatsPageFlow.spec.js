import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import PageFlow from '@/components/admin/stats/PageFlow.vue'
import { statsApi } from '@/api/stats'

vi.mock('@/api/stats', () => ({ statsApi: { pageFlow: vi.fn() } }))

const PAGES = [
  { page: '/planner', views: 40, people: 30 },
  { page: '/plans', views: 12, people: 10 },
]
const answer = (chain, extra = {}) => ({
  days: null,
  capped: false,
  chain,
  pages: PAGES,
  visits: 0,
  people: 0,
  next: [],
  left: null,
  ...extra,
})
const row = (page, visits, pct, extra = {}) => ({ page, visits, people: visits, pct, medianLabel: '2 min', ...extra })
const make = (props = {}) => mount(PageFlow, { props: { days: 0, segment: 'all', ...props } })

describe('where people went after a page', () => {
  beforeEach(() => vi.resetAllMocks())

  it('lists the pages to pick from, and waits until one is chosen', async () => {
    statsApi.pageFlow.mockResolvedValue(answer([]))
    const w = make()
    await flushPromises()
    expect(w.findAll('select option').map((o) => o.text())).toEqual(['Choose a page…', '/planner (40 views)', '/plans (12 views)'])
    expect(w.find('.pgf-rows').exists()).toBe(false)
    expect(w.text()).toContain('/player/:username')
  })

  it('shows the pages that came next, with the people who left last', async () => {
    statsApi.pageFlow.mockResolvedValueOnce(answer([]))
    const w = make()
    await flushPromises()
    statsApi.pageFlow.mockResolvedValue(answer(['/planner'], { visits: 10, people: 8, next: [row('/plans', 6, 60), row('(other pages)', 1, 10, { rolled: 3 })], left: row('(left the site)', 3, 30, { medianLabel: '' }) }))
    await w.find('select').setValue('/planner')
    await flushPromises()
    expect(statsApi.pageFlow).toHaveBeenLastCalledWith(0, 'all', '/planner', [])
    const rows = w.findAll('.pgf-rows li')
    expect(rows.map((r) => r.find('.pgf-name').text())).toEqual(['/plans', 'Other pages (3)', 'Left the site'])
    expect(rows[0].text()).toContain('60%')
    expect(w.text()).toContain('10 visits')
    expect(w.text()).toContain('8 people')
    // only a real page can be followed further
    expect(rows[0].find('button').exists()).toBe(true)
    expect(rows[1].find('button').exists()).toBe(false)
    expect(rows[2].find('button').exists()).toBe(false)
  })

  it('follows a page a step further, and takes the step back', async () => {
    statsApi.pageFlow.mockResolvedValueOnce(answer([]))
    const w = make()
    await flushPromises()
    statsApi.pageFlow.mockResolvedValue(answer(['/planner'], { visits: 10, people: 8, next: [row('/plans', 6, 60)] }))
    await w.find('select').setValue('/planner')
    await flushPromises()
    statsApi.pageFlow.mockResolvedValue(answer(['/planner', '/plans'], { visits: 6, people: 5, next: [row('/plan/:slug', 4, 66.7)] }))
    await w.find('.pgf-rows button').trigger('click')
    await flushPromises()
    expect(statsApi.pageFlow).toHaveBeenLastCalledWith(0, 'all', '/planner', ['/plans'])
    expect(w.findAll('.pgf-step').map((s) => s.text())).toEqual(['/planner', '/plans'])
    statsApi.pageFlow.mockResolvedValue(answer(['/planner'], { visits: 10, people: 8, next: [row('/plans', 6, 60)] }))
    await w.find('.pgf-back').trigger('click')
    await flushPromises()
    expect(statsApi.pageFlow).toHaveBeenLastCalledWith(0, 'all', '/planner', [])
  })

  it('asks again for a different range, keeping the page', async () => {
    statsApi.pageFlow.mockResolvedValueOnce(answer([]))
    const w = make()
    await flushPromises()
    statsApi.pageFlow.mockResolvedValue(answer(['/planner'], { visits: 1, people: 1, next: [] }))
    await w.find('select').setValue('/planner')
    await flushPromises()
    await w.setProps({ days: 7 })
    await flushPromises()
    expect(statsApi.pageFlow).toHaveBeenLastCalledWith(7, 'all', '/planner', [])
  })

  it('says so when the page had no visits in the range', async () => {
    statsApi.pageFlow.mockResolvedValueOnce(answer([]))
    const w = make()
    await flushPromises()
    statsApi.pageFlow.mockResolvedValue(answer(['/plans'], { visits: 0 }))
    await w.find('select').setValue('/plans')
    await flushPromises()
    expect(w.text()).toContain('No visits to /plans in this range.')
  })
})
