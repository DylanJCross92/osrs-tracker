import { describe, expect, it } from 'vitest'
import { activityDays, bossDays, buildActivity, refKey } from '../../server/src/utils/followActivity.js'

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
})
