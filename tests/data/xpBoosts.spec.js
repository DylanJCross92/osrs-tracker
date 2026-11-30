import { afterEach, describe, expect, it } from 'vitest'
import {
  CELESTIAL_RING_ID, FELLING_AXE_ID, MINING_CAPE_ID, OUTFITS, VARROCK_ARMOUR_ID, activeBoostIds, boostMethod, boostsForSkill, methodBoost, outfitFor, outfitPct, pieceId, piecesOf, varrockTier,
} from '../../src/data/xpBoosts.js'
import { getMethod } from '../../src/data/trainingMethods.js'
import { diaryId } from '../../src/data/diaryIds.js'
import { planGoal, xpAtLevel } from '../../src/utils/planner.js'
import { gpPerHourAt } from '../../src/utils/methodPricing.js'
import { setActiveBoosts } from '../../src/utils/xpBoostContext.js'

const lumberjack = outfitFor('Woodcutting')
const allPieces = (outfit) => piecesOf(outfit).map((p) => p.id)

describe('outfits', () => {
  it('has the six outfits, each with four pieces that add to 2.0% and a 0.5% set bonus', () => {
    expect(OUTFITS.map((o) => o.skill).sort()).toEqual(['Construction', 'Farming', 'Firemaking', 'Fishing', 'Mining', 'Woodcutting'])
    for (const o of OUTFITS) {
      expect(piecesOf(o)).toHaveLength(4)
      expect(piecesOf(o).reduce((s, p) => s + p.pct, 0)).toBeCloseTo(2, 5)
      expect(outfitPct(o, allPieces(o))).toBe(2.5)
    }
  })
  it('adds the pieces worn, and the set bonus only for all four', () => {
    expect(outfitPct(lumberjack, [])).toBe(0)
    expect(outfitPct(lumberjack, [pieceId('lumberjack', 'head')])).toBe(0.4)
    expect(outfitPct(lumberjack, [pieceId('lumberjack', 'head'), pieceId('lumberjack', 'body')])).toBe(1.2)
    expect(outfitPct(lumberjack, allPieces(lumberjack).slice(0, 3))).toBe(1.8)
    expect(outfitPct(lumberjack, allPieces(lumberjack))).toBe(2.5)
  })
})

describe('what applies to a method', () => {
  const yew = getMethod('woodcutting-yew')
  const full = allPieces(lumberjack)

  it('does nothing without boosts, or for a skill with none', () => {
    expect(methodBoost(yew, []).parts).toEqual([])
    expect(methodBoost(yew, []).xpMult).toBe(1)
    expect(methodBoost(getMethod('magic-alch'), [FELLING_AXE_ID, ...full]).parts).toEqual([])
  })
  it('gives the outfit as its XP bonus, with the loot unchanged', () => {
    const b = methodBoost(yew, full)
    expect(b.xpMult).toBeCloseTo(1.025, 5)
    expect(b.gpMult).toBe(1)
    expect(b.parts).toEqual([{ key: 'lumberjack', label: 'Lumberjack outfit', pct: 2.5 }])
  })
  it('stacks the felling axe multiplicatively with the outfit, and loses a fifth of the logs', () => {
    const b = methodBoost(yew, [...full, FELLING_AXE_ID])
    expect(b.xpMult).toBeCloseTo(1.025 * 1.1, 5)
    expect(b.gpMult).toBeCloseTo(0.8, 5)
  })
  it('gives the Kandarin Diary bonus to maple trees only', () => {
    const ids = [diaryId('kandarin', 'medium')]
    expect(methodBoost(getMethod('woodcutting-maple'), ids).xpMult).toBeCloseTo(1.1, 5)
    expect(methodBoost(getMethod('woodcutting-yew'), ids).xpMult).toBe(1)
  })
  it('gives agility course perks to their own course', () => {
    expect(methodBoost(getMethod('agility-rellekka'), [diaryId('fremennik', 'hard')]).xpMult).toBeCloseTo(1.18, 5)
    expect(methodBoost(getMethod('agility-pollnivneach'), [diaryId('desert', 'hard')]).xpMult).toBeCloseTo(1.14, 5)
    expect(methodBoost(getMethod('agility-brimhaven'), [diaryId('karamja', 'medium')]).xpMult).toBeCloseTo(1.1, 5)
    expect(methodBoost(getMethod('agility-rellekka'), [diaryId('desert', 'hard')]).xpMult).toBe(1)
  })
  it('leaves the Pyromancer outfit out of Wintertodt', () => {
    const pyro = allPieces(outfitFor('Firemaking'))
    expect(methodBoost(getMethod('firemaking-wintertodt'), pyro).parts).toEqual([])
    expect(methodBoost(getMethod('firemaking-burn-45'), pyro).xpMult).toBeCloseTo(1.025, 5)
  })
  it('adds the extra-ore chances for rock mining, and more ore to sell', () => {
    const iron = getMethod('mining-iron')
    expect(methodBoost(iron, [VARROCK_ARMOUR_ID]).xpMult).toBeCloseTo(1.1, 5)
    expect(methodBoost(iron, [VARROCK_ARMOUR_ID, MINING_CAPE_ID]).xpMult).toBeCloseTo(1.15, 5)
    const all = methodBoost(iron, [VARROCK_ARMOUR_ID, MINING_CAPE_ID, CELESTIAL_RING_ID])
    expect(all.xpMult).toBeCloseTo(1.25, 5)
    expect(all.gpMult).toBeCloseTo(1.25, 5)
    expect(methodBoost(getMethod('mining-motherlode'), [VARROCK_ARMOUR_ID, MINING_CAPE_ID]).parts).toEqual([])
    expect(methodBoost(getMethod('mining-early'), [CELESTIAL_RING_ID]).xpMult).toBeCloseTo(1.1, 5)
  })
  it('combines the Prospector kit with extra ore', () => {
    const kit = allPieces(outfitFor('Mining'))
    expect(methodBoost(getMethod('mining-iron'), [...kit, VARROCK_ARMOUR_ID]).xpMult).toBeCloseTo(1.025 * 1.1, 5)
    expect(methodBoost(getMethod('mining-motherlode'), kit).xpMult).toBeCloseTo(1.025, 5)
  })
  it('reads the Varrock armour tier from the diary', () => {
    expect(varrockTier([])).toBe(1)
    expect(varrockTier([diaryId('varrock', 'easy')])).toBe(1)
    expect(varrockTier([diaryId('varrock', 'easy'), diaryId('varrock', 'hard')])).toBe(3)
    expect(varrockTier([diaryId('varrock', 'elite')])).toBe(4)
  })
})

describe('activeBoostIds', () => {
  it('keeps the boosts said to be had, and the diary tiers that carry a perk', () => {
    const ids = activeBoostIds({
      'boost:felling-axe': 'have',
      'boost:mining-cape': 'missing',
      'boost:lumberjack-head': 'have',
      [diaryId('fremennik', 'hard')]: 'have',
      'quest:cooks-assistant': 'have',
    })
    expect(ids).toContain('boost:felling-axe')
    expect(ids).toContain('boost:lumberjack-head')
    expect(ids).toContain(diaryId('fremennik', 'hard'))
    expect(ids).not.toContain('boost:mining-cape')
    expect(ids).not.toContain('quest:cooks-assistant')
    expect([...ids].sort()).toEqual(ids)
  })
  it('counts a lower tier as done when a higher one is', () => {
    const ids = activeBoostIds({ [diaryId('kandarin', 'hard')]: 'have' })
    expect(ids).toContain(diaryId('kandarin', 'medium'))
  })
  it('is empty for nothing', () => {
    expect(activeBoostIds({})).toEqual([])
    expect(activeBoostIds(null)).toEqual([])
  })
})

describe('boostMethod', () => {
  it('returns the method itself when nothing applies, and the same copy each time otherwise', () => {
    const magic = getMethod('magic-alch')
    expect(boostMethod(magic, ['boost:felling-axe'])).toBe(magic)
    const yew = getMethod('woodcutting-yew')
    const ids = ['boost:felling-axe']
    expect(boostMethod(yew, ids)).toBe(boostMethod(yew, ids))
    expect(boostMethod(yew, [])).toBe(yew)
  })
  it('scales the XP rate, and the rates of a tiered method, and keeps the base', () => {
    const yew = getMethod('woodcutting-yew')
    const b = boostMethod(yew, ['boost:felling-axe'])
    expect(b.xpPerHour).toBe(Math.round(yew.xpPerHour * 1.1))
    expect(b.id).toBe(yew.id)
    expect(b.boost.base).toBe(yew)
    expect(b.boost.pct).toBeCloseTo(10, 5)
    const tiered = getMethod('hunter-carnivorous-chins')
    if (tiered?.rates) expect(boostMethod(tiered, ['boost:hunter-test']).rates).toEqual(tiered.rates)
  })
  it('scales gp by what the boosts do to the loot, not by the XP', () => {
    const yew = getMethod('woodcutting-yew')
    const b = boostMethod(yew, ['boost:felling-axe'])
    if (yew.gpPerHour != null) expect(b.gpPerHour).toBe(Math.round(yew.gpPerHour * 0.8))
    const outfit = boostMethod(yew, allPieces(lumberjack))
    if (yew.gpPerHour != null) expect(outfit.gpPerHour).toBe(yew.gpPerHour)
    expect(gpPerHourAt(outfit, 70)).toBe(gpPerHourAt(yew, 70))
  })
})

describe('in the planner', () => {
  afterEach(() => setActiveBoosts([]))
  const goal = { skill: 'Woodcutting', currentXp: xpAtLevel(60), targetXp: xpAtLevel(75), methodId: 'woodcutting-yew' }

  it('cuts the hours by the boost when a goal names its boosts', () => {
    const base = planGoal({ ...goal, boosts: [] })
    const boosted = planGoal({ ...goal, boosts: ['boost:felling-axe'] })
    expect(boosted.hours).toBeLessThan(base.hours)
    expect(base.hours / boosted.hours).toBeCloseTo(1.1, 1)
    const seg = boosted.segments.find((s) => s.method?.id === 'woodcutting-yew')
    expect(seg.xpPerHour).toBeGreaterThan(planGoal({ ...goal, boosts: [] }).segments.find((s) => s.method?.id === 'woodcutting-yew').xpPerHour)
  })
  it('uses the player\'s own boosts when the goal names none, and does not leak a goal\'s boosts to the next one', () => {
    const base = planGoal(goal).hours
    setActiveBoosts(['boost:felling-axe'])
    const own = planGoal(goal).hours
    expect(own).toBeLessThan(base)
    // A goal that names none ([]) ignores the player's, and the next plain goal is back to the player's.
    expect(planGoal({ ...goal, boosts: [] }).hours).toBeCloseTo(base, 5)
    expect(planGoal(goal).hours).toBeCloseTo(own, 5)
  })
  it('changes nothing with no boosts', () => {
    const a = planGoal(goal)
    const b = planGoal({ ...goal, boosts: [] })
    expect(a.hours).toBeCloseTo(b.hours, 8)
  })
  it('offers each skill with something to choose from', () => {
    expect(boostsForSkill('Woodcutting').outfit.name).toBe('Lumberjack outfit')
    expect(boostsForSkill('Woodcutting').items.map((i) => i.id)).toEqual([FELLING_AXE_ID])
    expect(boostsForSkill('Mining').items.map((i) => i.id)).toEqual([VARROCK_ARMOUR_ID, MINING_CAPE_ID, CELESTIAL_RING_ID])
    expect(boostsForSkill('Agility').perks.length).toBe(3)
    expect(boostsForSkill('Magic').any).toBe(false)
  })
})
