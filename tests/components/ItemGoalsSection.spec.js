// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { computed, ref } from 'vue'

const player = ref({ id: 7, username: 'tester' })
const loggedIn = ref(true)
const itemGoals = vi.fn()
const setItemGoals = vi.fn()
vi.mock('@/composables/useTrackerPlayer', () => ({ useTrackerPlayer: () => ({ player }) }))
vi.mock('@/composables/useAuth', () => ({ useAuth: () => ({ loggedIn, selectedProfile: computed(() => ({ username: 'tester' })) }) }))
vi.mock('@/api/players', () => ({ playersApi: { activities: vi.fn(async () => ({ items: [{ name: 'General Graardor', score: 381 }] })) } }))
vi.mock('@/api/ge', () => ({ geApi: { prices: vi.fn(async () => ({ prices: { 'bandos chestplate': [18000000, 17000000, 'bandos-chestplate', null] } })) } }))
vi.mock('@/api/goals', () => ({ goalsApi: { itemGoals: (...a) => itemGoals(...a), setItemGoals: (...a) => setItemGoals(...a) } }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

import ItemGoalsSection from '@/components/itemgoals/ItemGoalsSection.vue'
import { reloadItemGoals, useItemGoals } from '@/composables/useItemGoals'

const stubs = { GuideWho: true, RouterLink: { props: ['to'], template: '<a><slot /></a>' } }
const mountIt = async () => {
  const w = mount(ItemGoalsSection, { global: { stubs } })
  await flushPromises()
  return w
}

describe('the items on My plan', () => {
  beforeEach(() => {
    localStorage.clear()
    reloadItemGoals()
    player.value = { id: 7, username: 'tester' }
    loggedIn.value = true
    itemGoals.mockReset().mockResolvedValue({ show: false, goals: [] })
    setItemGoals.mockReset().mockImplementation(async (_, body) => body)
  })

  it('shows each item with its odds and price, and keeps got ones below', async () => {
    useItemGoals().add('bandos-chestplate', 0, 'test')
    const w = await mountIt()
    expect(w.text()).toContain("Items you're chasing (1)")
    expect(w.text()).toContain('Bandos chestplate')
    expect(w.text()).toContain('63%')
    await w.findAll('button').find((b) => b.text() === 'I got it').trigger('click')
    expect(w.text()).toContain('Got (1)')
    expect(w.text()).toContain('Everything on your list is done')
  })

  it('puts the list on the profile when switched on', async () => {
    useItemGoals().add('twisted-bow', null, 'test')
    const w = await mountIt()
    await w.find('.ig-who input').setValue(true)
    await flushPromises()
    expect(setItemGoals).toHaveBeenCalledWith('tester', { show: true, goals: expect.any(Array) })
    expect(w.text()).toContain('Visitors see this list')
  })

  it('sends up items added elsewhere when the switch is already on', async () => {
    itemGoals.mockResolvedValue({ show: true, goals: [] })
    useItemGoals().add('twisted-bow', null, 'test')
    await mountIt()
    expect(setItemGoals).toHaveBeenCalledWith('tester', { show: true, goals: [expect.objectContaining({ id: 'twisted-bow' })] })
  })

  it('asks for a name only when signed out with nobody chosen', async () => {
    loggedIn.value = false
    expect((await mountIt()).findComponent({ name: 'GuideWho' }).exists()).toBe(false)
    player.value = null
    expect((await mountIt()).findComponent({ name: 'GuideWho' }).exists()).toBe(true)
  })
})
