// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'

const selectedProfile = ref(null)
const loggedIn = ref(false)
const setItemGoals = vi.fn()
vi.mock('@/composables/useAuth', () => ({ useAuth: () => ({ selectedProfile, loggedIn }) }))
vi.mock('@/api/goals', () => ({ goalsApi: { setItemGoals: (...a) => setItemGoals(...a) } }))
vi.mock('@/utils/analytics', () => ({ track: vi.fn() }))

import { reloadItemGoals, shareItemGoals, useItemGoals } from '@/composables/useItemGoals'

describe('item goals on your profile', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    localStorage.clear()
    reloadItemGoals()
    loggedIn.value = true
    selectedProfile.value = { username: 'tester' }
    setItemGoals.mockReset().mockResolvedValue({})
  })
  afterEach(() => vi.useRealTimers())

  it('sends each change to your profile, shown by default, down to the last one taken off', async () => {
    const { add, remove } = useItemGoals()
    add('twisted-bow', 3, 'test')
    await vi.advanceTimersByTimeAsync(1000)
    expect(setItemGoals).toHaveBeenLastCalledWith('tester', { show: true, goals: [expect.objectContaining({ id: 'twisted-bow' })] })
    remove('twisted-bow')
    await vi.advanceTimersByTimeAsync(1000)
    expect(setItemGoals).toHaveBeenLastCalledWith('tester', { show: true, goals: [] })
  })

  it('marks a goal hidden from its card, and remembers it', async () => {
    const { add, setHidden, goals } = useItemGoals()
    add('twisted-bow', 3, 'test')
    setHidden('twisted-bow', true)
    await shareItemGoals()
    expect(setItemGoals.mock.lastCall[1].goals[0].hidden).toBe(true)
    reloadItemGoals()
    expect(goals.value[0].hidden).toBe(true)
    setHidden('twisted-bow', false)
    expect(goals.value[0].hidden).toBeUndefined()
  })

  it('sends nothing when signed out', async () => {
    loggedIn.value = false
    useItemGoals().add('twisted-bow', 3, 'test')
    await vi.advanceTimersByTimeAsync(1000)
    await shareItemGoals()
    expect(setItemGoals).not.toHaveBeenCalled()
  })
})
