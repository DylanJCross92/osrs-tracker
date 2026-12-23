import { describe, expect, it } from 'vitest'
import { TYPICAL_BY_INTENSITY, typicalFactorFor } from '@/data/typicalRates'
import { TRAINING_METHODS, getMethod } from '@/data/trainingMethods'
import { hasTypicalRange, rateLabel, typicalExtraHours, typicalFactor, typicalHours, typicalRangeText, typicalRate } from '@/utils/methodRates'

describe('what a typical player gets from a method', () => {
  it('is a share of the best case, by how much the method depends on clicking', () => {
    expect(typicalFactorFor('mining-x', 'AFK')).toBe(1)
    expect(typicalFactorFor('mining-x', 'Low')).toBe(1)
    expect(typicalFactorFor('agility-x', 'Medium')).toBe(TYPICAL_BY_INTENSITY.Medium)
    expect(typicalFactorFor('agility-x', 'High')).toBe(TYPICAL_BY_INTENSITY.High)
    expect(typicalFactorFor('construction-gnome-benches', 'Medium')).toBe(0.75)
    expect(typicalFactorFor('anything', 'Unknown')).toBe(1)
  })

  it('never puts the typical rate above the best case, and every method carries its share', () => {
    for (const m of TRAINING_METHODS) {
      expect(m.typicalFactor, m.id).toBeGreaterThan(0)
      expect(m.typicalFactor, m.id).toBeLessThanOrEqual(1)
      expect(typicalFactor(m), m.id).toBeGreaterThan(0)
    }
  })

  it('gnome benches: the wiki\'s best case of 1.1M down to about 830K, and 8.7 hours becomes about 11.6', () => {
    const m = getMethod('construction-gnome-benches')
    expect(m.xpPerHour).toBe(1_100_000)
    expect(hasTypicalRange(m)).toBe(true)
    expect(typicalRate(1_100_000, m)).toBe(830_000)
    expect(typicalRangeText(m)).toBe('830K-1.1M')
    expect(rateLabel(m)).toBe('830K-1.1M')
    expect(typicalHours(8.7, m)).toBeCloseTo(11.6, 1)
  })

  it('shows one figure for a method that does not vary: an AFK method, and a farming run paced by the calendar', () => {
    const afk = TRAINING_METHODS.find((m) => m.intensity === 'AFK')
    expect(hasTypicalRange(afk)).toBe(false)
    expect(typicalRangeText(afk)).toBe('')
    expect(rateLabel(afk)).not.toContain('-K')
    expect(hasTypicalRange({ typicalFactor: 0.7, runBased: true })).toBe(false)
    expect(typicalHours(5, afk)).toBe(5)
    expect(typicalHours(null, getMethod('construction-gnome-benches'))).toBe(null)
  })

  it('rounds to two significant figures', () => {
    const m = { typicalFactor: 0.72 }
    expect(typicalRate(98_050, m)).toBe(71_000)
    expect(typicalRate(12_345, m)).toBe(8_900)
    expect(typicalRate(180, m)).toBe(130)
  })

  it('a tiered method reads from its slowest typical rate up to its best tier', () => {
    const tiered = TRAINING_METHODS.find((m) => m.rates && m.typicalFactor < 0.9)
    expect(tiered).toBeTruthy()
    expect(rateLabel(tiered)).toMatch(/^[\d.]+K?-[\d.]+[KM]?$/)
  })

  it('adds up the extra time a plan takes at a typical pace, only for steps whose method has a range', () => {
    const gnome = getMethod('construction-gnome-benches')
    const afk = TRAINING_METHODS.find((m) => m.intensity === 'AFK')
    const plan = { hours: 10, segments: [{ method: gnome, hours: 6 }, { method: afk, hours: 4 }, { method: gnome, hours: 3, calendar: true }] }
    expect(typicalExtraHours(plan)).toBeCloseTo(6 / 0.75 - 6, 6)
    expect(typicalExtraHours([plan, plan])).toBeCloseTo(2 * (6 / 0.75 - 6), 6)
    expect(typicalExtraHours({ hours: 4, segments: [{ method: afk, hours: 4 }] })).toBe(0)
    expect(typicalExtraHours(null)).toBe(0)
  })
})
