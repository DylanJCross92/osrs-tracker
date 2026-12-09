import { describe, expect, it } from 'vitest'
import { planFileName, planOverview } from '@/utils/planImage'
import { xpAtLevel } from '@/utils/xpLevels'
import { planGoal } from '@/utils/planner'
import { resolveGoal } from '@/utils/plannerTools'

const goal = (skill, from, to, methodId = 'auto-fast') => ({ skill, currentXp: xpAtLevel(from), targetXp: xpAtLevel(to), methodId, quests: [] })
const plan = { name: '99 Mining Plan', hoursPerDay: 7, globalStrategy: 'auto-fast', gpValue: 2_000_000, goals: [goal('Mining', 84, 99), goal('Fishing', 1, 50)] }

describe('the plan picture', () => {
  it('works out the plan from the planner and lists each goal', () => {
    const o = planOverview(plan)
    expect(o.title).toBe('99 Mining Plan')
    expect(o.rows.map((r) => r.skill)).toEqual(['Mining', 'Fishing'])
    expect(o.rows[0].from).toBe(84)
    expect(o.rows[0].to).toBe(99)
    expect(o.rows.every((r) => r.hours > 0 && r.xp > 0 && r.steps.length > 0)).toBe(true)
    expect(o.rows[0].steps[0]).toMatchObject({ levels: expect.stringMatching(/→/), name: expect.any(String) })
    expect(o.days).toBeGreaterThan(0)
    expect(o.xp).toBeCloseTo(o.rows.reduce((n, r) => n + r.xp, 0))
  })

  it('names the player only when asked, and the strategy and hours', () => {
    expect(planOverview(plan).subtitle).toBe('Fastest strategy  ·  7 h/day')
    expect(planOverview(plan, { player: 'Zezima' }).subtitle).toBe('Zezima  ·  Fastest strategy  ·  7 h/day')
  })

  it('leaves goals off past a limit, and says how many', () => {
    const many = { ...plan, goals: ['Mining', 'Fishing', 'Woodcutting', 'Smithing', 'Cooking', 'Crafting', 'Fletching', 'Herblore', 'Runecraft', 'Thieving', 'Hunter'].map((s) => goal(s, 1, 40)) }
    const o = planOverview(many)
    expect(o.rows).toHaveLength(6)
    expect(o.more).toBe(5)
  })

  it('says what the page says: from where the player is now, with the XP left and the methods still to use', () => {
    // The saved goal starts at level 10, but the player is at 84 and trains Motherlode only: the picture shows that, not the old start.
    const saved = { ...plan, goals: [goal('Mining', 10, 99, 'mining-motherlode')] }
    const livePlan = planGoal(resolveGoal(goal('Mining', 84, 99, 'mining-motherlode'), 'auto-fast', 2_000_000))
    const o = planOverview(saved, { live: { plans: [livePlan] } })
    expect(o.rows[0].from).toBe(84)
    expect(o.rows[0].xp).toBe(livePlan.remainingXp)
    expect(o.rows[0].steps.map((s) => s.name)).toEqual(livePlan.segments.map((s) => s.method.name))
    expect(o.rows[0].steps.every((s) => s.name === 'Motherlode Mine' || /Motherlode/.test(s.name))).toBe(true)
    expect(o.xp).toBe(livePlan.remainingXp)
    // ...and still says where the goal began and how far it has got.
    expect(o.rows[0].start).toBe(10)
    expect(o.rows[0].goalXp).toBe(goal('Mining', 10, 99).targetXp - goal('Mining', 10, 99).currentXp)
    expect(o.rows[0].gained).toBe(o.rows[0].goalXp - livePlan.remainingXp)
    expect(o.pct).toBeCloseTo(o.gained / o.goalXp)
  })

  it('carries the player picture only when it is given', () => {
    const avatar = { url: '', art: { palette: { bg1: '#000', bg2: '#111', fg: '#fff' }, cells: [{ x: 1, y: 1, o: 1 }] } }
    expect(planOverview(plan).avatar).toBeNull()
    expect(planOverview(plan, { avatar }).avatar).toBe(avatar)
  })

  it('names the file after the plan', () => {
    expect(planFileName('99 Mining Plan!')).toBe('tickgains-99-mining-plan-overview.png')
  })
})
