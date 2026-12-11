import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import StatsPages from '@/components/admin/stats/StatsPages.vue'
import { statsApi } from '@/api/stats'

vi.mock('@/api/stats', () => ({ statsApi: { pages: vi.fn() } }))

const use = (extra) => ({ followed: 40, acted: 0.25, wentOn: 0.5, ms: 41000, cameBack: 0.1, actions: [{ name: 'discover_journey_open', n: 6 }], next: [{ path: '/player/…', share: 0.5 }], left: 0.5, ...extra })
const page = (path, views, u) => ({ path, views, people: 4, daily: [views - 2, 2], dailyPeople: [3, 2], use: u })
const answer = { labels: ['2026-12-10', '2026-12-11'], day: '', count: 3, views: 62, pages: [page('/discover', 40, use()), page('/planner', 20, use({ acted: 0.8 })), page('/about', 2, use({ followed: 2, acted: 1 }))] }

const open = async () => {
  const w = mount(StatsPages, { props: { days: 30 }, global: { stubs: { RouterLink: RouterLinkStub } } })
  await flushPromises()
  return w
}
const names = (w) => w.findAll('.stp-page').map((b) => b.text())

describe('the Pages tab of Statistics', () => {
  beforeEach(() => statsApi.pages.mockReset().mockResolvedValue(answer))

  it('shows how each page is used, and orders by it without trusting a handful of views', async () => {
    const w = await open()
    expect(statsApi.pages).toHaveBeenLastCalledWith(30, { day: '', q: '', group: true })
    expect(w.text()).toContain('25% used it · 41s · 10% came back')
    await w.get('.stp-sort').setValue('acted')
    expect(names(w)).toEqual(['/planner', '/discover', '/about'])
  })

  it('opens a page to what was used, where they went and each day', async () => {
    const w = await open()
    await w.get('.stp-page').trigger('click')
    const detail = w.get('.stp-detail').text()
    expect(detail).toContain('Discover journey open')
    expect(detail).toContain('/player/…')
    expect(detail).toContain('Left the site')
    expect(w.findAll('.stp-days li')).toHaveLength(2)
  })

  it('asks again for one day or every address, and lets go of the day for a new range', async () => {
    const w = await open()
    await w.get('.stp-day').setValue('2026-12-10')
    await flushPromises()
    expect(statsApi.pages).toHaveBeenLastCalledWith(30, { day: '2026-12-10', q: '', group: true })
    await w.findAll('.stp .st-range-btn')[1].trigger('click')
    await flushPromises()
    expect(statsApi.pages).toHaveBeenLastCalledWith(30, { day: '2026-12-10', q: '', group: false })
    await w.setProps({ days: 7 })
    await flushPromises()
    expect(statsApi.pages).toHaveBeenLastCalledWith(7, { day: '', q: '', group: false })
  })
})
