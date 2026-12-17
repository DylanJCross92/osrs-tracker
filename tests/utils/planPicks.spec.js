import { describe, expect, it } from 'vitest'
import { cleanPicks, picksFromQuery } from '@/utils/planPicks'
import { decodePlan, encodePlan } from '@/utils/planner'
import { snapshotPlan, validatePlan } from '@/utils/plannerTools'

const picks = { quests: ['dragon-slayer-ii'], skills: ['Attack'], items: ['twisted-bow'] }
const goals = [{ skill: 'Attack', currentXp: 0, targetXp: 101_333, methodId: 'global', quests: [] }]

describe('what a plan was made from', () => {
  it('keeps only what exists, and nothing at all as null', () => {
    expect(cleanPicks({ quests: ['dragon-slayer-ii', 'nope', 'dragon-slayer-ii'], skills: ['Cheese'], items: 'twisted-bow' })).toEqual({ quests: ['dragon-slayer-ii'], skills: [], items: [] })
    expect(cleanPicks({ quests: [], skills: [] })).toBe(null)
    expect(picksFromQuery({})).toBe(null)
  })

  it('travels in the plan address and comes back', () => {
    const params = encodePlan({ hoursPerDay: 2, goals, picks })
    expect(decodePlan(Object.fromEntries(params), ['Attack']).picks).toEqual(picks)
    expect(decodePlan(Object.fromEntries(encodePlan({ hoursPerDay: 2, goals })), ['Attack']).picks).toBe(null)
  })

  it('is kept with a saved plan', () => {
    const saved = snapshotPlan({ goals, hoursPerDay: 2, globalStrategy: 'auto-fast', gpValue: 1, picks }, 'Mine')
    expect(validatePlan(saved).plan.picks).toEqual(picks)
    expect(snapshotPlan({ goals, hoursPerDay: 2, globalStrategy: 'auto-fast', gpValue: 1 }, 'Mine', saved).picks).toEqual(picks)
  })
})
