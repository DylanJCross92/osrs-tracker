import { beforeEach, describe, expect, it } from 'vitest'
import { allMethodPages, methodCollections, skillPicks } from '@/data/methodPages'
import { getMethod, methodsForSkill } from '@/data/trainingMethods'
import { eligibility, filterMethods, fasterLater, placeConditions, pickMethods, sortMethods } from '@/utils/trainingGuide'
import { addGoalToPlan, PLANNER_KEY } from '@/utils/addGoalToPlan'

const strength = methodsForSkill('Strength')

describe('what a training page says about a method', () => {
  it('never treats an unconfirmed requirement as met', () => {
    const gemstone = getMethod('strength-gemstone-crab')
    expect(eligibility(gemstone, { levels: { Strength: 1 } }).state).toBe('level')
    expect(eligibility(gemstone, { levels: { Strength: 50 }, confirmations: {} })).toEqual({ state: 'unconfirmed', text: 'Needs Children of the Sun (not confirmed)' })
    expect(eligibility(gemstone, { levels: { Strength: 50 }, confirmations: { 'quest:children-of-the-sun': 'have' } }).state).toBe('open')
    expect(eligibility(gemstone, { levels: { Strength: 50 }, confirmations: { 'quest:children-of-the-sun': 'missing' } }).state).toBe('blocked')
  })

  it('keeps a place\'s own condition apart from the method\'s', () => {
    const crabs = getMethod('strength-crabs')
    expect(placeConditions(crabs)).toEqual(['Ammonite Crabs (Fossil Island) needs Bone Voyage'])
    const page = allMethodPages().find((p) => p.id === 'strength-crabs')
    expect(page.faq.map((f) => f.a).join(' ')).toContain('Some places have their own: Ammonite Crabs (Fossil Island) needs Bone Voyage.')
    expect(page.pros).not.toContain('No quest or item requirements')
  })

  it('says what overtakes it as levels go up, fastest first', () => {
    const later = fasterLater(getMethod('strength-crabs'), strength)
    expect(later[0]).toMatchObject({ level: 30, method: { id: 'strength-gemstone-crab' } })
    expect(later.every((f, i) => !i || f.level >= later[i - 1].level)).toBe(true)
  })

  it('picks, filters and sorts from the catalog', () => {
    expect(pickMethods(strength).map((p) => p.kind)).toEqual(['fastest', 'easy', 'profit'])
    expect(pickMethods(strength, { iron: true }).map((p) => p.kind)).toEqual(['fastest', 'easy'])
    expect(pickMethods(strength, { level: 10 }).every((p) => p.method.minLevel <= 10)).toBe(true)
    expect(filterMethods(strength, { effort: 'AFK', level: 45 }).every((m) => m.intensity === 'AFK' && m.minLevel <= 45)).toBe(true)
    expect(filterMethods(strength, { gp: 'profit' }).every((m) => m.gpPerHour > 0)).toBe(true)
    const byXp = sortMethods(strength, 'xp', -1)
    expect(byXp[0].xpPerHour).toBeGreaterThanOrEqual(byXp.at(-1).xpPerHour)
    expect(skillPicks('Strength')[0].path).toMatch(/^\/methods\/strength\//)
    expect(methodCollections().map((c) => c.id)).toEqual(['afk', 'fastest', 'money', 'ironman'])
    expect(methodCollections().every((c) => c.rows.length > 3)).toBe(true)
  })
})

describe('taking a goal from a training page into the planner', () => {
  beforeEach(() => localStorage.clear())
  const draft = () => JSON.parse(localStorage.getItem(PLANNER_KEY))
  const goal = (skill, methodId) => ({ skill, currentXp: 0, targetXp: 13_034_431, methodId })

  it('adds to the draft and replaces only that skill', () => {
    expect(addGoalToPlan({ goal: goal('Attack', 'attack-crabs'), username: 'Zezima' })).toBe('/planner/new')
    addGoalToPlan({ goal: goal('Strength', 'strength-crabs'), username: 'zezima' })
    addGoalToPlan({ goal: goal('Attack', 'attack-sand-crabs') })
    expect(draft().username).toBe('zezima')
    expect(draft().goals.map((g) => g.methodId)).toEqual(['strength-crabs', 'attack-sand-crabs'])
  })

  it('does not mix one player\'s goals with another\'s', () => {
    addGoalToPlan({ goal: goal('Attack', 'attack-crabs'), username: 'Zezima' })
    addGoalToPlan({ goal: goal('Strength', 'strength-crabs'), username: 'Drip' })
    expect(draft().username).toBe('Drip')
    expect(draft().goals.map((g) => g.skill)).toEqual(['Strength'])
  })
})
