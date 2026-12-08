// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'

const setPlan = vi.fn()
vi.mock('@/api/goals', () => ({ goalsApi: { setPlan: (...a) => setPlan(...a), list: vi.fn() } }))
vi.mock('@/composables/useAuth', () => ({ useAuth: () => ({ loggedIn: { value: true }, profiles: { value: [] } }) }))
vi.mock('@/composables/useToast', () => ({ useToast: () => ({ showToast: vi.fn() }) }))

import { showSavedPlans } from '@/composables/useProfilePlan'
import { hidePlan, isHiddenPlan, unhidePlan } from '@/utils/profileHidden'

const goal = { skill: 'Mining', currentXp: 0, targetXp: 1_000_000, methodId: 'global', customXpPerHour: 0, quests: [], overrides: [] }
const saved = (id, rsn, goals = [goal]) => ({ id, name: id, player: { rsn }, hoursPerDay: 2, globalStrategy: 'auto-fast', gpValue: 2_000_000, goals, updatedAt: '2026-12-01T00:00:00Z' })

describe('plans show on their profile by default', () => {
  beforeEach(() => {
    localStorage.clear()
    setPlan.mockReset()
    setPlan.mockImplementation(async (name, payload) => ({ plans: [{ planId: payload.planId }] }))
  })

  it('puts every saved plan for the profile onto it, the older ones too, and leaves other players alone', async () => {
    const plans = [saved('a', 'Sedz'), saved('b', 'sedz'), saved('c', 'Other')]
    const after = await showSavedPlans('sedz', [], { plans })
    expect(setPlan.mock.calls.map((c) => c[1].planId)).toEqual(['a', 'b'])
    expect(after).toEqual([{ planId: 'b' }])
  })

  it('skips plans already shown, empty plans, and plans taken off the profile', async () => {
    hidePlan('hidden')
    const plans = [saved('shown', 'sedz'), saved('empty', 'sedz', []), saved('hidden', 'sedz'), saved('new', 'sedz')]
    await showSavedPlans('sedz', [{ planId: 'shown' }], { plans })
    expect(setPlan.mock.calls.map((c) => c[1].planId)).toEqual(['new'])
  })

  it('asks once per plan in a visit, and returns null when nothing was added', async () => {
    await showSavedPlans('twice', [], { plans: [saved('t1', 'twice')] })
    expect(await showSavedPlans('twice', [], { plans: [saved('t1', 'twice')] })).toBeNull()
    expect(setPlan).toHaveBeenCalledTimes(1)
  })

  it('remembers what was taken off, and forgets it when the plan is shown again', () => {
    expect(isHiddenPlan('x')).toBe(false)
    hidePlan('x')
    expect(isHiddenPlan('x')).toBe(true)
    unhidePlan('x')
    expect(isHiddenPlan('x')).toBe(false)
  })
})
