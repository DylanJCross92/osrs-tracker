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
    running: [{ playerId: 1, username: 'zezima', displayName: 'Zezima', lane: 'person', clan: null, queuedAt: iso(9), startedAt: iso(3), snapshots: 1200 }],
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
    expect(wrapper.text()).toContain('The list stops at 2; 50 more are waiting behind them')
    expect(wrapper.text()).toContain('Deploying now would pause the imports for about 10 to 15 seconds')
  })
  it('can show the whole queue, and filter it by name and by where players came from', async () => {
    const many = Array.from({ length: 60 }, (_, i) => ({ playerId: 100 + i, username: `member ${i}`, displayName: `Member ${i}`, lane: 'clan', clan: i < 40 ? { name: 'Wrath', slug: 'wrath' } : { name: 'Other', slug: 'other' }, queuedAt: iso(30), startedAt: null, snapshots: 0 }))
    statsApi.imports.mockResolvedValue({ ...data, history: { ...data.history, running: data.history.running, waiting: [data.history.waiting[0], ...many], waitingTotal: 61, waitingForPeople: 1, waitingForClans: 60, waitingByClan: [] } })
    wrapper = mount(StatsImports, { global: { plugins: [router()] } })
    await flushPromises()
    const rowsNow = () => wrapper.find('[aria-labelledby="st-im-history"]').findAll('tbody tr')
    expect(rowsNow()).toHaveLength(25)
    await wrapper.find('.sti-more').trigger('click')
    expect(rowsNow()).toHaveLength(62)
    expect(wrapper.find('.sti-more').text()).toBe('Show fewer')
    await wrapper.find('.sti-source').setValue('clan:wrath')
    expect(rowsNow()).toHaveLength(40)
    expect(wrapper.find('.sti-count').text()).toBe('40 of 62')
    expect(rowsNow()[0].find('.sti-order').text()).toBe('2') // its place in the whole queue, not in the filtered list
    await wrapper.find('.sti-source').setValue('person')
    expect(rowsNow().map((r) => r.text()).join(' ')).toContain('Newbie')
    expect(rowsNow()).toHaveLength(2) // the one running now was added by a person too
    await wrapper.find('.sti-source').setValue('')
    await wrapper.find('.st-search').setValue('member 5')
    expect(rowsNow().map((r) => r.find('a').text())).toEqual(['Member 5', 'Member 50', 'Member 51', 'Member 52', 'Member 53', 'Member 54', 'Member 55', 'Member 56', 'Member 57', 'Member 58', 'Member 59'])
    await wrapper.find('.st-search').setValue('nobody at all')
    expect(wrapper.text()).toContain('No one in the queue matches that')
  })
  it('shows several histories being fetched at once, each marked Now, with the waiting ones numbered from one', async () => {
    const mk = (id, name, snaps) => ({ playerId: id, username: name.toLowerCase(), displayName: name, lane: 'clan', clan: { name: 'Big Clan', slug: 'big-clan' }, queuedAt: iso(30), startedAt: iso(1), snapshots: snaps })
    statsApi.imports.mockResolvedValue({ ...data, history: { ...data.history, running: [mk(1, 'Ann', 400), mk(2, 'Bob', 200), mk(3, 'Cy', 600), mk(4, 'Di', 0)], waiting: [data.history.waiting[1]], waitingTotal: 1 } })
    wrapper = mount(StatsImports, { global: { plugins: [router()] } })
    await flushPromises()
    expect(wrapper.find('.st-tile-num.is-text').text()).toBe('4 at once')
    expect(wrapper.text()).toContain('Ann, Bob, Cy and 1 more · 1,200 snapshots saved so far')
    const marks = wrapper.find('[aria-labelledby="st-im-history"]').findAll('tbody tr').map((r) => r.find('.sti-order').text())
    expect(marks).toEqual(['Now', 'Now', 'Now', 'Now', '1'])
  })
  it('says so when nothing is being imported', async () => {
    statsApi.imports.mockResolvedValue({ ...data, history: { ...data.history, running: [], waiting: [], waitingTotal: 0, waitingForPeople: 0, waitingForClans: 0, unfinished: 0, failed: 0 }, clanImports: [] })
    wrapper = mount(StatsImports, { global: { plugins: [router()] } })
    await flushPromises()
    expect(wrapper.text()).toContain('No clan is being imported')
    expect(wrapper.text()).toContain('Nothing is waiting')
    expect(wrapper.find('.st-tile-num.is-text').text()).toBe('Idle')
    expect(wrapper.text()).toContain('Safe to deploy: nothing is being imported.')
  })
  it('explains an empty queue right after a restart, while the database still lists unfinished players', async () => {
    statsApi.imports.mockResolvedValue({ ...data, history: { ...data.history, running: [], waiting: [], waitingTotal: 0, waitingForPeople: 0, waitingForClans: 0, unfinished: 207, failed: 0 } })
    wrapper = mount(StatsImports, { global: { plugins: [router()] } })
    await flushPromises()
    expect(wrapper.text()).toContain('207 players still need their history')
    expect(wrapper.text()).toContain('Starting again after a restart')
    expect(wrapper.text()).not.toContain('Nothing is waiting')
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
