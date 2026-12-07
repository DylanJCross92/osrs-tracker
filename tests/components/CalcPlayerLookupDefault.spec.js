// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { computed, ref } from 'vue'

// A calculator's player box starts with the selected profile's stats, unless another name was picked there since profiles were last switched.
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
  useAuth: () => ({ selectedProfile: selected, ownName: computed(() => selected.value?.displayName || '') }),
}))

import CalcPlayerLookup from '../../src/components/calculators/CalcPlayerLookup.vue'
import { markProfileSwitch, rememberManualPlayer } from '../../src/utils/defaultPlayer'

const stubs = { RecentPlayers: true, PlayerSuggestRow: true, HardcoreTag: true }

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

  it('uses a name that was picked here instead, until profiles are switched', async () => {
    rememberManualPlayer('calculator', 'Other Guy')
    const w = mount(CalcPlayerLookup, { props: { skill: 'Mining' }, global: { stubs } })
    await flushPromises()
    expect(w.text()).toContain('Other Guy')
    await new Promise((r) => setTimeout(r, 5))
    markProfileSwitch()
    const again = mount(CalcPlayerLookup, { props: { skill: 'Mining' }, global: { stubs } })
    await flushPromises()
    expect(again.text()).toContain('Main One')
  })

  it('follows a profile switch made while the calculator is open', async () => {
    const w = mount(CalcPlayerLookup, { props: { skill: 'Mining' }, global: { stubs } })
    await flushPromises()
    markProfileSwitch()
    selected.value = { username: 'other guy', displayName: 'Other Guy' }
    await flushPromises()
    expect(w.text()).toContain('Other Guy')
  })
})
