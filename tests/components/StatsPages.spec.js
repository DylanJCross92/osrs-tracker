import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import StatsPages from '@/components/admin/stats/StatsPages.vue'
import { statsApi } from '@/api/stats'

vi.mock('@/api/stats', () => ({ statsApi: { pages: vi.fn() } }))

const answer = { labels: ['2026-12-10', '2026-12-11'], day: '', count: 1, views: 7, pages: [{ path: '/discover', views: 7, people: 4, daily: [5, 2], dailyPeople: [3, 2] }] }

describe('the Pages tab of Statistics', () => {
  beforeEach(() => statsApi.pages.mockReset().mockResolvedValue(answer))

  it('lists each page, opens it day by day, and asks again for one day', async () => {
    const w = mount(StatsPages, { props: { days: 30 }, global: { stubs: { RouterLink: RouterLinkStub } } })
    await flushPromises()
    expect(w.text()).toContain('7 views across 1 page')
    await w.get('.stp-page').trigger('click')
    const lines = w.findAll('.stp-detail li').map((li) => li.text())
    expect(lines).toHaveLength(2)
    expect(lines[0]).toContain('2 views')
    expect(lines[1]).toContain('3 visitors')
    await w.get('select').setValue('2026-12-10')
    await flushPromises()
    expect(statsApi.pages).toHaveBeenLastCalledWith(30, { day: '2026-12-10', q: '' })
    // A new range lets go of the day picked.
    await w.setProps({ days: 7 })
    await flushPromises()
    expect(statsApi.pages).toHaveBeenLastCalledWith(7, { day: '', q: '' })
  })
})
