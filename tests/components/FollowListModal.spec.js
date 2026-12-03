import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises, RouterLinkStub } from '@vue/test-utils'
import FollowListModal from '../../src/components/profile/FollowListModal.vue'
import { playersApi } from '@/api/players'

vi.mock('@/api/players', () => ({ playersApi: { followList: vi.fn() } }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

const open = (kind = 'followers') =>
  mount(FollowListModal, { props: { playerId: 5, displayName: 'Zezima', kind }, global: { stubs: { RouterLink: RouterLinkStub, PlayerAvatar: true } } })

describe('FollowListModal', () => {
  beforeEach(() => {
    playersApi.followList.mockReset()
  })

  it('lists the followers who can be named and counts the others', async () => {
    playersApi.followList.mockResolvedValue({ total: 4, unnamed: 3, players: [{ username: 'lynx', displayName: 'Lynx Titan', mode: 'main', claimed: true, overallLevel: 2277 }] })
    const w = open()
    await flushPromises()
    expect(playersApi.followList).toHaveBeenCalledWith(5, 'followers')
    expect(w.text()).toContain('Lynx Titan')
    expect(w.text()).toContain('Total level 2,277')
    expect(w.text()).toContain("3 more followers haven't claimed a player")
    expect(w.findComponent(RouterLinkStub).props('to')).toEqual({ name: 'playerDetail', params: { username: 'lynx' } })
  })

  it('closes when a player is picked, and on Escape', async () => {
    playersApi.followList.mockResolvedValue({ total: 1, unnamed: 0, players: [{ username: 'lynx', displayName: 'Lynx Titan', mode: 'main' }] })
    const w = open('following')
    await flushPromises()
    await w.findComponent(RouterLinkStub).trigger('click')
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(w.emitted('close')).toHaveLength(2)
    w.unmount()
  })

  it('says so when the list cannot be loaded', async () => {
    playersApi.followList.mockRejectedValue(new Error('down'))
    const w = open()
    await flushPromises()
    expect(w.text()).toContain('Could not load this list.')
  })
})
