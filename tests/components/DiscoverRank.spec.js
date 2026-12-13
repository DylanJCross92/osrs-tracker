// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises, RouterLinkStub } from '@vue/test-utils'
import DiscoverRankCard from '@/components/discover/DiscoverRankCard.vue'
import { playersApi } from '@/api/players'
import { discoverCard } from '../../server/src/utils/discoverParts.js'

const store = { players: [], addPlayer: vi.fn() }
const push = vi.fn()
vi.mock('vue-router', () => ({ useRouter: () => ({ push }) }))
vi.mock('@/stores/players', () => ({ usePlayersStore: () => store }))
vi.mock('@/composables/useRecentPlayers', () => ({ recordRecent: vi.fn(), useRecentPlayers: () => ({ recents: { value: [] } }) }))
vi.mock('@/composables/useMyPlayer', () => ({ useMyPlayer: () => ({ ownName: { value: '' } }) }))
vi.mock('@/composables/useAuth', () => ({ useAuth: () => ({ loggedIn: { value: false } }), refreshProfiles: vi.fn() }))
vi.mock('@/api/players', () => ({ playersApi: { discoverCard: vi.fn() } }))
vi.mock('@/api/claims', () => ({ claimsApi: { get: vi.fn() } }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

const player = (id, xp, extra = {}) => ({ id, username: `p${id}`, displayName: `P${id}`, claimed: false, overallXp: 1, gains: xp ? { day: { xp }, month: { xp } } : {}, ...extra })
const players = [player(1, 900), player(2, 800), player(3, 700), player(4, 100), player(5, 0, { claimed: true })]
const card = async (props) => {
  const w = mount(DiscoverRankCard, { props, global: { stubs: { RouterLink: RouterLinkStub, PlayerAvatar: true } } })
  await flushPromises()
  return w
}

describe('the rank card on Discover', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    // The card as the server works it out.
    playersApi.discoverCard.mockImplementation(async (name) => discoverCard({ players: players.map((p) => ({ ...p, skillGains: p.id === 4 ? { day: { Mining: 5 } } : {} })) }, name))
  })

  it('shows the overall and best skill rank among tracked players, and what is next', async () => {
    const w = await card({ name: 'p4', mine: true, claimable: true })
    expect(w.text()).toContain('Your rank')
    expect(w.text()).toContain('#4')
    expect(w.text()).toContain('Overall, of 4 tracked')
    expect(w.text()).toContain('Mining, of 1 tracked')
    expect(w.text()).toContain('601 more XP puts you in the top three')
    expect(w.text()).toContain('Claim this profile')
  })

  it('links each rank to its leaderboard, at the place of the player', async () => {
    const w = await card({ name: 'p4', mine: true })
    const boards = w.findAllComponents(RouterLinkStub).map((l) => l.props('to')).filter((to) => to.name === 'leaderboard')
    expect(boards.map((to) => to.query)).toEqual([
      { mode: 'gains', skill: 'Overall', period: 'day', u: 'p4' },
      { mode: 'gains', skill: 'Mining', period: 'day', u: 'p4' },
    ])
  })

  it('speaks of someone else as them, can be closed, and offers no claim', async () => {
    const w = await card({ name: 'p4' })
    expect(w.text()).toContain('601 more XP puts them in the top three')
    expect(w.text()).toContain('Share rank')
    expect(w.text()).not.toContain('Claim this profile')
    await w.findAll('button').find((b) => b.text() === 'Close').trigger('click')
    expect(w.emitted('close')).toHaveLength(1)
    expect((await card({ name: 'p2' })).text()).toContain("They're in the top three.")
  })

  it('says why there is no rank: nothing gained, or not on the boards', async () => {
    const quiet = await card({ name: 'p5' })
    expect(quiet.text()).toContain('No XP gained in the last 30 days.')
    // Claimed already, so no offer to claim it.
    expect(quiet.text()).not.toContain('Claim this profile')
    expect((await card({ name: 'new' })).text()).toContain('Not on the boards yet.')
  })

  it('shows your own card as last seen while the fresh one is on its way', async () => {
    await card({ name: 'p4', mine: true })
    playersApi.discoverCard.mockReturnValue(new Promise(() => {}))
    expect((await card({ name: 'p4', mine: true })).text()).toContain('Overall, of 4 tracked')
    // Someone else's is not kept.
    expect((await card({ name: 'p2' })).text()).not.toContain('tracked')
  })
})

describe('you, beside the title', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    playersApi.discoverCard.mockImplementation(async (name) => discoverCard({ players: players.map((p) => ({ ...p, skillGains: {} })) }, name))
  })
  const chip = () => card({ name: 'p4', mine: true, compact: true, claimable: true })
  const shown = (w) => w.find('.dsc-me').element.style.display !== 'none'
  const mouse = (w, type) => w.find('.dsc-rank').trigger(type, { pointerType: 'mouse' })

  it('is a name until pressed, and Escape or a press elsewhere closes it', async () => {
    const w = await card({ name: 'p4', mine: true, compact: true })
    expect(w.find('.dsc-chip').text()).toContain('P4')
    expect(w.find('.dsc-chip').text()).toContain('#4 overall')
    expect(shown(w)).toBe(false)
    await w.find('.dsc-chip').trigger('click')
    expect(shown(w)).toBe(true)
    expect(w.find('.dsc-chip').attributes('aria-expanded')).toBe('true')
    expect(w.text()).toContain('Overall, of 4 tracked')
    await w.find('.dsc-rank').trigger('keydown', { key: 'Escape' })
    expect(shown(w)).toBe(false)
    await w.find('.dsc-chip').trigger('click')
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    await w.vm.$nextTick()
    expect(shown(w)).toBe(false)
    w.unmount()
  })

  it('opens under the mouse and goes with it, but stays once pressed', async () => {
    const w = await chip()
    vi.useFakeTimers()
    await mouse(w, 'pointerenter')
    await vi.advanceTimersByTimeAsync(100)
    expect(shown(w)).toBe(true)
    await mouse(w, 'pointerleave')
    await vi.advanceTimersByTimeAsync(300)
    expect(shown(w)).toBe(false)
    await mouse(w, 'pointerenter')
    await vi.advanceTimersByTimeAsync(100)
    await w.find('.dsc-chip').trigger('click')
    await mouse(w, 'pointerleave')
    await vi.advanceTimersByTimeAsync(300)
    expect(shown(w)).toBe(true)
    vi.useRealTimers()
    w.unmount()
  })

  it('keeps a rank beside the name before anything is gained today', async () => {
    const w = await card({ name: 'p5', mine: true, compact: true })
    expect(w.find('.dsc-chip-rank').exists()).toBe(false)
    playersApi.discoverCard.mockResolvedValue({ found: true, username: 'p5', displayName: 'P5', standing: { month: { rank: 81, of: 900, xp: 5 } }, best: {} })
    expect((await card({ name: 'p5b', mine: true, compact: true })).find('.dsc-chip-rank').text()).toBe('#81 this month')
  })

  it('shows the week in full when there is nothing today yet, and says so', async () => {
    playersApi.discoverCard.mockResolvedValue({ found: true, username: 'p6', displayName: 'P6', standing: { week: { rank: 381, of: 1400, xp: 2_300_000 }, month: { rank: 81, of: 1441, xp: 9_800_000 } }, best: { week: { skill: 'Mining', rank: 3, of: 90 } } })
    const w = await card({ name: 'p6', mine: true, compact: true })
    const text = w.find('.dsc-me').text()
    expect(text).toContain('Your rank this week')
    expect(text).toContain('#381')
    expect(text).toContain('Mining, of 90 tracked')
    expect(text).toContain('No XP gained today yet. Showing this week.')
    expect(text).toContain('Share my rank')
    expect(w.find('.dsc-chip-rank').text()).toBe('#381 this week')
  })
})

