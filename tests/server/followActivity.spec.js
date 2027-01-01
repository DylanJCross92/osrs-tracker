import { describe, expect, it } from 'vitest'
import { activityDays, bossDays, buildActivity, clueDays, refKey, xpDays } from '../../server/src/utils/followActivity.js'

const TODAY = '2026-12-10'
// 2 PM Eastern on a December day, well inside that game day.
const at = (day) => `${day}T19:00:00Z`
const players = [{ id: 1, username: 'mo', displayName: 'Mo', badge: '', claimed: true }]
const milestone = (type, skill, value, title, day = TODAY) => ({ playerId: 1, type, skill, value, title, at: at(day) })

describe('following activity', () => {
  it("makes one line of a day's milestones, led by the biggest", () => {
    const items = buildActivity({
      players,
      today: TODAY,
      milestones: [milestone('skill_level', 'Fishing', 80, '80 Fishing'), milestone('skill_level', 'Crafting', 99, '99 Crafting'), milestone('skill_xp', 'Farming', 50_000_000, '50M Farming XP', '2026-12-09')],
    })
    expect(items.map((i) => [i.day, i.text, i.detail])).toEqual([
      [TODAY, 'reached 99 Crafting', 'Also reached 80 Fishing'],
      ['2026-12-09', 'passed 50M Farming XP', ''],
    ])
    expect(refKey(items[0].ref)).toBe('skill_level|Crafting|99')
  })

  it('lets a reached goal stand in for its milestone', () => {
    const items = buildActivity({
      players,
      today: TODAY,
      milestones: [milestone('skill_level', 'Prayer', 99, '99 Prayer')],
      goals: [{ playerId: 1, id: 7, skill: 'Prayer', targetType: 'level', target: 99, at: at(TODAY) }],
    })
    expect(items.map((i) => [i.text, i.detail, i.ref.type])).toEqual([['reached a goal', '99 Prayer', 'goal']])
  })

  it('leaves out anything older than a week', () => {
    expect(buildActivity({ players, today: TODAY, milestones: [milestone('skill_level', 'Fishing', 80, '80 Fishing', '2026-12-01')] })).toEqual([])
  })

  it('counts boss kills a day, without inventing them from a first appearance', () => {
    const row = (day, activities) => ({ playerId: 1, capturedAt: at(day), activities })
    const days = bossDays(
      [
        row('2026-11-20', { Vorkath: [500, 1], Hespori: [3, 1], 'Clue Scrolls (all)': [10, 1] }),
        row(TODAY, { Vorkath: [510, 1], Hespori: [4, 1], Zulrah: [60, 1], 'Clue Scrolls (all)': [30, 1] }),
        row(TODAY, { Vorkath: [525, 1], Zulrah: [64, 1] }),
      ],
      activityDays(TODAY),
    )
    expect(days).toHaveLength(1)
    expect(days[0].bosses).toEqual([
      { name: 'Vorkath', gained: 25, total: 525 },
      { name: 'Zulrah', gained: 4, total: 64 },
    ])
    const [item] = buildActivity({ players, today: TODAY, bosses: days })
    expect([item.text, item.detail]).toEqual(['added 25 Vorkath KC', '525 in total · plus 1 other boss'])
    expect(item.ref).toEqual({ type: 'boss_day', skill: '', value: 20261210 })
  })

  it('words a biggest day', () => {
    const [item] = buildActivity({ players, today: TODAY, bestDays: [{ playerId: 1, day: TODAY, xp: 612_000, skill: 'Firemaking' }] })
    expect([item.text, item.detail]).toEqual(['had their biggest day yet', '+612K XP, mostly Firemaking'])
  })

  it('counts completed clue scrolls by tier, never counting the total twice', () => {
    const row = (day, activities) => ({ playerId: 1, capturedAt: at(day), activities })
    const days = clueDays(
      [
        row('2026-11-20', { 'Clue Scrolls (all)': [30, 1], 'Clue Scrolls (hard)': [20, 1], 'Clue Scrolls (elite)': [5, 1] }),
        row(TODAY, { 'Clue Scrolls (all)': [35, 1], 'Clue Scrolls (hard)': [23, 1], 'Clue Scrolls (elite)': [7, 1], Zulrah: [9, 1] }),
      ],
      activityDays(TODAY),
    )
    const [item] = buildActivity({ players, today: TODAY, clues: days })
    expect([item.text, item.detail]).toEqual(['completed 5 clue scrolls', '3 hard · 2 elite'])
    expect(item.ref).toEqual({ type: 'clue_day', skill: '', value: 20261210 })
  })

  describe('a day of XP', () => {
    const reading = (day, hour, skills) => ({ playerId: 1, day, at: `${day}T${hour}:00:00Z`, skills: Object.fromEntries(Object.entries(skills).map(([k, xp]) => [k, { xp }])) })
    const yesterday = '2026-12-09'
    it('is measured from the last reading of the day before and led by the skill that gained most', () => {
      const days = xpDays([reading(yesterday, 22, { Overall: 5_000_000, Slayer: 2_000_000, Hitpoints: 1_000_000 }), reading(TODAY, 22, { Overall: 5_500_000, Slayer: 2_400_000, Hitpoints: 1_050_000 })], activityDays(TODAY))
      expect(days).toHaveLength(1)
      expect(days[0]).toMatchObject({ day: TODAY, xp: 450_000, top: { name: 'Slayer', gained: 400_000 } })
      const [item] = buildActivity({ players, today: TODAY, xp: days })
      expect([item.text, item.detail]).toEqual(['gained +450K XP', 'Mostly Slayer, +400K'])
      expect(item.ref).toEqual({ type: 'xp_day', skill: '', value: 20261210 })
      // Where the day's XP went, biggest first.
      expect(item.skills).toEqual([{ name: 'Slayer', xp: 400_000 }, { name: 'Hitpoints', xp: 50_000 }])
    })
    it('names only the skills with a real share of the day, three at most', () => {
      const days = xpDays([reading(yesterday, 22, { Overall: 9e6, Attack: 1e6, Mining: 1e6, Fishing: 1e6, Cooking: 1e6, Smithing: 1e6 }), reading(TODAY, 22, { Overall: 9e6, Attack: 1_500_000, Mining: 1_400_000, Fishing: 1_300_000, Cooking: 1_200_000, Smithing: 1_000_300 })], activityDays(TODAY))
      // Smithing gained 300 XP of 1.4M: too little to name. Attack, Mining and Fishing are the top three of the rest.
      expect(days[0].tops.map((t) => t.name)).toEqual(['Attack', 'Mining', 'Fishing'])
      expect(xpDays([reading(yesterday, 22, { Overall: 9e6, Attack: 1e6, Smithing: 1e6 }), reading(TODAY, 22, { Overall: 9e6, Attack: 1_400_000, Smithing: 1_000_300 })], activityDays(TODAY))[0].tops.map((t) => t.name)).toEqual(['Attack'])
    })
    it('leaves out a quiet day, and a gain across a long gap that is really a whole break', () => {
      expect(xpDays([reading(yesterday, 22, { Slayer: 1_000_000 }), reading(TODAY, 22, { Slayer: 1_050_000 })], activityDays(TODAY))).toEqual([])
      expect(xpDays([reading('2026-12-01', 22, { Slayer: 1_000_000 }), reading(TODAY, 22, { Slayer: 3_000_000 })], activityDays(TODAY))).toEqual([])
    })
    it('says "led by" when no skill had half of it, and gives way to a biggest day', () => {
      const days = xpDays([reading(yesterday, 22, { Mining: 0, Smithing: 0, Crafting: 0 }), reading(TODAY, 22, { Mining: 100_000, Smithing: 90_000, Crafting: 80_000 })], activityDays(TODAY))
      expect(buildActivity({ players, today: TODAY, xp: days })[0].detail).toBe('Led by Mining, +100K')
      expect(buildActivity({ players, today: TODAY, xp: days, bestDays: [{ playerId: 1, day: TODAY, xp: 270_000, skill: 'Mining' }] }).map((i) => i.ref.type)).toEqual(['best_day'])
    })
  })
})
