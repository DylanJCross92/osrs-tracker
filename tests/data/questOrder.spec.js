import { describe, it, expect } from 'vitest'
import { QUESTS, getQuest, questOrder, withoutUnreachable } from '@/data/quests'
import { planGoal, xpAtLevel } from '@/utils/planner'

const ids = (list) => list.map((o) => o.id)

describe('questOrder', () => {
  it('puts every quest after the quests it needs', () => {
    const q = QUESTS.find((x) => x.requires.length && x.rewards.Attack) || QUESTS.find((x) => x.requires.length)
    const order = ids(questOrder([q.id], { skill: Object.keys(q.rewards)[0] }))
    expect(order.at(-1)).toBe(q.id)
    for (const r of q.requires) expect(order.indexOf(r)).toBeGreaterThanOrEqual(0)
    expect(order.indexOf(q.requires[0])).toBeLessThan(order.indexOf(q.id))
  })

  // The Golem asks for 20 Crafting (4,470 xp); the Fremennik Trials and Observatory Quest give 2,812 and 2,250 and need nothing.
  const GATED = 'the-golem'
  const FEEDERS = ['observatory-quest', 'the-fremennik-trials']

  it('does a quest with a level requirement after the quests whose XP gets you there', () => {
    const order = questOrder([GATED, ...FEEDERS], { skill: 'Crafting', startXp: 0 })
    expect(ids(order).at(-1)).toBe(GATED)
    expect(order.every((o) => o.ok)).toBe(true)
    expect(order.at(-1).why).toMatch(/Needs 20 Crafting, which the quests before it give you/)
  })

  it('marks a quest whose level is out of reach, and drops it', () => {
    const opts = { skill: 'Crafting', startXp: 0 }
    expect(questOrder([GATED], opts)[0].ok).toBe(false)
    expect(withoutUnreachable([GATED], opts)).toEqual([])
    expect(withoutUnreachable([GATED], { skill: 'Crafting', startXp: xpAtLevel(20) })).toEqual([GATED])
    // Unticking a feeder drops the quest that only had its level because of it.
    expect(withoutUnreachable([GATED, FEEDERS[0]], opts)).toEqual([FEEDERS[0]])
  })

  it('leaves out finished quests and counts each quest once', () => {
    const q = QUESTS.find((x) => x.requires.length)
    const done = new Set([q.requires[0]])
    const order = ids(questOrder([q.id, q.id], { skill: Object.keys(q.rewards)[0], done }))
    expect(order).not.toContain(q.requires[0])
    expect(new Set(order).size).toBe(order.length)
  })

  it('orders the same quests the same way whatever order they were ticked in', () => {
    const picks = QUESTS.filter((x) => x.rewards.Attack && x.reqs.Attack == null).slice(0, 4).map((x) => x.id)
    const a = ids(questOrder(picks, { skill: 'Attack' }))
    const b = ids(questOrder([...picks].reverse(), { skill: 'Attack' }))
    expect(a).toEqual(b)
  })

  it('shows up in the plan: the route lists quests in that order with a reason', () => {
    const plan = planGoal({ skill: 'Crafting', currentXp: 0, targetXp: xpAtLevel(40), methodId: 'auto-fast', quests: [GATED, ...FEEDERS] })
    expect(plan.questList.map((x) => x.id).at(-1)).toBe(GATED)
    expect(plan.questList.at(-1).why).toBeTruthy()
    expect(getQuest(GATED)).toBeTruthy()
  })

  it('counts no quest time once the goal is already reached', () => {
    const goal = { skill: 'Crafting', targetXp: xpAtLevel(40), methodId: 'auto-fast', quests: [GATED, ...FEEDERS] }
    const reached = planGoal({ ...goal, currentXp: xpAtLevel(40) })
    expect(reached.questList).toEqual([])
    expect(reached.hours).toBe(0)
    expect(planGoal({ ...goal, currentXp: 0 }).questList.length).toBe(3)
  })
})
