import { describe, expect, it } from 'vitest'
import { cleanOrigin, profilePlanPayload, snapshotPlan, validatePlan } from '@/utils/plannerTools'

const state = {
  rsn: 'Me', playerId: 1, statsAt: null, globalStrategy: 'auto-fast', gpValue: 2_000_000, hoursPerDay: 2,
  goals: [{ skill: 'Agility', currentXp: 0, targetXp: 13_034_431, methodId: 'global', customXpPerHour: 0, quests: [], overrides: [] }],
}

describe('a plan copied from someone else', () => {
  it('keeps crediting its creator when it is saved and loaded again', () => {
    const origin = { username: 'Dylanz297', displayName: 'Dylanz297', planName: 'Agility Plan', planId: 'p_abc123' }
    const saved = snapshotPlan({ ...state, origin }, 'My copy')
    expect(saved.origin).toEqual(origin)
    expect(validatePlan(saved).plan.origin).toEqual(origin)
  })

  it('has no credit on a plan of your own, and keeps the credit when updated', () => {
    const own = snapshotPlan(state, 'Mine')
    expect(own.origin).toBeUndefined()
    const copy = snapshotPlan({ ...state, origin: { username: 'Zezima' } }, 'Copy')
    expect(snapshotPlan(state, 'Copy', copy).origin.username).toBe('Zezima')
  })

  it('cleans what it is given', () => {
    expect(cleanOrigin(null)).toBeNull()
    expect(cleanOrigin({ username: '  ' })).toBeNull()
    expect(cleanOrigin({ username: 'A', planName: 'x'.repeat(100) }).planName).toHaveLength(60)
  })

  it('sends the whole plan with what goes on a profile', () => {
    const saved = snapshotPlan(state, 'Mine')
    const payload = profilePlanPayload(saved)
    expect(payload.planId).toBe(saved.id)
    expect(payload.goals).toEqual([{ skill: 'Agility', targetXp: 13_034_431 }])
    expect(payload.plan.goals[0].methodId).toBe('global')
    expect(payload.plan.hoursPerDay).toBe(2)
    expect(payload.summary.totalXp).toBe(13_034_431)
  })
})
