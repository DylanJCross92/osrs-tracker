// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises, RouterLinkStub } from '@vue/test-utils'
import DiscoverRankCard from '@/components/discover/DiscoverRankCard.vue'
import { playersApi } from '@/api/players'

const store = { players: [], addPlayer: vi.fn() }
const push = vi.fn()
vi.mock('vue-router', () => ({ useRouter: () => ({ push }) }))
vi.mock('@/stores/players', () => ({ usePlayersStore: () => store }))
vi.mock('@/composables/useRecentPlayers', () => ({ recordRecent: vi.fn(), useRecentPlayers: () => ({ recents: { value: [] } }) }))
vi.mock('@/composables/useMyPlayer', () => ({ useMyPlayer: () => ({ ownName: { value: '' } }) }))
vi.mock('@/composables/useAuth', () => ({ useAuth: () => ({ loggedIn: { value: false } }), refreshProfiles: vi.fn() }))
vi.mock('@/api/players', () => ({ playersApi: { search: vi.fn(), discoverRank: vi.fn() } }))
vi.mock('@/api/claims', () => ({ claimsApi: { get: vi.fn() } }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

const player = (id, xp, extra = {}) => ({ id, username: `p${id}`, displayName: `P${id}`, claimed: false, overallXp: 1, gains: xp ? { day: { xp }, month: { xp } } : {}, ...extra })
const players = [player(1, 900), player(2, 800), player(3, 700), player(4, 100), player(5, 0, { claimed: true })]
const card = async (props) => {
  const w = mount(DiscoverRankCard, { props: { players, ready: true, ...props }, global: { stubs: { RouterLink: RouterLinkStub, PlayerAvatar: true } } })
  await flushPromises()
  return w
}

describe('the rank card on Discover', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    store.players = []
    playersApi.discoverRank.mockResolvedValue({ found: true, best: { day: { skill: 'Mining', rank: 2, of: 9, xp: 5 } } })
    playersApi.search.mockResolvedValue([])
  })

  it('shows the overall and best skill rank among tracked players, and what is next', async () => {
    const w = await card({ name: 'p4', mine: true, claimable: true })
    expect(w.text()).toContain('Your rank')
    expect(w.text()).toContain('#4')
    expect(w.text()).toContain('Overall, of 4 tracked')
    expect(w.text()).toContain('Mining, of 9 tracked')
    expect(w.text()).toContain('601 more XP puts you in the top three')
    expect(w.text()).toContain('Claim this profile')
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

  it('says why there is no rank: nothing gained, just added, or not on the boards', async () => {
    const quiet = await card({ name: 'p5' })
    expect(quiet.text()).toContain('No XP gained today yet.')
    // Claimed already, so no offer to claim it.
    expect(quiet.text()).not.toContain('Claim this profile')
    await quiet.findAll('button').find((b) => b.text() === 'Show 30 days').trigger('click')
    expect(quiet.emitted('period')).toEqual([['month']])
    expect((await card({ name: 'new', added: true })).text()).toContain('Just added. No rank yet.')
    expect((await card({ name: 'new' })).text()).toContain('Not on the boards yet.')
  })
})
