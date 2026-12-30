import { flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const api = vi.hoisted(() => ({ live: vi.fn(), journey: vi.fn() }))
vi.mock('@/api/stats', () => ({ statsApi: api }))

import StatsV2Live from '@/components/admin/statsv2/StatsV2Live.vue'
import { liveBars, livePeople, shortAgo } from '@/components/admin/statsv2/liveModel'
import { describeEvent } from '@/utils/describeEvent'

const stubs = { RouterLink: RouterLinkStub }
const iso = (secondsAgo) => new Date(Date.now() - secondsAgo * 1000).toISOString()
const live = () => ({
  generatedAt: iso(0),
  counts: { m1: 1, m5: 2, m15: 3, m30: 3 },
  minutes: Array.from({ length: 30 }, (_, i) => ({ at: iso((29 - i) * 60), people: i === 29 ? 1 : i % 3 })),
  people: [
    { key: `v:${'a'.repeat(32)}`, kind: 'visitor', label: 'Visitor aaaaaa', sub: '', signedIn: false, first: iso(300), last: iso(4), page: '/player/Zezima', events: 3, recent: [{ at: iso(4), name: 'player_search', props: { player: 'Zezima' } }] },
    { key: 'a:7', kind: 'account', label: 'Zezima', sub: 'a@example.test', signedIn: true, first: iso(900), last: iso(600), page: '/planner', events: 1, recent: [] },
  ],
  pages: [{ page: '/player/Zezima', people: 1 }, { page: '/planner', people: 1 }],
  feed: [{ at: iso(4), name: 'player_search', props: { player: 'Zezima' }, key: `v:${'a'.repeat(32)}`, label: 'Visitor aaaaaa' }],
  untracked: 2,
})

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
  api.live.mockReset().mockResolvedValue(live())
  api.journey.mockReset().mockResolvedValue({ key: 'a:7', kind: 'account', label: 'Zezima', count: 5, sessions: [] })
})
afterEach(() => vi.useRealTimers())

const run = async () => {
  const w = mount(StatsV2Live, { global: { stubs } })
  await flushPromises()
  return w
}

describe('StatsV2Live', () => {
  it('opens with its name and one line, then the counts, where people are and who is on the site', async () => {
    const w = await run()
    expect(w.find('.sv2-pghead h2').text()).toBe('Live activity')
    expect(w.find('.sv2-headline').text()).toContain('2 people on the site in the last 5 minutes')
    expect(w.find('.sv2-headline').text()).toContain('/player/Zezima')
    expect(w.find('.sv2-vsum-figs').text()).toContain('Last 30 minutes')
    expect(w.findAll('.sv2-live-people li')).toHaveLength(2)
    expect(w.text()).toContain('Searched for Zezima')
    expect(w.text()).toContain('2 more actions')
  })
  it('marks only people seen in the last two minutes as here', async () => {
    const w = await run()
    const dots = w.findAll('.sv2-live-people li .sv2-dot')
    expect(dots[0].classes()).toContain('on')
    expect(dots[1].classes()).not.toContain('on')
  })
  it('opens a person in the side panel without leaving the page, and closes it again', async () => {
    const w = await run()
    expect(document.querySelector('.sv2-drawer')).toBeNull()
    await w.findAll('.sv2-live-row')[1].trigger('click')
    await flushPromises()
    expect(api.journey).toHaveBeenCalledWith('a:7', 30)
    const panel = document.querySelector('.sv2-drawer')
    expect(panel.textContent).toContain('Zezima')
    expect(panel.textContent).toContain('Step by step')
    expect(panel.textContent).not.toContain('Delete this visitor')
    document.querySelector('.sv2-drawer-close').click()
    await flushPromises()
    expect(document.querySelector('.sv2-drawer')).toBeNull()
    w.unmount()
  })
  it('asks again every few seconds, and stops while paused', async () => {
    const w = await run()
    expect(api.live).toHaveBeenCalledTimes(1)
    await vi.advanceTimersByTimeAsync(5000)
    expect(api.live).toHaveBeenCalledTimes(2)
    await w.find('.sv2-live-state').trigger('click')
    expect(w.find('.sv2-live-state').text()).toContain('Paused')
    await vi.advanceTimersByTimeAsync(10_000)
    expect(api.live).toHaveBeenCalledTimes(2)
    await w.find('.sv2-live-state').trigger('click')
    await flushPromises()
    expect(api.live).toHaveBeenCalledTimes(3)
    w.unmount()
    await vi.advanceTimersByTimeAsync(10_000)
    expect(api.live).toHaveBeenCalledTimes(3)
  })
  it('says so when nobody is around, and shows a message when it cannot load', async () => {
    api.live.mockResolvedValue({ ...live(), counts: { m1: 0, m5: 0, m15: 0, m30: 0 }, people: [], pages: [], feed: [], untracked: 0 })
    const w = await run()
    expect(w.find('.sv2-headline').text()).toContain('Nobody on the site')
    expect(w.text()).toContain('Nobody has been on the site in the last 30 minutes.')
    api.live.mockRejectedValue(new Error('x'))
    const failed = await run()
    expect(failed.find('[role="alert"]').text()).toContain('Could not load live activity.')
  })
  it('shows a loading skeleton before the first answer', () => {
    api.live.mockReturnValue(new Promise(() => {}))
    const w = mount(StatsV2Live, { global: { stubs } })
    expect(w.find('[aria-busy="true"]').exists()).toBe(true)
  })
})

describe('liveModel', () => {
  it('says how long ago in seconds, minutes and hours', () => {
    const now = Date.now()
    expect(shortAgo(new Date(now - 2000).toISOString(), now)).toBe('just now')
    expect(shortAgo(new Date(now - 30_000).toISOString(), now)).toBe('30s ago')
    expect(shortAgo(new Date(now - 180_000).toISOString(), now)).toBe('3 min ago')
    expect(shortAgo(new Date(now - 7_300_000).toISOString(), now)).toBe('2 h ago')
  })
  it('scales the bars to the busiest minute and keeps quiet ones as a thin line', () => {
    const bars = liveBars([{ at: 'a', people: 0 }, { at: 'b', people: 2 }, { at: 'c', people: 4 }])
    expect(bars.map((b) => b.height)).toEqual(['2px', '50%', '100%'])
  })
  it('does not link people who cannot be told apart', () => {
    const rows = livePeople([{ key: 'n:anon', label: 'Not followed', sub: '', last: new Date().toISOString(), page: null, events: 0, recent: [] }], Date.now(), describeEvent)
    expect(rows[0].to).toBeNull()
    expect(rows[0].did).toBe('Still connected, nothing opened lately')
  })
})
