import { describe, expect, it } from 'vitest'
import { firstRecap } from '@/utils/firstRecap'

const latest = {
  overallLevel: 1500,
  overallXp: 98_000_000,
  skills: { Attack: { level: 99, xp: 13_100_000 }, Strength: { level: 99, xp: 13_200_000 }, Defence: { level: 80, xp: 2_000_000 }, Hitpoints: { level: 99, xp: 14_000_000 }, Ranged: { level: 70, xp: 750_000 }, Prayer: { level: 60, xp: 270_000 }, Magic: { level: 75, xp: 1_200_000 }, Mining: { level: 85, xp: 3_300_000 } },
}

describe('the first recap', () => {
  it('says where the player stands: levels, XP, combat, best skill and 99s', () => {
    const r = firstRecap({ latest })
    expect(r.totalLevel).toBe(1500)
    expect(r.totalXp).toBe(98_000_000)
    expect(r.maxed).toBe(3)
    expect(r.top).toEqual({ skill: 'Hitpoints', level: 99, xp: 14_000_000 })
    expect(r.combat).toBeGreaterThan(100)
    expect(r.hasWeek).toBe(false)
    expect(r.bestDay).toBeNull()
  })

  it('adds the week once there is one: the XP and the best day', () => {
    const r = firstRecap({ latest, days: [{ label: 'Mon', xp: 0 }, { label: 'Tue', xp: 300_000 }, { label: 'Wed', xp: 900_000 }, { label: 'Thu', xp: 100_000 }] })
    expect(r.weekXp).toBe(1_300_000)
    expect(r.hasWeek).toBe(true)
    expect(r.bestDay).toEqual({ label: 'Wed', xp: 900_000 })
  })

  it('is nothing without stats', () => {
    expect(firstRecap({})).toBeNull()
    expect(firstRecap()).toBeNull()
  })
})
