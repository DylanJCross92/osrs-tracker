import { describe, it, expect } from 'vitest'
import { maxHitAt, meleeRates } from '@/utils/combatRates'
import { averageRate, rateAt } from '@/utils/methodRates'
import { TRAINING_METHODS } from '@/data/trainingMethods'

describe('maxHitAt', () => {
  it('follows the wiki formula', () => {
    // 99 Strength, no gear, aggressive: effective 110, 0.5 + 110 × 64 / 640 = 11.5, so 11.
    expect(maxHitAt(99, 0)).toBe(11)
    expect(maxHitAt(1, 0)).toBe(1)
  })
  it('rises with level in the same set', () => {
    expect(maxHitAt(70)).toBeGreaterThan(maxHitAt(40))
    expect(maxHitAt(40)).toBeGreaterThan(maxHitAt(10))
  })
})

describe('meleeRates', () => {
  it('climbs with level and keeps the method\'s average', () => {
    const rates = meleeRates(1, 69, 35000)
    expect(rates[0][0]).toBe(1)
    expect(rates.at(-1)[1]).toBeGreaterThan(rates[0][1] * 2)
    for (let i = 1; i < rates.length; i++) expect(rates[i][1]).toBeGreaterThanOrEqual(rates[i - 1][1])
    expect(Math.abs(averageRate(rates, 1, 69) - 35000) / 35000).toBeLessThan(0.015)
  })
  it('runs to level 99 for a method with no cap', () => {
    const rates = meleeRates(75, null, 200000)
    expect(rates.at(-1)[0]).toBe(95)
  })
  it('has no steps when the range is too short', () => {
    expect(meleeRates(41, 43, 40000)).toBeNull()
  })
})

describe('the melee methods in the catalog', () => {
  const crabs = TRAINING_METHODS.find((x) => x.id === 'attack-crabs')
  it('give less xp an hour at low levels than at high ones', () => {
    expect(rateAt(crabs, 20)).toBeLessThan(rateAt(crabs, 60))
    expect(Math.abs(crabs.xpPerHour - 35000) / 35000).toBeLessThan(0.015)
  })
  it('do the same for Strength and Defence', () => {
    for (const skill of ['strength', 'defence']) {
      const c = TRAINING_METHODS.find((x) => x.id === `${skill}-crabs`)
      expect(rateAt(c, 20)).toBeLessThan(rateAt(c, 60))
    }
  })
})
