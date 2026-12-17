// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { computed, ref } from 'vue'

const profiles = ref([{ username: 'tester', displayName: 'Tester' }])
const chooseProfile = vi.fn()
vi.mock('@/composables/useAuth', () => ({
  chooseProfile: (...a) => chooseProfile(...a),
  useAuth: () => ({ loggedIn: computed(() => true), profiles, selectedProfile: computed(() => profiles.value[0]) }),
}))
vi.mock('@/composables/useTrackerPlayer', () => ({ useTrackerPlayer: () => ({ player: ref(null), loading: ref(false), error: ref(''), levels: ref(null), xp: ref(null), load: vi.fn(), clear: vi.fn(), name: ref('') }) }))
const itemGoals = vi.fn()
const setItemGoals = vi.fn()
vi.mock('@/api/goals', () => ({ goalsApi: { itemGoals: (...a) => itemGoals(...a), setItemGoals: (...a) => setItemGoals(...a) } }))
vi.mock('@/api/players', () => ({ playersApi: { activities: vi.fn(async () => ({ items: [] })) } }))
vi.mock('@/api/ge', () => ({ geApi: { prices: vi.fn(async () => ({ prices: {} })) } }))
vi.mock('@/api/feedback', () => ({ feedbackApi: { send: vi.fn() } }))
vi.mock('@/utils/pageMeta', () => ({ setPageMeta: vi.fn() }))

import ItemGoalsView from '@/views/ItemGoalsView.vue'
import { reloadItemGoals } from '@/composables/useItemGoals'

const stubs = { GuideWho: true, PlayerAvatar: true, RouterLink: { props: ['to'], template: '<a><slot /></a>' } }
const mountIt = async () => {
  const w = mount(ItemGoalsView, { global: { stubs } })
  await flushPromises()
  return w
}

describe('putting the item goals on your profile', () => {
  beforeEach(() => {
    vi.useRealTimers()
    localStorage.clear()
    reloadItemGoals()
    profiles.value = [{ username: 'tester', displayName: 'Tester' }]
    chooseProfile.mockReset()
    itemGoals.mockReset().mockResolvedValue({ show: false, goals: [] })
    setItemGoals.mockReset().mockImplementation(async (_n, body) => ({ show: body.show, goals: body.goals }))
  })

  it('offers the switch to someone who owns a profile, off to start with', async () => {
    const w = await mountIt()
    expect(itemGoals).toHaveBeenCalledWith('tester')
    expect(w.find('.ig-who input').element.checked).toBe(false)
  })

  it('sends the list when it is switched on, and switched off', async () => {
    const w = await mountIt()
    await w.find('button[aria-label="Add Twisted bow to your goals"]').trigger('click')
    await w.find('.ig-who input').setValue(true)
    await flushPromises()
    expect(setItemGoals).toHaveBeenLastCalledWith('tester', { show: true, goals: [expect.objectContaining({ id: 'twisted-bow' })] })
    expect(w.find('.ig-who input').element.checked).toBe(true)
    await w.find('.ig-who input').setValue(false)
    await flushPromises()
    expect(setItemGoals).toHaveBeenLastCalledWith('tester', expect.objectContaining({ show: false }))
  })

  it('sends later changes by themselves while it is on', async () => {
    itemGoals.mockResolvedValue({ show: true, goals: [] })
    vi.useFakeTimers()
    const w = mount(ItemGoalsView, { global: { stubs } })
    await vi.advanceTimersByTimeAsync(10)
    await w.find('button[aria-label="Add Bandos hilt to your goals"]').trigger('click')
    await vi.advanceTimersByTimeAsync(1000)
    expect(setItemGoals).toHaveBeenCalledWith('tester', { show: true, goals: [expect.objectContaining({ id: 'bandos-hilt' })] })
    w.unmount()
  })

  it('does not ask a signed-in player for a name, or offer a player list of its own', async () => {
    profiles.value = [{ username: 'tester', displayName: 'Tester' }, { username: 'second', displayName: 'Second One' }]
    const w = await mountIt()
    expect(w.findComponent({ name: 'GuideWho' }).exists()).toBe(false)
    expect(w.find('select').exists()).toBe(false)
    expect(w.find('.ig-who input[type="checkbox"]').exists()).toBe(true)
  })
})
