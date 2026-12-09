import { describe, it, expect } from 'vitest'
import { GUIDES, guideBySlug } from '@/data/guides'
import { getMethod } from '@/data/trainingMethods'
import { spotViews } from '@/utils/guides'
import { activeGoal, countStates, groupOf, hubSummary, nextUnlock, planHref, plannedMethod, recommendFor } from '@/utils/guideHub'
import { decodePlan } from '@/utils/planner'

const mining = guideBySlug('mining')
const farming = guideBySlug('farming')
const at = (levels, confirmations = {}) => ({ levels, confirmations })

describe('the guides page: what it says about a player', () => {
  it('counts spots by what the player can do, and a farming place needs a plantable level', () => {
    const low = countStates(spotViews(farming, at({ Farming: 1 })))
    const high = countStates(spotViews(farming, at({ Farming: 70 })))
    expect(low.total).toBe(farming.spots.length)
    expect(low.open).toBeLessThan(high.open)
    expect(low.open + low.unconfirmed + low.locked).toBe(low.total)
  })

  it('recommends nothing without a level, and the fastest open way with one', () => {
    expect(recommendFor(mining, at({}))).toBeNull()
    const r = recommendFor(mining, at({ Mining: 60 }))
    expect(r.method.skill).toBe('Mining')
    expect(r.facts.some((f) => /XP\/hr/.test(f))).toBe(true)
    expect(r.why).toMatch(/level 60/)
  })

  it('recommends a run for a guide with runs', () => {
    const r = recommendFor(farming, at({ Farming: 60 }))
    expect(r.method).toBeNull()
    expect(r.facts[0]).toMatch(/stops/)
  })

  it('names the nearest unlock, by levels away', () => {
    const views = spotViews(mining, at({ Mining: 55 }))
    const next = nextUnlock(views, at({ Mining: 55 }))
    if (next) {
      expect(next.needs.length).toBeGreaterThan(0)
      if (next.levelsAway != null) expect(next.levelsAway).toBeGreaterThan(0)
    }
    // Nothing locked, nothing to name.
    expect(nextUnlock([], at({}))).toBeNull()
  })

  it('summarises every guide and groups the skills', () => {
    const sums = hubSummary(GUIDES, at({ Mining: 60 }))
    expect(sums).toHaveLength(GUIDES.length)
    expect(sums.find((s) => s.guide.slug === 'mining').level).toBe(60)
    expect(sums.find((s) => s.guide.slug === 'agility').level).toBeNull()
    expect(groupOf('Mining')).toBe('Gathering')
    expect(groupOf('Agility')).toBe('Other')
  })

  it('finds the skill of the first unfinished goal that has a guide', () => {
    const plans = [
      { name: 'A', goals: [{ skill: 'Attack', currentXp: 0, targetXp: 100 }] },
      { name: 'B', goals: [{ skill: 'Mining', currentXp: 100, targetXp: 100 }, { skill: 'Fishing', currentXp: 5, targetXp: 90 }] },
    ]
    expect(activeGoal(plans, GUIDES)).toEqual({ skill: 'Fishing', planName: 'B' })
    expect(activeGoal([], GUIDES)).toBeNull()
  })

  it('opens the planner on a method from the player level, and not at all once past it', () => {
    const m = getMethod('mining-iron')
    const href = planHref(m, { level: 30, username: 'Zezima' })
    expect(href.startsWith('/planner/new?')).toBe(true)
    const q = Object.fromEntries(new URLSearchParams(href.split('?')[1]))
    const [goal] = decodePlan(q, ['Mining']).goals
    expect(goal.skill).toBe('Mining')
    expect(goal.methodId).toBe('mining-iron')
    expect(q.u).toBe('Zezima')
    expect(planHref(m, { level: 99 })).toBe('')
  })

  it("uses the method the player's own plan trains with at their level, and offers another place too", () => {
    const plans = [{ name: 'Mining plan', globalStrategy: 'auto-fast', gpValue: 2000000, goals: [{ skill: 'Mining', currentXp: 0, targetXp: 13034431, methodId: 'mining-motherlode', quests: [] }] }]
    const r = recommendFor(mining, at({ Mining: 60 }), plans)
    expect(r.source).toBe('plan')
    expect(r.method.id).toBe('mining-motherlode')
    expect(r.planName).toBe('Mining plan')
    expect(r.secondary).toBeTruthy()
    expect(r.secondary.spotId).not.toBe(r.spotId)
    // No plan for the skill, or a finished one: the fastest way open to them.
    expect(recommendFor(mining, at({ Mining: 60 }), []).source).toBe('best')
    expect(plannedMethod([{ ...plans[0], goals: [{ ...plans[0].goals[0], targetXp: 100 }] }], 'Mining', 60)).toBeNull()
  })
})
