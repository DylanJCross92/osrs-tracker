// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises, RouterLinkStub } from '@vue/test-utils'
import DiscoverWrapped from '@/components/discover/DiscoverWrapped.vue'

const cards = [{ key: 'xp', label: 'Biggest year', unit: 'XP gained', value: 5000000, username: 'amy', displayName: 'Amy', topSkill: 'Mining', months: [1, 2, 3] }]
vi.mock('@/api/players', () => ({ playersApi: { discoverWrapped: vi.fn(async () => ({ year: 2026, cards })) } }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

describe('the standout years on Discover', () => {
  it('opens their Wrapped from anywhere on the card: its one link is stretched over it', async () => {
    const w = mount(DiscoverWrapped, { global: { stubs: { RouterLink: RouterLinkStub, PlayerAvatar: true } } })
    await flushPromises()
    const links = w.find('article').findAllComponents(RouterLinkStub)
    expect(links).toHaveLength(1)
    expect(links[0].props('to')).toEqual({ name: 'wrapped', params: { username: 'amy' } })
    expect(links[0].classes()).toContain('dsc-cover')
  })
})
