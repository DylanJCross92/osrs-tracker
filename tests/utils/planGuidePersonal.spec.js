import { describe, expect, it } from 'vitest'
import { GUIDE_DEFS, buildPlanGuide, buildPlayerPlan, guideDef, planHref } from '@/data/planGuides'
import { buildXpTable } from '@/data/xpTable'
import { SKILL_NAMES } from '@/utils/osrsSkills'
import { xpAtLevel } from '@/utils/planner'

const stats = (level, extra = {}) => Object.fromEntries(SKILL_NAMES.map((s) => [s, { xp: xpAtLevel(extra[s] ?? level) }]))

describe('a plan guide worked out for a player', () => {
  const def = guideDef('all-70s')
  const base = buildPlanGuide(def)

  it('lists the methods of each skill, linked to their pages', () => {
    const paths = base.skills.flatMap((s) => s.methods.map((m) => m.path)).filter(Boolean)
    expect(base.skills.every((s) => s.methods.length)).toBe(true)
    expect(paths.length).toBeGreaterThan(20)
    expect(paths.every((p) => p.startsWith('/methods/'))).toBe(true)
    expect(base.pace.map((p) => p.hoursPerDay)).toEqual([1, 2, 3, 4, 6])
  })

  it('counts only what is left and says which skills are already there', () => {
    const mine = buildPlayerPlan(def, base, { skills: stats(50, { Attack: 80, Cooking: 99 }) })
    expect(mine.done).toBe(false)
    expect(mine.finished).toEqual(expect.arrayContaining(['Attack', 'Cooking']))
    expect(mine.skills.map((s) => s.skill)).not.toContain('Attack')
    expect(mine.totalXp).toBeLessThan(base.totalXp)
    expect(mine.percent).toBeGreaterThan(0)
    expect(mine.percent).toBeLessThan(100)
  })

  it('says a finished plan is finished', () => {
    const mine = buildPlayerPlan(def, base, { skills: stats(99) })
    expect(mine).toMatchObject({ done: true, percent: 100, totalXp: 0, skills: [] })
  })

  it('opens in the planner with the player\'s name, or as a plan to adopt without one', () => {
    expect(base.plannerHref).toContain('from=share')
    expect(base.plannerHref).not.toContain('u=')
    const href = planHref(base.goals, { username: 'Zezima', hoursPerDay: 3 })
    expect(href).toContain('u=Zezima')
    expect(href).toContain('h=3')
    expect(href).not.toContain('from=share')
  })

  it('builds every guide', () => {
    expect(GUIDE_DEFS.map(buildPlanGuide).every(Boolean)).toBe(true)
  })
})

describe('the XP table', () => {
  it('names the key levels and every skill calculator', () => {
    const page = buildXpTable()
    expect(page.keys.map((k) => k.level)).toEqual([50, 92, 99, 126])
    expect(page.calculators).toContainEqual({ name: 'Attack', path: '/calculators/attack' })
    expect(page.calculators.length).toBeGreaterThanOrEqual(23)
  })
})
