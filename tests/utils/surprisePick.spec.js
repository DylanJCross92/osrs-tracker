import { describe, expect, it } from 'vitest'
import { pickSurprise, surpriseCandidates } from '@/utils/surprisePick'

const seg = (startLevel, endLevel, fromXp, toXp, name = 'Method', hours = 5) => ({ startLevel, endLevel, fromXp, toXp, method: { name }, hours })
const goals = [{ skill: 'Mining', currentXp: 0 }, { skill: 'Smithing', currentXp: 0 }, { skill: 'Cooking', currentXp: 0 }]
const plans = [
  { startXp: 500, segments: [seg(1, 15, 0, 2000, 'Copper'), seg(15, 30, 2000, 14000, 'Iron')] },
  { startXp: 0, segments: [seg(1, 20, 0, 4000, 'Bronze')] },
  { startXp: 0, segments: [] },
]

describe('surpriseCandidates', () => {
  it('names the step each unfinished skill is on', () => {
    const list = surpriseCandidates(goals, plans)
    expect(list.map((c) => [c.skill, c.fromLevel, c.toLevel, c.method.name])).toEqual([['Mining', 1, 15, 'Copper'], ['Smithing', 1, 20, 'Bronze']])
  })
  it('moves on to the next step once the player is past one', () => {
    const list = surpriseCandidates(goals, [{ ...plans[0], startXp: 2500 }, plans[1], plans[2]])
    expect(list[0]).toMatchObject({ skill: 'Mining', fromLevel: 15, toLevel: 30 })
  })
  it('leaves out finished skills and ones the player cannot start', () => {
    expect(surpriseCandidates(goals, plans, { isDone: (i) => i === 0 }).map((c) => c.skill)).toEqual(['Smithing'])
    expect(surpriseCandidates(goals, plans, { blocked: (m) => m.name === 'Bronze' }).map((c) => c.skill)).toEqual(['Mining'])
  })
  it('has nothing when no skill has anything left', () => {
    expect(surpriseCandidates(goals, plans, { isDone: () => true })).toEqual([])
  })
})

describe('pickSurprise', () => {
  const list = [{ skill: 'A' }, { skill: 'B' }, { skill: 'C' }]
  it('picks by the random number, over every candidate', () => {
    expect([0, 0.34, 0.99].map((r) => pickSurprise(list, '', () => r).skill)).toEqual(['A', 'B', 'C'])
  })
  it('never picks the same skill twice in a row when there is another', () => {
    for (const r of [0, 0.2, 0.5, 0.8, 0.999]) expect(pickSurprise(list, 'B', () => r).skill).not.toBe('B')
  })
  it('keeps to the only candidate there is', () => {
    expect(pickSurprise([{ skill: 'A' }], 'A', () => 0.5).skill).toBe('A')
  })
  it('gives nothing for an empty list', () => {
    expect(pickSurprise([])).toBeNull()
  })
})
