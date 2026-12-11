import { describe, it, expect, vi } from 'vitest'
import { mount, flushPromises, RouterLinkStub } from '@vue/test-utils'
import DiscoverJourney from '@/components/discover/DiscoverJourney.vue'

vi.mock('@/api/players', () => ({ playersApi: { journey: vi.fn().mockResolvedValue({ reachedAt: null }) } }))
vi.mock('@/composables/useMyPlayer', () => ({ useMyPlayer: () => ({ isMine: () => false }) }))

const nine = { id: 7, username: 'amy', displayName: 'Amy', featured: { skill: 'Magic', at: new Date().toISOString(), nines: 2, cheers: 0 } }
const Share = { name: 'MilestoneShareModal', props: ['username', 'displayName', 'items', 'mine'], emits: ['close'], template: '<div class="share-window" />' }

describe('sharing a fresh 99', () => {
  it('opens the share window for that player and skill, and comes back to the journey', async () => {
    const w = mount(DiscoverJourney, { props: { nine }, global: { stubs: { RouterLink: RouterLinkStub, CheerPill: true, PlayerAvatar: true, XpLineChart: true, MilestoneShareModal: Share } } })
    await flushPromises()
    await w.get('.dsc-journey-share').trigger('click')
    const share = w.getComponent(Share)
    expect(share.props()).toMatchObject({ username: 'amy', displayName: 'Amy', mine: false })
    expect(share.props('items')).toEqual([{ type: 'skill_level', skill: 'Magic', value: 99, occurredAt: nine.featured.at }])
    // Escape belongs to the share window while it is up.
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(w.emitted('close')).toBeUndefined()
    share.vm.$emit('close')
    await flushPromises()
    expect(w.find('.dsc-journey').exists()).toBe(true)
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(w.emitted('close')).toHaveLength(1)
    w.unmount()
  })
})
