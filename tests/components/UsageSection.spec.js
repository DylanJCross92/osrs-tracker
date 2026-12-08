// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'

const api = vi.hoisted(() => ({ accountUsage: vi.fn() }))
vi.mock('@/api/stats', () => ({ statsApi: api }))

import UsageSection from '@/components/admin/users/UsageSection.vue'

const usage = {
  days: 30,
  people: 3,
  areas: [
    { key: 'planner', views: 10, people: 3, ms: 600_000, avgMs: 200_000 },
    { key: 'items', views: 30, people: 2, ms: 120_000, avgMs: 60_000 },
  ],
  actions: [{ name: 'planner_goal_added', count: 7, people: 2 }],
}

describe('the usage section', () => {
  beforeEach(() => vi.clearAllMocks())

  it('stays closed and loads nothing until it is opened', async () => {
    api.accountUsage.mockResolvedValue(usage)
    const w = mount(UsageSection, { props: { days: 30 } })
    await flushPromises()
    expect(api.accountUsage).not.toHaveBeenCalled()
    expect(w.find('.uu-body').exists()).toBe(false)
    await w.find('.uu-toggle').trigger('click')
    await flushPromises()
    expect(api.accountUsage).toHaveBeenCalledWith(30)
    expect(w.find('.uu-toggle').attributes('aria-expanded')).toBe('true')
  })

  it('shows the time, the most visited parts and the most used features', async () => {
    api.accountUsage.mockResolvedValue(usage)
    const w = mount(UsageSection, { props: { days: 30 } })
    await w.find('.uu-toggle').trigger('click')
    await flushPromises()
    const lists = w.findAll('.uu-cols section')
    expect(lists[0].text()).toContain('Account Planner')
    expect(lists[0].text()).toContain('10m')
    expect(lists[0].text()).toContain('83% of the time')
    // Most visited puts the part with the most views first, which is not the one with the most time.
    expect(lists[1].findAll('.sbars-name')[0].text()).toBe('GE prices')
    expect(lists[2].text()).toContain('Planner goal added')
    expect(w.text()).toContain('3 accounts did something in the last 30 days')
  })

  it('loads again for a new range while open, and says when nobody did anything', async () => {
    api.accountUsage.mockResolvedValue({ days: 7, people: 0, areas: [], actions: [] })
    const w = mount(UsageSection, { props: { days: 30 } })
    await w.find('.uu-toggle').trigger('click')
    await flushPromises()
    await w.setProps({ days: 7 })
    await flushPromises()
    expect(api.accountUsage).toHaveBeenLastCalledWith(7)
    expect(w.text()).toContain('No signed-up account did anything in the last 7 days.')
  })
})
