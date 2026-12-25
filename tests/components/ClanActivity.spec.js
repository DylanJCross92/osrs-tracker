// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import ClanActivity from '@/components/clans/ClanActivity.vue'
import { clansApi } from '@/api/clans'

vi.mock('@/api/clans', () => ({ clansApi: { activity: vi.fn() } }))
const RouterLink = { props: ['to'], template: '<a><slot /></a>' }
const mountIt = () => mount(ClanActivity, { props: { slug: 'iron-clan' }, global: { stubs: { RouterLink } } })

const hoursAgo = (h) => new Date(Date.now() - h * 3_600_000).toISOString()
const DATA = {
  records: [
    { key: 'best-day', title: 'Biggest day', unit: 'xp', value: 1_075_915, holder: { username: 'zezima', displayName: 'Zezima' }, start: '2026-12-24', end: '2026-12-24' },
    { key: 'biggest-competition', title: 'Biggest competition', unit: 'players', value: 9, competition: { id: 2, title: 'Race 2' } },
  ],
  feed: [
    { kind: 'milestone', at: hoursAgo(3), player: { username: 'woox', displayName: 'Woox' }, title: '99 Magic', skill: 'Magic' },
    { kind: 'competition_finished', at: hoursAgo(30), competition: { id: 5, title: 'Mining race', metric: 'skill_xp', skill: 'Mining' }, entrants: 6, winner: { username: 'zezima', displayName: 'Zezima', text: '+1.5M XP' } },
    { kind: 'competition_started', at: hoursAgo(200), competition: { id: 5, title: 'Mining race', metric: 'skill_xp', skill: 'Mining' }, entrants: 6 },
  ],
}

beforeEach(() => vi.clearAllMocks())

describe('a clan\'s activity tab', () => {
  it('shows records and the feed in plain words', async () => {
    clansApi.activity.mockResolvedValue(DATA)
    const w = mountIt()
    expect(w.find('[aria-busy="true"]').exists()).toBe(true)
    await flushPromises()
    expect(clansApi.activity).toHaveBeenCalledWith('iron-clan')
    const text = w.text()
    expect(text).toContain('Biggest day')
    expect(text).toContain('1.08M XP')
    expect(text).toContain('Zezima')
    expect(text).toContain('Dec 24')
    expect(text).toContain('9 players')
    expect(text).toContain('Woox reached 99 Magic')
    expect(text).toContain('3 hours ago')
    expect(text).toContain('Zezima won Mining race with +1.5M XP')
    expect(text).toContain('Mining race started with 6 players')
    expect(w.find('[aria-busy="true"]').exists()).toBe(false)
  })

  it('says so when there is nothing yet', async () => {
    clansApi.activity.mockResolvedValue({ records: [], feed: [] })
    const w = mountIt()
    await flushPromises()
    expect(w.text()).toContain('Records appear once the clan has a few days of tracking')
    expect(w.text()).toContain('Nothing yet')
  })

  it('says so when it could not load', async () => {
    clansApi.activity.mockRejectedValue(new Error('down'))
    const w = mountIt()
    await flushPromises()
    expect(w.text()).toContain('Could not load the records')
    expect(w.text()).toContain('Could not load the activity')
  })

  it('names a finished competition with no winner', async () => {
    clansApi.activity.mockResolvedValue({ records: [], feed: [{ ...DATA.feed[1], winner: null }] })
    const w = mountIt()
    await flushPromises()
    expect(w.text()).toContain('Mining race finished with no winner')
  })
})
