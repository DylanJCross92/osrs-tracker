import { describe, expect, it } from 'vitest'
import { activityScore, chanceByNow, difficultyOf, killsFor, killsForChance, oddsLine, percentText, rateText, runWord } from '@/utils/itemGoals'
import { ITEM_GOALS, ITEM_GROUPS, itemGoalById } from '@/data/itemGoals'

describe('item goal odds', () => {
  it('works out the chance of having had a 1 in N drop by now', () => {
    expect(chanceByNow(512, 0)).toBe(0)
    // 512 kills at 1 in 512 is the well-known 63%.
    expect(chanceByNow(512, 512)).toBeCloseTo(0.6325, 3)
    expect(chanceByNow(1, 1)).toBe(1)
    expect(chanceByNow(null, 10)).toBe(0)
  })

  it('works out how many kills give a 50% and a 90% chance', () => {
    expect(killsForChance(512, 0.5)).toBe(355)
    expect(killsForChance(512, 0.9)).toBe(1178)
    expect(killsForChance(1, 0.5)).toBe(0)
  })

  it('builds the odds line, with or without a kill count', () => {
    const o = oddsLine(381, 762)
    expect(o.dry).toBe(2)
    expect(o.chance).toBeCloseTo(0.865, 2)
    expect(oddsLine(381, null).chance).toBeNull()
    expect(oddsLine(null, 5)).toBeNull()
  })

  it('names how the run is going', () => {
    expect(runWord(0.1)).toBe('Just getting started')
    expect(runWord(0.6)).toBe('Still early')
    expect(runWord(1.2)).toBe('About on the drop rate')
    expect(runWord(2.5)).toBe('A little dry')
    expect(runWord(4)).toBe('Very dry')
  })

  it('formats rates and chances', () => {
    expect(rateText(1000)).toBe('1 in 1,000')
    expect(rateText(870, true)).toBe('about 1 in 870')
    expect(percentText(0.6325)).toBe('63%')
    expect(percentText(0.001)).toBe('<1%')
    expect(percentText(0.997)).toBe('99%+')
    expect(percentText(1)).toBe('100%')
  })
})

describe('kill counts', () => {
  const items = [{ name: "Kree'Arra", score: 120 }, { name: 'Zulrah', score: 40 }]
  it('matches the hiscores name however it is spelled, and reads a missing one as none', () => {
    expect(activityScore(items, "Kree'arra")).toBe(120)
    expect(activityScore(items, 'Vorkath')).toBe(0)
    expect(activityScore(items, null)).toBeNull()
  })
  it('uses the hiscores for a boss and the typed number for a monster they do not count', () => {
    expect(killsFor({}, itemGoalById('armadyl-helmet'), items)).toBe(120)
    expect(killsFor({ kills: 250 }, itemGoalById('abyssal-whip'), items)).toBe(250)
    expect(killsFor({}, itemGoalById('abyssal-whip'), items)).toBeNull()
  })
})

describe('the item list', () => {
  it('has unique ids, known groups and sane rates', () => {
    const ids = ITEM_GOALS.map((i) => i.id)
    expect(new Set(ids).size).toBe(ids.length)
    for (const i of ITEM_GOALS) {
      expect(ITEM_GROUPS).toContain(i.group)
      expect(i.id).toMatch(/^[a-z0-9-]{1,60}$/)
      if (i.rate != null) expect(i.rate).toBeGreaterThan(1)
      if (i.kind === 'completion') expect(i.rate).toBeNull()
    }
  })
})

describe('the solo wilderness bosses', () => {
  const solo = ITEM_GOALS.filter((i) => i.variantOf)

  it('has a ring and a Voidwaker piece for Artio, Spindel and Calvar\'ion, each counted by its own hiscores kills', () => {
    expect(solo.map((i) => `${i.label}|${i.activity}|${i.rate}`)).toEqual([
      'Tyrannical ring (Artio)|Artio|716',
      'Voidwaker hilt (Artio)|Artio|912',
      'Treasonous ring (Spindel)|Spindel|716',
      'Voidwaker gem (Spindel)|Spindel|912',
      "Ring of the gods (Calvar'ion)|Calvar'ion|716",
      "Voidwaker blade (Calvar'ion)|Calvar'ion|912",
    ])
  })

  it('keeps the item\'s own name for its price and picture, and points at the goal it is another source of, which has better odds', () => {
    for (const i of solo) {
      const first = itemGoalById(i.variantOf)
      expect(first, i.id).toBeTruthy()
      expect(i.name).toBe(first.name)
      expect(i.group).toBe('Wilderness')
      // The solo fight is easier, so its rates are lower than the multi-combat boss's.
      expect(i.rate).toBeGreaterThan(first.rate)
      expect(i.label).toBe(`${i.name} (${i.source})`)
    }
  })

  it('reads a solo boss\'s own kill count from the hiscores', () => {
    const items = [{ name: 'Artio', score: 88 }, { name: 'Callisto', score: 400 }]
    expect(killsFor({}, itemGoalById('tyrannical-ring-artio'), items)).toBe(88)
    expect(killsFor({}, itemGoalById('tyrannical-ring'), items)).toBe(400)
  })
})

describe('how hard an item is to get', () => {
  it('rates by the drop rate, harder the rarer', () => {
    const lvl = (id) => difficultyOf(itemGoalById(id)).level
    expect(lvl('abyssal-whip')).toBe(3)
    expect(lvl('twisted-bow')).toBe(4)
    expect(lvl('dragon-warhammer')).toBe(5)
    expect(difficultyOf({ rate: 128 }).label).toBe('Uncommon')
    expect(difficultyOf({ rate: 300 }).label).toBe('Rare')
    expect(difficultyOf({ rate: 1365 }).label).toBe('Extremely rare')
  })

  it('rates the capes by the fight, and says so when a rate is not one number', () => {
    expect(difficultyOf(itemGoalById('fire-cape')).label).toBe('Hard challenge')
    expect(difficultyOf(itemGoalById('infernal-cape')).level).toBe(5)
    expect(difficultyOf({ rate: null })).toMatchObject({ level: 0, label: 'Rate varies' })
  })

  it('every item has a word to show', () => {
    for (const i of ITEM_GOALS) expect(difficultyOf(i).label, i.id).toBeTruthy()
  })
})
