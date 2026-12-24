import { describe, expect, it } from 'vitest'
import { AUTO_FAST, cleanCustomMethod, cleanOverrides, decodePlan, encodePlan, overrideToken, parseOverrideToken, planGoal, setOverrideRange, xpAtLevel } from '@/utils/planner'
import { snapshotPlan, planFingerprint } from '@/utils/plannerTools'
import { copyGoalLink } from '@/utils/goalPath'
import { SKILL_NAMES } from '@/utils/osrsSkills'

// A method of the player's own: a name, xp an hour and (if known) gp an hour, for a whole skill or for a set of levels.
const base = { skill: 'Mining', currentXp: xpAtLevel(1), targetXp: xpAtLevel(60), methodId: AUTO_FAST, customXpPerHour: 0, quests: [] }
const mine = { name: 'My iron spot', xpPerHour: 45_000, gpPerHour: -20_000 }

describe('cleanCustomMethod', () => {
  it('keeps a usable method and tidies each part', () => {
    expect(cleanCustomMethod({ name: '  Blast   mining!! ', xpPerHour: 52_000.7, gpPerHour: '120000' })).toEqual({ name: 'Blast mining', xpPerHour: 52_000, gpPerHour: 120_000 })
  })
  it('allows a cost, and no gp at all', () => {
    expect(cleanCustomMethod({ xpPerHour: 1000, gpPerHour: -150_000 }).gpPerHour).toBe(-150_000)
    expect(cleanCustomMethod({ xpPerHour: 1000, gpPerHour: null }).gpPerHour).toBeNull()
    expect(cleanCustomMethod({ xpPerHour: 1000, gpPerHour: '' }).gpPerHour).toBeNull()
  })
  it('has nothing to use without xp an hour in range', () => {
    for (const xpPerHour of [0, -5, null, undefined, 'x', 10_000_001]) expect(cleanCustomMethod({ name: 'a', xpPerHour })).toBeNull()
  })
  it('keeps a name to 30 safe characters, with nothing that would break a link', () => {
    const c = cleanCustomMethod({ name: 'a.b:c~d,e_f<script>' + 'x'.repeat(50), xpPerHour: 5 })
    expect(c.name).toMatch(/^[A-Za-z0-9 '&()+-]{1,30}$/)
    expect(c.name.startsWith('abcdefscript')).toBe(true)
  })
})

describe('own-method overrides', () => {
  it('are cleaned with their figures, and dropped without usable xp', () => {
    const list = cleanOverrides([{ fromLevel: 10, toLevel: 20, methodId: 'custom', ...mine }, { fromLevel: 20, toLevel: 30, methodId: 'custom', name: 'no rate' }])
    expect(list).toEqual([{ fromLevel: 10, toLevel: 20, methodId: 'custom', ...mine }])
  })
  it('replace a catalog choice for those levels, and are trimmed like any other', () => {
    let list = setOverrideRange([], 10, 30, 'mining-iron')
    list = setOverrideRange(list, 15, 20, 'custom', mine)
    expect(list.map((o) => [o.fromLevel, o.toLevel, o.methodId])).toEqual([[10, 15, 'mining-iron'], [15, 20, 'custom'], [20, 30, 'mining-iron']])
    expect(list[1]).toMatchObject(mine)
  })
  it('join up only when the figures are the same', () => {
    const same = setOverrideRange(setOverrideRange([], 10, 20, 'custom', mine), 20, 30, 'custom', mine)
    expect(same).toHaveLength(1)
    expect(same[0]).toMatchObject({ fromLevel: 10, toLevel: 30 })
    const other = setOverrideRange(setOverrideRange([], 10, 20, 'custom', mine), 20, 30, 'custom', { ...mine, xpPerHour: 60_000 })
    expect(other).toHaveLength(2)
  })
  it('are cleared by a null method, and ignored when the figures are not usable', () => {
    expect(setOverrideRange(setOverrideRange([], 10, 20, 'custom', mine), 10, 20, null)).toEqual([])
    expect(setOverrideRange([], 10, 20, 'custom', { name: 'x' })).toEqual([])
  })
})

describe('a plan with an own method for some levels', () => {
  const overrides = [{ fromLevel: 20, toLevel: 40, methodId: 'custom', name: 'My iron spot', xpPerHour: 40_000, gpPerHour: 25_000 }]
  const plan = planGoal({ ...base, overrides })
  const step = plan.segments.find((s) => s.method?.custom)

  it('uses it for those levels under its own name, as a pick of the player', () => {
    expect(step).toBeTruthy()
    expect(step.method.name).toBe('My iron spot')
    expect([step.startLevel, step.endLevel]).toEqual([20, 40])
    expect(step.kind).toBe('manual')
  })
  it('works out the time and gp from its figures', () => {
    const xp = xpAtLevel(40) - xpAtLevel(20)
    expect(step.hours).toBeCloseTo(xp / 40_000, 5)
    expect(step.netGp).toBe(Math.round((xp / 40_000) * 25_000))
  })
  it('leaves the planner to fill the levels around it', () => {
    expect(plan.segments[0].startLevel).toBe(1)
    expect(plan.segments.at(-1).endLevel).toBe(60)
    expect(plan.segments.filter((s) => !s.method)).toHaveLength(0)
  })
  it('calls it "Custom rate" when it has no name', () => {
    const unnamed = planGoal({ ...base, overrides: [{ ...overrides[0], name: '' }] })
    expect(unnamed.segments.find((s) => s.method?.custom).method.name).toBe('Custom rate')
  })
})

describe('an own method for a whole skill', () => {
  const goal = { ...base, methodId: 'custom', customXpPerHour: 30_000, customGpPerHour: -5_000, customName: 'Dragon pickaxe grind' }
  it('shows its name and gp', () => {
    const plan = planGoal(goal)
    expect(plan.segments[0].method.name).toBe('Dragon pickaxe grind')
    expect(plan.netGp).toBeLessThan(0)
  })
  it('is still "Custom rate" with no name and no gp, as before', () => {
    const plan = planGoal({ ...base, methodId: 'custom', customXpPerHour: 30_000 })
    expect(plan.segments[0].method.name).toBe('Custom rate')
    expect(plan.netGp).toBeNull()
  })
})

describe('plan links', () => {
  const sendAndRead = (goals) => {
    const q = Object.fromEntries(encodePlan({ username: '', hoursPerDay: 2, goals, strategy: AUTO_FAST, gpValue: 2_000_000, budget: null, statsAt: null }).entries())
    return decodePlan(q, SKILL_NAMES).goals
  }
  it('write a range token that reads back to the same figures', () => {
    const o = { fromLevel: 20, toLevel: 40, methodId: 'custom', name: "Dad's spot (AFK)", xpPerHour: 40_000, gpPerHour: -25_000 }
    expect(cleanOverrides([parseOverrideToken(overrideToken(o))])).toEqual([o])
    expect(parseOverrideToken('10:20:mining-iron')).toEqual({ fromLevel: '10', toLevel: '20', methodId: 'mining-iron' })
  })
  it('carry an own-method range through a link', () => {
    const o = { fromLevel: 20, toLevel: 40, methodId: 'custom', name: 'My iron spot', xpPerHour: 40_000, gpPerHour: null }
    const back = sendAndRead([{ ...base, overrides: [o, { fromLevel: 40, toLevel: 50, methodId: 'mining-iron' }] }])
    expect(back[0].overrides[0]).toEqual(o)
    expect(back[0].overrides).toHaveLength(2)
  })
  it('carry a whole-skill own method with its name and gp', () => {
    const [g] = sendAndRead([{ ...base, methodId: 'custom', customXpPerHour: 30_000, customGpPerHour: -5_000, customName: 'Dragon pickaxe grind' }])
    expect([g.methodId, g.customXpPerHour, g.customGpPerHour, g.customName]).toEqual(['custom', 30_000, -5_000, 'Dragon pickaxe grind'])
  })
  it('still read a link that has only the old fields', () => {
    const [g] = decodePlan({ g: 'Mining~0~13034431~custom~30000~~' }, SKILL_NAMES).goals
    expect(g).toMatchObject({ methodId: 'custom', customXpPerHour: 30_000, overrides: [] })
    expect(g.customName).toBeUndefined()
    expect(g.customGpPerHour).toBeUndefined()
  })
  it('add nothing for a goal that is not custom', () => {
    const q = encodePlan({ username: '', hoursPerDay: 2, goals: [{ ...base, customGpPerHour: 5, customName: 'old' }], strategy: AUTO_FAST, gpValue: 2_000_000, budget: null, statsAt: null }).get('g')
    expect(q.split('~').length).toBeLessThanOrEqual(4 + 0)
  })
})

describe('saved plans', () => {
  const state = (goal) => ({ hoursPerDay: 2, globalStrategy: AUTO_FAST, gpValue: 2_000_000, goals: [goal] })
  it('keep an own method and its figures', () => {
    const snap = snapshotPlan(state({ ...base, methodId: 'custom', customXpPerHour: 30_000, customGpPerHour: 100, customName: 'Mine', overrides: [] }))
    expect(snap.goals[0]).toMatchObject({ customXpPerHour: 30_000, customGpPerHour: 100, customName: 'Mine' })
    const withRange = snapshotPlan(state({ ...base, overrides: [{ fromLevel: 20, toLevel: 40, methodId: 'custom', ...mine }] }))
    expect(withRange.goals[0].overrides[0]).toMatchObject(mine)
  })
  it('count a changed figure as a change', () => {
    const a = planFingerprint(state({ ...base, overrides: [{ fromLevel: 20, toLevel: 40, methodId: 'custom', ...mine }] }))
    const b = planFingerprint(state({ ...base, overrides: [{ fromLevel: 20, toLevel: 40, methodId: 'custom', ...mine, xpPerHour: 46_000 }] }))
    expect(a).not.toBe(b)
    const c = planFingerprint(state({ ...base, methodId: 'custom', customXpPerHour: 30_000, customGpPerHour: 1 }))
    const d = planFingerprint(state({ ...base, methodId: 'custom', customXpPerHour: 30_000, customGpPerHour: 2 }))
    expect(c).not.toBe(d)
  })
})

describe('the link that copies a profile goal', () => {
  it("never carries the owner's own rates", () => {
    const path = { skill: 'Mining', targetXp: xpAtLevel(60), plan: {}, saved: { methodId: 'global', overrides: [{ fromLevel: 20, toLevel: 40, methodId: 'custom', ...mine }, { fromLevel: 40, toLevel: 50, methodId: 'mining-iron' }] } }
    const { query } = copyGoalLink(path, { own: true })
    expect(query.copy).not.toContain('custom')
    expect(query.copy).toContain('40:50:mining-iron')
  })
})
