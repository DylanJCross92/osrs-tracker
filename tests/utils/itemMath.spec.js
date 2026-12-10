import { describe, it, expect } from 'vitest'
import { flipResult, makeVsBuy, trainingNeeded } from '@/utils/itemMath'

describe('flipResult', () => {
  it('works out a flip after the Grand Exchange tax', () => {
    // 10,000 runes bought at 5 and sold at 6 is 10,000 gp before tax; the tax on a 6 gp sale rounds down to nothing.
    const r = flipResult({ qty: 10_000, buy: 5, sell: 6, name: 'Fire rune' })
    expect(r.gross).toBe(10_000)
    expect(r.taxEach).toBe(0)
    expect(r.profit).toBe(10_000)
    expect(r.roi).toBeCloseTo(20)
  })
  it('takes 2% off each sale, rounded down', () => {
    const r = flipResult({ qty: 100, buy: 1000, sell: 1100, name: 'Yew logs' })
    expect(r.taxEach).toBe(22)
    expect(r.tax).toBe(2200)
    expect(r.profit).toBe(100 * (1100 - 1000 - 22))
    expect(r.investment).toBe(100_000)
  })
  it('shows a loss when the spread is smaller than the tax', () => {
    const r = flipResult({ qty: 10, buy: 1000, sell: 1010, name: 'Yew logs' })
    expect(r.gross).toBeGreaterThan(0)
    expect(r.profit).toBeLessThan(0)
  })
  it('leaves exempt items untaxed', () => {
    expect(flipResult({ qty: 1, buy: 1000, sell: 1100, name: 'Lobster' }).taxEach).toBe(0)
    expect(flipResult({ qty: 1, buy: 1000, sell: 1100, name: 'Old school bond' }).taxEach).toBe(0)
  })
  it('caps the tax at 5M an item', () => {
    expect(flipResult({ qty: 1, buy: 100_000_000, sell: 400_000_000, name: 'Twisted bow' }).taxEach).toBe(5_000_000)
  })
  it('has no roi with nothing invested', () => {
    const r = flipResult({ qty: 5, buy: 0, sell: 100, name: 'Chisel' })
    expect(r.ok).toBe(true)
    expect(r.investment).toBe(0)
    expect(r.roi).toBeNull()
  })
  it('flags a quantity past the buy limit and counts the windows', () => {
    const r = flipResult({ qty: 25_000, buy: 5, sell: 6, name: 'Fire rune', limit: 10_000 })
    expect(r.overLimit).toBe(true)
    expect(r.windows).toBe(3)
    expect(flipResult({ qty: 100, buy: 5, sell: 6, name: 'Fire rune', limit: 10_000 }).overLimit).toBe(false)
  })
  it('refuses inputs that are not whole non-negative numbers', () => {
    expect(flipResult({ qty: 0, buy: 5, sell: 6 }).errors.qty).toBeTruthy()
    expect(flipResult({ qty: 1.5, buy: 5, sell: 6 }).errors.qty).toBeTruthy()
    expect(flipResult({ qty: 1, buy: -5, sell: 6 }).errors.buy).toBeTruthy()
    expect(flipResult({ qty: 1, buy: 5, sell: NaN }).errors.sell).toBeTruthy()
    expect(flipResult({ qty: 1, buy: 5, sell: 6 }).ok).toBe(true)
  })
})

describe('makeVsBuy', () => {
  const prices = { 'ranarr potion (unf)': { buy: 6500, sell: 6400 }, 'snape grass': { buy: 450, sell: 440 }, 'prayer potion(3)': { buy: 7200, sell: 7000 }, 'pure essence': { buy: 5, sell: 4 }, 'nature rune': { buy: 200, sell: 195 } }
  const price = (n) => prices[n.toLowerCase()] || null
  it('compares the cost of making with buying', () => {
    const r = makeVsBuy({ inputs: [['Ranarr potion (unf)', 1], ['Snape grass', 1]], outputs: [['Prayer potion(3)', 1]] }, 'Prayer potion(3)', price)
    expect(r.cost).toBe(6950)
    expect(r.saving).toBe(250)
    expect(r.taxEach).toBe(140)
    expect(r.profitEach).toBe(7000 - 140 - 6950)
  })
  it('shares the cost between several made at once', () => {
    const r = makeVsBuy({ inputs: [['Pure essence', 1]], outputs: [['Nature rune', 2]] }, 'Nature rune', price)
    expect(r.made).toBe(2)
    expect(r.costEach).toBe(2.5)
  })
  it('has no answer when an input has no price', () => {
    expect(makeVsBuy({ inputs: [['Mystery', 1]], outputs: [['Prayer potion(3)', 1]] }, 'Prayer potion(3)', price)).toBeNull()
  })
  it('does not invent a saving when the item itself has no price', () => {
    const r = makeVsBuy({ inputs: [['Snape grass', 2]], outputs: [['Unknown thing', 1]] }, 'Unknown thing', price)
    expect(r.saving).toBeNull()
    expect(r.profitEach).toBeNull()
  })
})

describe('trainingNeeded', () => {
  const price = (n) => ({ 'dragon bones': { buy: 2000 }, 'snape grass': { buy: 450 } }[n.toLowerCase()] || null)
  it('counts the items and cost to cover the XP', () => {
    const r = trainingNeeded({ itemName: 'Dragon bones', xp: 252, perAction: 1, extra: [] }, 0, 2520, price)
    expect(r).toMatchObject({ xpNeeded: 2520, actions: 10, items: 10, cost: 20_000, complete: true })
  })
  it('rounds up and handles a bone-saving altar separately', () => {
    const full = trainingNeeded({ itemName: 'Dragon bones', xp: 252, perAction: 1, extra: [] }, 0, 1000, price)
    const half = trainingNeeded({ itemName: 'Dragon bones', xp: 252, perAction: 0.5, extra: [] }, 0, 1000, price)
    expect(full.items).toBe(4)
    expect(half.items).toBe(2)
    expect(half.cost).toBe(4000)
  })
  it('adds the other items an action uses', () => {
    const r = trainingNeeded({ itemName: 'Dragon bones', xp: 100, perAction: 1, extra: [{ name: 'Snape grass', qty: 2 }] }, 0, 1000, price)
    expect(r.extras[0]).toMatchObject({ qty: 20, total: 9000 })
    expect(r.cost).toBe(10 * 2000 + 9000)
  })
  it('says so when a price is missing', () => {
    const r = trainingNeeded({ itemName: 'Mystery', xp: 100, perAction: 1, extra: [] }, 0, 1000, price)
    expect(r.complete).toBe(false)
    expect(r.cost).toBe(0)
  })
  it('needs nothing when already past the target', () => {
    expect(trainingNeeded({ itemName: 'Dragon bones', xp: 252, perAction: 1, extra: [] }, 5000, 1000, price).items).toBe(0)
  })
})
