import { describe, it, expect } from 'vitest'
import { copyGoalLink, goalMilestones, goalRoute } from '@/utils/goalPath'
import { decodePlan } from '@/utils/planner'
import { headerGoalView } from '@/utils/headerGoal'
import { xpAtLevel } from '@/utils/xpLevels'

const now = new Date('2026-12-12T12:00:00Z').getTime()
const daysAgo = (d) => new Date(now - d * 86_400_000).toISOString()
const goals = [
  { skill: 'Mining', currentXp: xpAtLevel(60), targetXp: xpAtLevel(99), methodId: 'custom', customXpPerHour: 50_000, quests: [] },
  { skill: 'Fishing', currentXp: xpAtLevel(76), targetXp: xpAtLevel(90), methodId: 'global', customXpPerHour: 0, quests: [] },
]
const latest = { skills: { Mining: { xp: xpAtLevel(88), level: 88 }, Fishing: { xp: xpAtLevel(80), level: 80 } } }
const viewOf = (showFull) => {
  const shown = [{ planId: 'a', isGoal: true, showFull, updatedAt: daysAgo(20), snapshot: { plan: { hoursPerDay: 2, globalStrategy: 'auto-fast', gpValue: 2_000_000, statsAt: daysAgo(20), goals } } }]
  return headerGoalView({ plan: { planId: 'a', name: 'My plan', percent: 60 }, shown, latest, history: [] }, now)
}

describe('the road to the goal in the profile header', () => {
  it('follows the plan from where the player is, and says what comes next', () => {
    const { own, route, next } = goalRoute(viewOf(true).path, { latest })
    expect(own).toBe(true)
    expect(route.segments[0]).toMatchObject({ startLevel: 88, endLevel: 99 })
    expect(route.segments[0].method.name).toBe('Custom rate')
    expect(next).toEqual([expect.objectContaining({ skill: 'Fishing', from: 80, to: 90 })])
  })

  it('keeps what the plan had them train on the way up, from where it started to where they are', () => {
    const { past } = goalRoute(viewOf(true).path, { latest })
    expect(past).toEqual([expect.objectContaining({ startLevel: 60, endLevel: 88 })])
    expect(goalRoute(viewOf(false).path, { latest }).past).toEqual([])
  })

  it('keeps a plan that is not shown in full to its owner: others get the fastest route', () => {
    const path = viewOf(false).path
    expect(goalRoute(path, { latest, isOwner: true }).own).toBe(true)
    const seen = goalRoute(path, { latest })
    expect(seen.own).toBe(false)
    expect(seen.next).toEqual([])
    expect(seen.route.segments.length).toBeGreaterThan(0)
    expect(seen.route.segments.map((s) => s.method?.name)).not.toContain('Custom rate')
  })

  it('dates the levels passed on the way, leaving out those reached before tracking began', () => {
    const at = (d, level) => ({ capturedAt: daysAgo(d), skills: { Mining: { xp: xpAtLevel(level) } } })
    const history = [at(9, 72), at(8, 80), at(5, 86), at(1, 88)]
    const path = { skill: 'Mining', startXp: xpAtLevel(10), currentXp: xpAtLevel(88), targetXp: xpAtLevel(99) }
    expect(goalMilestones(path, { history })).toEqual([
      { level: 80, at: daysAgo(8) },
      { level: 85, at: daysAgo(5) },
      { level: 88, at: daysAgo(1) },
    ])
    expect(goalMilestones(path, {})).toEqual([])
    // Only the latest five, when there are more.
    const long = [1, 25, 35, 45, 55, 65, 75, 88].map((level, i) => at(9 - i, level))
    expect(goalMilestones(path, { history: long }).map((m) => m.level)).toEqual([60, 70, 80, 85, 88])
  })

  it('makes a planner link that copies the goal, with the plan methods only when they can be seen', () => {
    const path = viewOf(true).path
    const seen = copyGoalLink({ ...path, saved: { ...path.saved, methodId: 'mining-motherlode' } }, { own: true, by: 'Zezima' })
    expect(seen.name).toBe('plannerNew')
    expect(seen.query.by).toBe('Zezima')
    expect(decodePlan({ g: seen.query.copy }, ['Mining']).goals[0]).toMatchObject({ skill: 'Mining', targetXp: xpAtLevel(99), methodId: 'mining-motherlode' })
    // A rate of their own stays theirs, and so does everything when the plan is not shown.
    expect(copyGoalLink(path, { own: true }).query.copy.split('~')[3]).toBe('global')
    const hidden = copyGoalLink({ ...path, saved: { ...path.saved, methodId: 'mining-motherlode' } }, { own: false })
    expect(hidden.query.copy.split('~')[3]).toBe('global')
    expect(hidden.query.s).toBeUndefined()
  })

  it('works out a goal that has no plan', () => {
    const tracked = { id: 1, skill: 'Fishing', title: '90 Fishing', pinned: true, reached: false, startXp: xpAtLevel(76), currentXp: xpAtLevel(84), targetXp: xpAtLevel(90) }
    const { route } = goalRoute(headerGoalView({ goals: [tracked] }, now).path, {})
    expect(route.remainingXp).toBe(xpAtLevel(90) - xpAtLevel(84))
    expect(route.segments.at(-1).endLevel).toBe(90)
  })
})
