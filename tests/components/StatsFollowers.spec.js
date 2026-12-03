import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises, RouterLinkStub } from '@vue/test-utils'
import StatsFollowers from '@/components/admin/stats/StatsFollowers.vue'
import { statsApi } from '@/api/stats'

vi.mock('@/api/stats', () => ({ statsApi: { followers: vi.fn() } }))

const make = () => mount(StatsFollowers, { props: { days: 30 }, global: { stubs: { RouterLink: RouterLinkStub, PlayerAvatar: true } } })
const player = (displayName, followers, added, extra = {}) => ({ username: displayName.toLowerCase(), displayName, badge: '', mode: 'main', hasBoth: false, claimed: false, followers, added, ...extra })

describe('the most followed list', () => {
  beforeEach(() => vi.resetAllMocks())

  it('ranks the players, with how many follows are new, and links each to their profile', async () => {
    statsApi.followers.mockResolvedValue({ days: 30, totals: { follows: 13, players: 2, accounts: 12 }, players: [player('Alpha', 12, 4), player('Beta', 1, 0, { mode: 'hardcore', hasBoth: true })] })
    const w = make()
    await flushPromises()
    const rows = w.findAll('.mf-list li')
    expect(rows).toHaveLength(2)
    expect(rows[0].text()).toContain('Alpha')
    expect(rows[0].text()).toContain('12 followers')
    expect(rows[0].text()).toContain('+4 in 30 days')
    expect(rows[1].text()).toContain('1 follower')
    expect(rows[1].text()).toContain('none new in 30 days')
    const links = w.findAllComponents(RouterLinkStub)
    expect(links[0].props('to')).toEqual({ name: 'playerDetail', params: { username: 'alpha' } })
    expect(links[1].props('to')).toEqual({ name: 'playerDetail', params: { username: 'beta' }, query: { world: 'hardcore' } })
  })

  it('says so when nobody is followed, and asks again for a different range', async () => {
    statsApi.followers.mockResolvedValue({ days: 30, totals: { follows: 0, players: 0, accounts: 0 }, players: [] })
    const w = make()
    await flushPromises()
    expect(w.text()).toContain('Nobody has been followed yet.')
    await w.setProps({ days: 7 })
    expect(statsApi.followers).toHaveBeenLastCalledWith(7)
  })
})
