import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ref, nextTick } from 'vue'
import { flushPromises } from '@vue/test-utils'

// The player the tools use by default: a name picked by hand, else the account's claimed player, else what was saved, else the visitor's own.
const players = [
  { username: 'claimed one', displayName: 'Claimed One', latest: { skills: { Attack: { level: 70 } } } },
  { username: 'saved one', displayName: 'Saved One', latest: { skills: { Attack: { level: 50 } } } },
  { username: 'my own', displayName: 'My Own', latest: { skills: { Attack: { level: 30 } } } },
]
const profiles = ref([])
const me = ref('')
vi.mock('@/stores/players', () => ({ usePlayersStore: () => ({ loaded: true, players, loadPlayers: vi.fn(), addPlayer: vi.fn() }) }))
vi.mock('@/composables/useRivals', () => ({ useRivals: () => ({ me, adoptMe: vi.fn() }) }))
vi.mock('@/composables/useAuth', () => ({ useAuth: () => ({ profiles }) }))
vi.mock('@/composables/useRecentPlayers', () => ({ recordRecent: vi.fn() }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

const fresh = async () => {
  vi.resetModules()
  const { useTrackerPlayer } = await import('@/composables/useTrackerPlayer')
  const t = useTrackerPlayer()
  await flushPromises()
  return t
}

describe('the player the tools use by default', () => {
  beforeEach(() => {
    localStorage.clear()
    profiles.value = []
    me.value = ''
  })

  it('uses the account\'s claimed player over what was saved or the visitor\'s own', async () => {
    profiles.value = [{ username: 'claimed one', displayName: 'Claimed One' }]
    localStorage.setItem('tickgains-tracker-player', 'Saved One')
    me.value = 'My Own'
    const t = await fresh()
    expect(t.player.value.displayName).toBe('Claimed One')
    expect(t.levels.value.Attack).toBe(70)
  })

  it('keeps a name that was picked by hand', async () => {
    profiles.value = [{ username: 'claimed one', displayName: 'Claimed One' }]
    localStorage.setItem('tickgains-tracker-player', 'Saved One')
    localStorage.setItem('tickgains-tracker-player-chosen', '1')
    const t = await fresh()
    expect(t.player.value.displayName).toBe('Saved One')
  })

  it('switches to the claimed player when it arrives after sign-in', async () => {
    me.value = 'My Own'
    const t = await fresh()
    expect(t.player.value.displayName).toBe('My Own')
    profiles.value = [{ username: 'claimed one', displayName: 'Claimed One' }]
    await nextTick()
    await flushPromises()
    expect(t.player.value.displayName).toBe('Claimed One')
  })

  it('falls back to the visitor\'s own player when nothing is claimed', async () => {
    me.value = 'My Own'
    const t = await fresh()
    expect(t.player.value.displayName).toBe('My Own')
  })
})
