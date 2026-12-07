// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { computed, ref } from 'vue'

// A calculator's player box starts with the visitor's own stats, follows a change of player, and offers a way back after looking someone else up.
const selected = ref({ username: 'main one', displayName: 'Main One' })
const players = [
  { username: 'main one', displayName: 'Main One', mode: 'main', latest: { capturedAt: new Date().toISOString(), overallXp: 1, skills: { Mining: { xp: 1_000_000 } } } },
  { username: 'other guy', displayName: 'Other Guy', mode: 'main', latest: { capturedAt: new Date().toISOString(), overallXp: 1, skills: { Mining: { xp: 50_000 } } } },
]
vi.mock('@/stores/players', () => ({ usePlayersStore: () => ({ players, loadPlayer: vi.fn(async () => {}), addPlayer: vi.fn() }) }))
vi.mock('@/api/players', () => ({ playersApi: { search: vi.fn(async () => []) } }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))
vi.mock('@/composables/useRecentPlayers', () => ({ recordRecent: vi.fn() }))
vi.mock('@/composables/useAuth', () => ({
  waitForAuth: () => Promise.resolve(),
  chooseProfile: vi.fn(),
  useAuth: () => ({ selectedProfile: selected, profiles: ref([]), defaultProfileChoice: ref(null), ownName: computed(() => selected.value?.displayName || '') }),
}))

import CalcPlayerLookup from '../../src/components/calculators/CalcPlayerLookup.vue'

const stubs = { RecentPlayers: true, PlayerSuggestRow: true, HardcoreTag: true, MyPlayerPicker: true }

describe('CalcPlayerLookup default player', () => {
  beforeEach(() => {
    localStorage.clear()
    selected.value = { username: 'main one', displayName: 'Main One' }
  })

  it('loads the selected profile without being asked', async () => {
    const w = mount(CalcPlayerLookup, { props: { skill: 'Mining' }, global: { stubs } })
    await flushPromises()
    expect(w.text()).toContain('Main One')
    expect(w.emitted('loaded')?.[0][0].displayName).toBe('Main One')
  })

  it('offers a way back after someone else was looked up', async () => {
    const w = mount(CalcPlayerLookup, { props: { skill: 'Mining' }, global: { stubs } })
    await flushPromises()
    expect(w.text()).not.toContain('Back to me')
    await w.findAll('button').find((b) => b.text() === 'Change player').trigger('click')
    w.findComponent({ name: 'MyPlayerPicker' }).vm.$emit('other')
    await flushPromises()
    await w.find('input').setValue('Other Guy')
    await w.find('form').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain('Other Guy')
    await w.findAll('button').find((b) => b.text() === 'Back to me').trigger('click')
    await flushPromises()
    expect(w.text()).toContain('Main One')
  })

  it('follows a profile switch made while the calculator is open', async () => {
    const w = mount(CalcPlayerLookup, { props: { skill: 'Mining' }, global: { stubs } })
    await flushPromises()
    selected.value = { username: 'other guy', displayName: 'Other Guy' }
    await flushPromises()
    expect(w.text()).toContain('Other Guy')
  })
})
