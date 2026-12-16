import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'

vi.mock('@/api/stats', () => ({ statsApi: { siteUsage: vi.fn() } }))
import { statsApi } from '@/api/stats'
import StatsTime from '@/components/admin/stats/StatsTime.vue'

const data = {
  people: 140,
  visits: 310,
  areas: [
    { key: 'planner', views: 400, people: 60, ms: 7_200_000, avgMs: 120_000 },
    { key: 'items', views: 90, people: 30, ms: 1_800_000, avgMs: 60_000 },
  ],
  actions: [{ name: 'player_search', count: 55, people: 40 }],
}

describe('StatsTime', () => {
  beforeEach(() => {
    statsApi.siteUsage.mockReset()
    statsApi.siteUsage.mockResolvedValue(data)
  })

  it('shows time, visited parts and features for everyone over the chosen range', async () => {
    const w = mount(StatsTime, { props: { days: 30 } })
    await flushPromises()
    expect(statsApi.siteUsage).toHaveBeenCalledWith(30, 'all')
    expect(w.text()).toContain('140 people did something in the last 30 days, about 2h 30m in all over 310 visits.')
    expect(w.text()).toContain('Where the time goes')
    expect(w.text()).toContain('Most visited')
    expect(w.text()).toContain('Most used features')
  })

  it('asks again for signed-in people, visitors, and a new range', async () => {
    const w = mount(StatsTime, { props: { days: 30 } })
    await flushPromises()
    const button = (label) => w.findAll('button').find((b) => b.text() === label)
    await button('Signed in').trigger('click')
    expect(statsApi.siteUsage).toHaveBeenLastCalledWith(30, 'accounts')
    await button('Not signed in').trigger('click')
    expect(statsApi.siteUsage).toHaveBeenLastCalledWith(30, 'visitors')
    await w.setProps({ days: 7 })
    expect(statsApi.siteUsage).toHaveBeenLastCalledWith(7, 'visitors')
  })

  it('says so when nobody was here, and when it could not load', async () => {
    statsApi.siteUsage.mockResolvedValue({ people: 0, visits: 0, areas: [], actions: [] })
    const w = mount(StatsTime, { props: { days: 1 } })
    await flushPromises()
    expect(w.text()).toContain('Nobody did anything in the last 24 hours.')
    statsApi.siteUsage.mockRejectedValue(new Error('down'))
    await w.setProps({ days: 7 })
    await flushPromises()
    expect(w.text()).toContain('Could not load time on the site.')
  })
})
