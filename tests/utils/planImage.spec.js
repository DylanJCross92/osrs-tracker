import { recommendedPlans } from '@/utils/recommendedPlans'
import { describe, expect, it } from 'vitest'
import { planFileName, planOverview, exclusionsText, gpStat } from '@/utils/planImage'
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
    expect(planOverview(plan).subtitle).toBe('Maximum efficiency strategy  ·  7 h/day')
    expect(planOverview(plan, { player: 'Zezima' }).subtitle).toBe('Zezima  ·  Maximum efficiency strategy  ·  7 h/day')
  })

  it('draws a big plan as an overview of every skill, and a small one step by step', () => {
    const skills = ['Mining', 'Fishing', 'Woodcutting', 'Smithing', 'Cooking', 'Crafting', 'Fletching', 'Herblore', 'Runecraft', 'Thieving', 'Hunter']
    const o = planOverview({ ...plan, goals: skills.map((s) => goal(s, 1, 40)) })
    expect(o.compact).toBe(true)
    expect(o.rows.map((r) => r.skill)).toEqual(skills)
    expect(o.rows.every((r) => r.main.name)).toBe(true)
    expect(planOverview(plan).compact).toBe(false)
  })

  it('counts the Hitpoints that comes with combat in the XP to gain, without giving it hours', () => {
    const maxed = ['Attack', 'Strength', 'Defence', 'Ranged', 'Mining'].map((s) => goal(s, 1, 99))
    const o = planOverview({ ...plan, goals: maxed })
    const hp = xpAtLevel(99) - xpAtLevel(10)
    expect(o.hitpoints).toEqual({ xp: hp, from: 10, to: 99 })
    expect(o.xp).toBe(5 * xpAtLevel(99) + hp)
    expect(o.goalXp).toBe(o.xp)
    expect(o.hours).toBeCloseTo(o.rows.reduce((n, r) => n + r.hours, 0), 5)
  })

  it('stops the Hitpoints at what the combat goals give, and adds none when the player has it or the plan asks for it', () => {
    const two = [goal('Attack', 1, 50), goal('Mining', 1, 50)]
    expect(planOverview({ ...plan, goals: two }).hitpoints.xp).toBe(Math.round(xpAtLevel(50) / 3))
    expect(planOverview({ ...plan, goals: two }, { hitpointsXp: xpAtLevel(99) }).hitpoints).toBe(null)
    expect(planOverview({ ...plan, goals: [...two, goal('Hitpoints', 10, 50)] }).hitpoints).toBe(null)
    expect(planOverview({ ...plan, goals: [goal('Attack', 1, 99)] }).hitpoints).toBe(null)
  })

  it('names a plan nobody named after the ready-made plan it is, and keeps a name of its own', () => {
    const all = recommendedPlans({}).find((p) => p.id === 'all-99')
    const goals = all.goals.map((g) => ({ ...g, methodId: 'auto-fast' }))
    expect(planOverview({ ...plan, name: 'Shared plan', goals }).title).toBe(all.title)
    expect(planOverview({ ...plan, name: 'Road to max', goals }).title).toBe('Road to max')
    expect(planOverview({ ...plan, name: '', goals: goals.slice(0, 3) }).title).toBe('Training plan')
  })

  it('words the GP total as a cost or a profit, and says what the time leaves out', () => {
    expect(gpStat(-763_300_000)).toMatchObject({ label: 'ESTIMATED NET COST', value: '763.3M GP' })
    expect(gpStat(650_000)).toMatchObject({ label: 'ESTIMATED NET PROFIT', value: '650K GP' })
    expect(gpStat(null)).toBe(null)
    expect(exclusionsText(false)).toBe('Rates are estimates. Time excludes questing, unlocks and money-making.')
    expect(exclusionsText(true)).toBe('Rates are estimates. Time excludes unlocks and money-making.')
    expect(planOverview(plan).countsQuests).toBe(false)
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
