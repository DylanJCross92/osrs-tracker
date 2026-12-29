// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createRouter, createMemoryHistory } from 'vue-router'
import StatsImports from '@/components/admin/stats/StatsImports.vue'
import { statsApi } from '@/api/stats'

vi.mock('@/api/stats', () => ({ statsApi: { imports: vi.fn() } }))

const iso = (minutesAgo) => new Date(Date.now() - minutesAgo * 60_000).toISOString()
const data = {
  at: iso(0),
  allowance: { keyed: false, minute: 4, hour: 120, day: 900, limits: { minute: 18, hour: 440, day: 2800 } },
  history: {
    running: { playerId: 1, username: 'zezima', displayName: 'Zezima', lane: 'person', clan: null, queuedAt: iso(9), startedAt: iso(3), snapshots: 1200 },
    waiting: [
      { playerId: 2, username: 'newbie', displayName: 'Newbie', lane: 'person', clan: null, queuedAt: iso(2), startedAt: null, snapshots: 0 },
      { playerId: 3, username: 'clanmate', displayName: 'Clanmate', lane: 'clan', clan: { name: 'Big Clan', slug: 'big-clan' }, queuedAt: iso(30), startedAt: null, snapshots: 0 },
    ],
    waitingTotal: 52, waitingForPeople: 1, waitingForClans: 51, waitingByClan: [{ name: 'Big Clan', slug: 'big-clan', n: 50 }], unfinished: 53, failed: 2,
  },
  clanImports: [
    { id: 9, status: 'running', total: 500, added: 100, remaining: 390, skipped: 10, startedAt: iso(20), finishedAt: null, groupId: 5, name: 'Big Clan', slug: 'big-clan', historyFilling: 98 },
    { id: 8, status: 'done', total: 40, added: 38, remaining: 0, skipped: 2, startedAt: iso(600), finishedAt: iso(590), groupId: 4, name: 'Small Clan', slug: 'small-clan', historyFilling: 0 },
  ],
}

const router = () => createRouter({ history: createMemoryHistory(), routes: [{ path: '/', component: { template: '<i />' } }, { path: '/clans/:slug', name: 'clan', component: { template: '<i />' } }, { path: '/player/:username', name: 'playerDetail', component: { template: '<i />' } }] })
let wrapper
afterEach(() => wrapper?.unmount())

describe('the Imports report', () => {
  it('shows a skeleton first, then the running import, the queue and the allowance', async () => {
    statsApi.imports.mockResolvedValue(data)
    wrapper = mount(StatsImports, { global: { plugins: [router()] } })
    expect(wrapper.find('.dash-sk').exists()).toBe(true)
    await flushPromises()
    expect(wrapper.find('.dash-sk').exists()).toBe(false)
    expect(wrapper.findAll('.st-tile-num').map((t) => t.text())).toEqual(['1', 'Zezima', '52', '120 of 440'])
    expect(wrapper.text()).toContain('390 people still to add')
    const clans = wrapper.find('[aria-labelledby="st-im-clans"]').findAll('tbody tr')
    expect(clans).toHaveLength(2)
    expect(clans[0].text()).toContain('Big Clan')
    expect(clans[0].text()).toContain('100 of 500')
    expect(clans[1].text()).toContain('Done')
    const queue = wrapper.find('[aria-labelledby="st-im-history"]').findAll('tbody tr')
    expect(queue.map((r) => r.find('.sti-order').text())).toEqual(['Now', '1', '2'])
    expect(queue[0].text()).toContain('1,200 snapshots saved')
    expect(queue[1].text()).toContain('Added by a person')
    expect(queue[2].text()).toContain('Import of Big Clan')
    expect(wrapper.text()).toContain('1 added by a person · 50 from Big Clan · 1 from other clan imports')
    expect(wrapper.text()).toContain('And 50 more waiting behind these')
  })
  it('says so when nothing is being imported', async () => {
    statsApi.imports.mockResolvedValue({ ...data, history: { ...data.history, running: null, waiting: [], waitingTotal: 0, waitingForPeople: 0, waitingForClans: 0, unfinished: 0, failed: 0 }, clanImports: [] })
    wrapper = mount(StatsImports, { global: { plugins: [router()] } })
    await flushPromises()
    expect(wrapper.text()).toContain('No clan is being imported')
    expect(wrapper.text()).toContain('Nothing is waiting')
    expect(wrapper.find('.st-tile-num.is-text').text()).toBe('Idle')
  })
  it('keeps the last answer on screen when a refresh fails, and refreshes by itself', async () => {
    vi.useFakeTimers()
    statsApi.imports.mockReset()
    statsApi.imports.mockResolvedValueOnce(data).mockRejectedValue(new Error('down'))
    wrapper = mount(StatsImports, { global: { plugins: [router()] } })
    await flushPromises()
    await vi.advanceTimersByTimeAsync(5100)
    expect(statsApi.imports).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).toContain('Big Clan')
    expect(wrapper.text()).toContain('the last refresh did not work')
    vi.useRealTimers()
  })
})
