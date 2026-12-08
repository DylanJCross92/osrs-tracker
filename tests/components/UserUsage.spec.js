// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'

const api = vi.hoisted(() => ({ accountUsage: vi.fn() }))
vi.mock('@/api/stats', () => ({ statsApi: api }))

import UserUsage from '@/components/admin/users/UserUsage.vue'

const usage = {
  days: 30, account: 7, people: 1, visits: 3,
  areas: [{ key: 'planner', views: 5, people: 1, ms: 5_400_000, avgMs: 5_400_000 }, { key: 'items', views: 9, people: 1, ms: 600_000, avgMs: 600_000 }],
  actions: [{ name: 'planner_goal_added', count: 4, people: 1 }],
}

describe('one account\'s use of the site', () => {
  beforeEach(() => vi.clearAllMocks())

  it('asks for that account and says the time, the visits and where most of it went', async () => {
    api.accountUsage.mockResolvedValue(usage)
    const w = mount(UserUsage, { props: { account: 7, days: 30 } })
    await flushPromises()
    expect(api.accountUsage).toHaveBeenCalledWith(30, 7)
    expect(w.find('.uu-facts').text()).toContain('1h 40m on the site over 3 visits')
    expect(w.find('.uu-facts').text()).toContain('most of it in Account Planner')
    // One person, so the lists do not repeat "1 person" on every line.
    expect(w.text()).not.toContain('1 person')
    expect(w.text()).toContain('Planner goal added')
  })

  it('opens the account\'s steps from the link, and reloads for a new range', async () => {
    api.accountUsage.mockResolvedValue(usage)
    const w = mount(UserUsage, { props: { account: 7, days: 30 } })
    await flushPromises()
    await w.find('.uu-steps').trigger('click')
    expect(w.emitted('go')).toHaveLength(1)
    await w.setProps({ days: 90 })
    expect(api.accountUsage).toHaveBeenLastCalledWith(90, 7)
  })

  it('says so when nothing was recorded', async () => {
    api.accountUsage.mockResolvedValue({ days: 30, account: 7, people: 0, visits: 0, areas: [], actions: [] })
    const w = mount(UserUsage, { props: { account: 7, days: 30 } })
    await flushPromises()
    expect(w.text()).toContain('Nothing recorded for this account in the last 30 days.')
  })
})
