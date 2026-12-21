import { describe, expect, it } from 'vitest'
import { questWorth, rankByWorth } from '@/utils/questWorth'

// Mining 93 to 99 takes 100 h for 1,000,000 XP: 0.0001 h an XP. Each other skill is 10 h to train to the level asked.
const estimate = (skill, to) => {
  if (skill === 'Mining') return { level: 93, target: to.level, xp: 1_000_000, hours: 100 }
  if (skill === 'Locked') return null
  return { level: 1, target: to.level, xp: 50_000, hours: 10 }
}

describe('what a quest is worth', () => {
  it('weighs the training it needs and its own time against the training time its XP saves', () => {
    const w = questWorth({ xp: 60_000, goal: { skill: 'Mining', level: 99 }, missing: [{ skill: 'Magic', level: 60 }, { skill: 'Crafting', level: 40 }], minutes: 120, estimate })
    expect(w.trainHours).toBe(20)
    expect(w.questHours).toBe(2)
    expect(w.savedHours).toBeCloseTo(6)
    expect(w.netHours).toBeCloseTo(-16)
  })

  it('counts nothing for training a skill that is being aimed at that high anyway', () => {
    const w = questWorth({ xp: 60_000, goal: { skill: 'Mining', level: 99 }, missing: [{ skill: 'Slayer', level: 50 }], goals: { Slayer: 80 }, estimate })
    expect(w.trainHours).toBe(0)
  })

  it('cannot be done when a level it asks for is out of reach', () => {
    expect(questWorth({ xp: 1000, goal: { skill: 'Mining', level: 99 }, missing: [{ skill: 'Locked', level: 10 }], estimate }).blocked).toBe(true)
  })

  it('puts the quests that save the most net time first, then those that only open a method', () => {
    const row = (id, netHours, extra = {}) => ({ id, opens: false, worth: { blocked: false, netHours, totalHours: 1, ...extra.worth }, ...extra })
    const ranked = rankByWorth([row('slow', -16), row('opens', 0, { opens: true }), row('best', 4), row('blocked', 9, { worth: { blocked: true } }), row('ok', 1)])
    expect(ranked.map((r) => r.id)).toEqual(['best', 'ok', 'slow', 'opens', 'blocked'])
  })
})
