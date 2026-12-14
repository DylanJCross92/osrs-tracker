import { describe, it, expect } from 'vitest'
import { cleanRuns, cropAt, minutesPerDay, runsPerDay, xpPerDay, farmingRates } from '@/utils/farmingRuns'
import { DEFAULT_RUNS, FARM_PATCHES } from '@/data/farmingRuns'
import { planGoal, xpAtLevel } from '@/utils/planner'

const patch = (id) => FARM_PATCHES.find((p) => p.id === id)

describe('farming runs', () => {
  it('grows the best crop a level allows', () => {
    expect(cropAt(patch('tree'), 14)).toBeNull()
    expect(cropAt(patch('tree'), 15).xp).toBe(481.3)
    expect(cropAt(patch('tree'), 80).xp).toBe(13913.8)
  })

  it('grows the crop chosen once its level is reached, and the best open one until then', () => {
    const runs = { pick: { tree: 'Willow' } }
    expect(cropAt(patch('tree'), 80, runs).name).toBe('Willow')
    expect(cropAt(patch('tree'), 20, runs).name).toBe('Oak')
    expect(cropAt(patch('tree'), 80, {}).name).toBe('Magic')
  })

  it('keeps only crops that exist when cleaning', () => {
    expect(cleanRuns({ pick: { tree: 'Willow', herb: 'Nonsense', other: 'x' } }).pick).toEqual({ tree: 'Willow' })
    expect(cleanRuns({ pick: { herb: 'Nonsense' } }).pick).toBeUndefined()
  })

  it('holds a run back until the crop has grown', () => {
    // Magic trees take 8 hours, so three runs a day cannot all happen; hardwoods take days.
    expect(runsPerDay(patch('tree'), { tree: 1 }, 75)).toBe(1)
    expect(runsPerDay(patch('tree'), { tree: 6 }, 75)).toBe(3)
    expect(runsPerDay(patch('hardwood'), { hardwood: 1 }, 60)).toBeCloseTo(1440 / 5120)
  })

  it('works xp and minutes a day out from the runs', () => {
    const runs = cleanRuns({ herb: 0, tree: 1, fruit: 0, hardwood: 0, calquat: 0, celastrus: 0, redwood: 0 })
    expect(xpPerDay(runs, 75)).toBeCloseTo(6 * 13913.8)
    expect(minutesPerDay(runs, 75)).toBe(3)
    expect(xpPerDay(runs, 10)).toBe(0)
  })

  it('fills in what is missing with the usual amount', () => {
    expect(cleanRuns({ herb: 2 })).toEqual({ ...DEFAULT_RUNS, herb: 2 })
    expect(cleanRuns({ herb: -1, tree: 'x' })).toEqual(DEFAULT_RUNS)
  })

  it('rates climb as better crops open', () => {
    const rates = farmingRates(DEFAULT_RUNS)
    expect(rates[0][0]).toBe(9)
    expect(rates.at(-1)[1]).toBeGreaterThan(rates[0][1])
  })
})

describe('a Farming plan with runs', () => {
  const goal = (extra = {}) => ({ skill: 'Farming', currentXp: 0, targetXp: xpAtLevel(99), methodId: 'farming-runs', quests: [], ...extra })

  it('takes months of calendar time, not hours', () => {
    const plan = planGoal(goal())
    const runs = plan.segments.filter((s) => s.calendar)
    expect(runs.length).toBeGreaterThan(0)
    const days = runs.reduce((sum, s) => sum + s.days, 0)
    expect(days).toBeGreaterThan(60)
    expect(days).toBeLessThan(400)
    // The time actually spent is the runs, a few minutes a day.
    expect(plan.hours).toBeLessThan(days * 0.5)
  })

  it('goes faster with more runs a day', () => {
    const few = planGoal(goal({ farmRuns: { herb: 1, tree: 1, fruit: 1, hardwood: 0, calquat: 0, celastrus: 0, redwood: 0 } }))
    const many = planGoal(goal({ farmRuns: { herb: 2, tree: 2, fruit: 1.5, hardwood: 0.3, calquat: 1, celastrus: 1, redwood: 0.2 } }))
    const total = (p) => p.segments.filter((s) => s.calendar).reduce((sum, s) => sum + s.days, 0)
    expect(total(many)).toBeLessThan(total(few))
  })

  it('takes the runs as the Fastest route: a few minutes a day at the patches, over months', () => {
    const plan = planGoal(goal({ methodId: 'auto-fast' }))
    expect(plan.segments.map((s) => s.method.id)).not.toContain('farming-tithe')
    expect(plan.hours).toBeLessThan(40)
    expect(plan.segments.reduce((sum, s) => sum + (s.days || 0), 0)).toBeGreaterThan(40)
  })
})

describe('what the runs cost and bring in', () => {
  it('gives a range, worst case to best case, from the prices', async () => {
    const { setPrices } = await import('@/utils/priceBook')
    const { FARM_ITEMS } = await import('@/data/farmingRuns')
    const { gpPerDay, patchGp } = await import('@/utils/farmingRuns')
    // Every item a run touches priced the same: 100 to buy at the high price, 90 to sell at the low price.
    setPrices(Object.fromEntries(FARM_ITEMS.map((n) => [n.toLowerCase(), [100, 90, n.toLowerCase().replace(/\W+/g, '-')]])))
    const g = patchGp(patch('fruit'), patch('fruit').crops[0])
    expect(g.worst).toBeLessThan(g.best)
    const day = gpPerDay(cleanRuns({}), 99)
    expect(day.worst).toBeLessThan(day.best)
    // A missing price leaves it unpriced rather than guessing.
    setPrices({})
    expect(patchGp(patch('fruit'), patch('fruit').crops[0])).toBeNull()
  })

  it('shows up on a Farming plan as a range with the middle in the total', async () => {
    const { setPrices } = await import('@/utils/priceBook')
    const { FARM_ITEMS } = await import('@/data/farmingRuns')
    setPrices(Object.fromEntries(FARM_ITEMS.map((n) => [n.toLowerCase(), [1000, 900, n.toLowerCase().replace(/\W+/g, '-')]])))
    const plan = planGoal({ skill: 'Farming', currentXp: 0, targetXp: xpAtLevel(99), methodId: 'farming-runs', quests: [] })
    const seg = plan.segments.find((s) => s.calendar)
    expect(seg.netGpRange[0]).toBeLessThan(seg.netGpRange[1])
    expect(seg.netGp).toBe(Math.round((seg.netGpRange[0] + seg.netGpRange[1]) / 2))
    setPrices({})
  })
})
