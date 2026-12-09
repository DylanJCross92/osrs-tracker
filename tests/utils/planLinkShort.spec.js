import { describe, it, expect } from 'vitest'
import { decodePlan, encodePlan, planQuery } from '@/utils/planner'
import { parsePlanLink } from '../../server/src/utils/planLink.js'
import { SKILL_NAMES } from '@/utils/osrsSkills'

const goals = [{ skill: 'Smithing', currentXp: 17423, targetXp: 13034431, methodId: 'global', customXpPerHour: 0, quests: [], overrides: [] }]

describe('shorter plan links', () => {
  it('writes ~ , and : as they are, and drops the empty fields at the end of a goal', () => {
    const q = planQuery(encodePlan({ hoursPerDay: 7, goals }))
    expect(q).toContain('g=Smithing~17423~13034431~global')
    expect(q).not.toMatch(/%7E|~~/i)
  })

  it('opens the same plan from the short form as from the long one', () => {
    const params = encodePlan({ hoursPerDay: 7, goals })
    const short = Object.fromEntries(new URLSearchParams(planQuery(params)))
    const long = Object.fromEntries(new URLSearchParams(params.toString().replace(/g=[^&]*/, 'g=' + encodeURIComponent('Smithing~17423~13034431~global~~~'))))
    expect(decodePlan(short, SKILL_NAMES).goals).toEqual(decodePlan(long, SKILL_NAMES).goals)
    expect(parsePlanLink(short).goals).toEqual(parsePlanLink(long).goals)
  })

  it('keeps the fields that are set, even with empty ones before them', () => {
    const q = planQuery(encodePlan({ hoursPerDay: 2, goals: [{ ...goals[0], quests: [], overrides: [{ fromLevel: 1, toLevel: 50, methodId: 'smithing-cannonballs' }] }] }))
    expect(q).toMatch(/g=Smithing~17423~13034431~global~~~/)
  })
})
