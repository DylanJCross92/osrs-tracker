// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import CampfireNameBox from '@/components/campfires/CampfireNameBox.vue'
import PlannerPlayerBox from '@/components/planner/PlannerPlayerBox.vue'

const setMe = vi.hoisted(() => vi.fn())
const store = { players: [], loadPlayer: vi.fn(), addPlayer: vi.fn() }
vi.mock('@/stores/players', () => ({ usePlayersStore: () => store }))
vi.mock('@/composables/useRivals', () => ({ useRivals: () => ({ setMe }) }))
vi.mock('@/composables/useRecentPlayers', () => ({ recordRecent: vi.fn(), useRecentPlayers: () => ({ recents: { value: [] } }) }))
vi.mock('@/api/players', () => ({ playersApi: { search: vi.fn().mockResolvedValue([]) } }))
vi.mock('@/composables/useMyPlayer', () => ({ useMyPlayer: () => ({ ownName: { value: '' } }) }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

let wrapper
const make = () => {
  wrapper = mount(CampfireNameBox, { global: { stubs: { PlannerPlayerBox: true } } })
  return wrapper.findComponent(PlannerPlayerBox)
}

describe('saying who you are at the campfires', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    store.players = []
  })
  afterEach(() => wrapper?.unmount())

  it('adds a name we do not track yet and saves it, in one step', async () => {
    store.addPlayer.mockImplementation(async (name) => store.players.push({ username: name, displayName: 'New Guy' }))
    const box = make()
    box.vm.$emit('update:username', 'new guy')
    box.vm.$emit('submit')
    await flushPromises()
    expect(store.addPlayer).toHaveBeenCalledWith('new guy')
    expect(setMe).toHaveBeenCalledWith('New Guy')
  })

  it('takes a suggested player without adding them again, and turns a bad name away', async () => {
    const box = make()
    box.vm.$emit('pick', { username: 'zed', displayName: 'Zed' })
    expect(setMe).toHaveBeenCalledWith('Zed')
    box.vm.$emit('update:username', 'far too long a name')
    box.vm.$emit('submit')
    await flushPromises()
    expect(store.addPlayer).not.toHaveBeenCalled()
    expect(setMe).toHaveBeenCalledTimes(1)
  })
})
