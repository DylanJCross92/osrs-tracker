import { describe, expect, it } from 'vitest'
import { MAX_ALERTS, MAX_PER_ITEM, checkNewAlert, reached, referencePrice } from '@/utils/priceAlerts'

describe('reached', () => {
  it('compares with the line in the chosen direction, inclusive', () => {
    expect(reached({ dir: 'above', price: 100 }, 100)).toBe(true)
    expect(reached({ dir: 'above', price: 100 }, 99)).toBe(false)
    expect(reached({ dir: 'below', price: 100 }, 100)).toBe(true)
    expect(reached({ dir: 'below', price: 100 }, 101)).toBe(false)
    expect(reached({ dir: 'below', price: 100 }, null)).toBe(false)
  })
  it('uses the price the page shows', () => {
    expect(referencePrice({ price: 3868 })).toBe(3868)
    expect(referencePrice({ price: null })).toBe(null)
    expect(referencePrice(null)).toBe(null)
  })
})

describe('checkNewAlert', () => {
  const base = { slug: 'dragon-bones', current: 3868, existing: [] }
  it('accepts a line the price has not reached', () => {
    expect(checkNewAlert({ ...base, dir: 'above', price: 4200 }).alert).toEqual({ dir: 'above', price: 4200 })
    expect(checkNewAlert({ ...base, dir: 'below', price: '3500' }).alert).toEqual({ dir: 'below', price: 3500 })
  })
  it('refuses a line it is already past, saying which way to go', () => {
    expect(checkNewAlert({ ...base, dir: 'above', price: 3000 }).error).toMatch(/higher/)
    expect(checkNewAlert({ ...base, dir: 'below', price: 5000 }).error).toMatch(/lower/)
  })
  it('refuses bad input', () => {
    for (const price of [null, '', 0, -5, 1.5, 3e9]) expect(checkNewAlert({ ...base, dir: 'above', price }).error).toBeTruthy()
    expect(checkNewAlert({ ...base, dir: 'sideways', price: 5000 }).error).toBeTruthy()
  })
  it('stops duplicates and keeps the lists a sensible size', () => {
    const a = { id: 'x', slug: 'dragon-bones', dir: 'above', price: 4200 }
    expect(checkNewAlert({ ...base, existing: [a], dir: 'above', price: 4200 }).error).toMatch(/already/)
    const four = Array.from({ length: MAX_PER_ITEM }, (_, i) => ({ id: `i${i}`, slug: 'dragon-bones', dir: 'above', price: 4300 + i }))
    expect(checkNewAlert({ ...base, existing: four, dir: 'above', price: 9000 }).error).toMatch(/Up to/)
    const many = Array.from({ length: MAX_ALERTS }, (_, i) => ({ id: `m${i}`, slug: `item-${i}`, dir: 'above', price: 10 }))
    expect(checkNewAlert({ ...base, existing: many, dir: 'above', price: 9000 }).error).toMatch(/up to/)
  })
})
