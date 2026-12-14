import { describe, expect, it } from 'vitest'
import { levelsBetween, planLevels, planNext } from '@/utils/planNext'
import { buildTimeline, daysToXp } from '@/utils/plannerTools'
import { AUTO_FAST, planGoal, xpAtLevel } from '@/utils/planner'

const goal = (skill, from, to) => ({ skill, currentXp: xpAtLevel(from), targetXp: xpAtLevel(to), methodId: AUTO_FAST, quests: [] })
const build = (goals, hpd = 4) => {
  const plans = goals.map((g) => planGoal(g))
  const timeline = buildTimeline(goals, plans, hpd)
  return { plans, levels: planLevels(goals, plans, timeline, hpd), items: planNext(goals, plans, timeline, hpd) }
}

describe('planLevels', () => {
  it('dates every level still to reach, in order, one skill after another', () => {
    const { levels } = build([goal('Mining', 89, 99), goal('Fishing', 97, 99)])
    expect(levels.map((r) => r.key)).toEqual([...Array.from({ length: 10 }, (_, n) => `Mining:${90 + n}`), 'Fishing:98', 'Fishing:99'])
    expect(levels.every((r, n) => !n || levels[n - 1].etaDays <= r.etaDays)).toBe(true)
    expect(levels.filter((r) => r.significant).map((r) => r.key)).toEqual(['Mining:90', 'Mining:92', 'Mining:95', 'Mining:99', 'Fishing:99'])
  })

  it('agrees with the dates of the timeline', () => {
    const { levels, items } = build([goal('Mining', 60, 99)])
    for (const item of items) expect(levels.find((r) => r.key === `${item.skill}:${item.level}`).etaDays).toBeCloseTo(item.etaDays, 6)
  })

  it('dates farming runs by the calendar, not the little time they are played', () => {
    const { plans, levels, items } = build([goal('Farming', 1, 99)])
    const last = levels[levels.length - 1]
    expect(last.etaDays).toBeGreaterThan(30)
    expect(items.find((i) => i.kind === 'goal').etaDays).toBeCloseTo(last.etaDays, 6)
    expect(daysToXp(plans[0], xpAtLevel(50), 4)).toBeLessThan(last.etaDays)
  })

  it('sorts the levels into the gaps of the timeline and leaves out the ones it shows', () => {
    const rows = [1, 2, 3, 4, 5].map((n) => ({ key: `Mining:${n}`, skill: 'Mining', level: n, etaDays: n }))
    const item = (level) => ({ key: `goal:${level}`, skill: 'Mining', level, etaDays: level })
    // Two stops, the second with two things on the same day.
    const { before, after } = levelsBetween(rows, [{ items: [item(2)] }, { items: [item(3.5), item(4.5)] }])
    const levels = (list) => list.map((r) => r.level)
    expect(levels(before['goal:2'])).toEqual([1])
    expect(levels(before['goal:3.5'])).toEqual([3])
    expect(levels(before['goal:4.5'])).toEqual([4])
    expect(levels(after)).toEqual([5])
  })
})
