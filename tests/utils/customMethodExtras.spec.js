import { describe, expect, it } from 'vitest'
import { SKILL_NAMES } from '@/utils/osrsSkills'
import { AUTO_FAST, cleanCustomMethod, customMethod, decodePlan, encodePlan, goalCustomFields, overrideToken, parseOverrideToken, planGoal, setOverrideRange } from '@/utils/planner'
import { asMethod, saveMethod } from '@/utils/customMethods'

// Effort, the level a method needs, and a short note: the same things the catalog's methods show.
describe('custom method extras', () => {
  it('keeps only sensible effort, level and note', () => {
    expect(cleanCustomMethod({ name: 'x', xpPerHour: 5000, intensity: 'afk', minLevel: 40, note: 'Near <b>bank</b>' })).toEqual({ name: 'x', xpPerHour: 5000, gpPerHour: null, intensity: 'AFK', minLevel: 40, note: 'Near bbankb' })
    expect(cleanCustomMethod({ xpPerHour: 5000, intensity: 'extreme', minLevel: 1 })).toEqual({ name: '', xpPerHour: 5000, gpPerHour: null })
    expect(cleanCustomMethod({ xpPerHour: 5000, minLevel: 120 })).not.toHaveProperty('minLevel')
  })

  it('shows up like a catalog method: effort, level and description', () => {
    expect(customMethod({ name: 'Dense', xpPerHour: 60000, intensity: 'High', minLevel: 38, note: 'Needs a quest' })).toMatchObject({ custom: true, intensity: 'High', minLevel: 38, description: 'Needs a quest' })
  })

  it('goes through a plan link, for a range and for a whole skill', () => {
    const ranges = setOverrideRange([], 20, 40, 'custom', { name: 'Spot', xpPerHour: 45000, gpPerHour: -100, intensity: 'Low', minLevel: 30, note: 'By the bank' })
    expect(parseOverrideToken(overrideToken(ranges[0]))).toMatchObject({ methodId: 'custom', intensity: 'Low', minLevel: '30', note: 'By the bank' })
    const goals = [{ skill: 'Mining', currentXp: 0, targetXp: 500000, methodId: 'custom', customXpPerHour: 52000, customName: 'Blast', customIntensity: 'AFK', customMinLevel: 43, customNote: 'Near the mine', overrides: ranges, quests: [] }]
    const back = decodePlan(Object.fromEntries(encodePlan({ username: '', hoursPerDay: 2, goals, strategy: AUTO_FAST, gpValue: 2_000_000, budget: null, statsAt: null }).entries()), SKILL_NAMES).goals
    expect(goalCustomFields(back[0])).toEqual({ customName: 'Blast', customIntensity: 'AFK', customMinLevel: 43, customNote: 'Near the mine' })
    expect(back[0].overrides[0]).toMatchObject({ intensity: 'Low', minLevel: 30, note: 'By the bank' })
  })

  it('carries onto the plan step', () => {
    const plan = planGoal({ skill: 'Mining', currentXp: 0, targetXp: 500000, methodId: 'custom', customXpPerHour: 52000, customIntensity: 'AFK', customMinLevel: 43, quests: [], overrides: [] })
    expect(plan.segments.find((s) => s.method?.custom).method).toMatchObject({ intensity: 'AFK', minLevel: 43 })
  })

  it('is a row in the method list', () => {
    const list = saveMethod([], 'Mining', { name: 'Dense', xpPerHour: 60000, intensity: 'High', minLevel: 38, note: 'Quest' }, { id: 'm1', now: '2026-12-23T00:00:00Z' })
    expect(asMethod(list[0])).toMatchObject({ id: 'custom-m1', minLevel: 38, intensity: 'High', description: 'Quest', custom: true })
  })

  it('starts at the level it needs: the planner fills in the levels before it', () => {
    const base = { skill: 'Mining', currentXp: 0, targetXp: 13_034_431, quests: [] }
    const whole = planGoal({ ...base, methodId: 'custom', customXpPerHour: 100000, customName: 'Mine', customMinLevel: 80, overrides: [] })
    const mine = whole.segments.find((s) => s.method?.custom)
    expect(mine.startLevel).toBe(80)
    expect(whole.segments[0].method.custom).toBeFalsy()
    const range = planGoal({ ...base, methodId: AUTO_FAST, overrides: setOverrideRange([], 20, 99, 'custom', { name: 'Mine', xpPerHour: 100000, minLevel: 80 }) })
    expect(range.segments.find((s) => s.method?.custom).startLevel).toBe(80)
    expect(range.segments.some((s) => s.method?.custom && s.startLevel < 80)).toBe(false)
  })
})
