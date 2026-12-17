import { describe, expect, it } from 'vitest'
import { XP_MARKS, crossingDays, lineUpMilestones, matchCurves, pairName, playStyle, quipFor, rankTwins, splitOf, thin, tierOf, whatCameNext } from '../../server/src/utils/twin.js'

const DAY = 86_400_000
// An account that gains `perDay` XP a day from `start`, read once a week.
const account = (start, perDay, { weeks = 150, from = 0 } = {}) => Array.from({ length: weeks }, (_, w) => ({ t: start + w * 7 * DAY, xp: from + w * 7 * perDay }))
const T0 = Date.UTC(2023, 0, 1)

describe('crossingDays', () => {
  it('places each mark between the readings either side of it', () => {
    const days = crossingDays([{ t: 0, xp: 0 }, { t: 10 * DAY, xp: 2_000_000 }, { t: 20 * DAY, xp: 4_000_000 }])
    expect(days[XP_MARKS.indexOf(1_000_000)]).toBe(5)
    expect(days[XP_MARKS.indexOf(3_000_000)]).toBe(15)
  })
  it('leaves marks the account already had when first seen, and ones it has not reached, as unknown', () => {
    const days = crossingDays([{ t: 0, xp: 5_000_000 }, { t: 10 * DAY, xp: 6_000_000 }])
    expect(days[XP_MARKS.indexOf(2_000_000)]).toBeNull()
    expect(days[XP_MARKS.indexOf(5_000_000)]).toBeNull()
    expect(days[XP_MARKS.indexOf(10_000_000)]).toBeNull()
  })
  it('knows nothing from a single reading', () => {
    expect(crossingDays([{ t: 0, xp: 10 }]).every((d) => d == null)).toBe(true)
  })
})

describe('matchCurves', () => {
  const a = crossingDays(account(T0, 40_000))
  it('says how far behind a twin is, and that they match', () => {
    const b = crossingDays(account(T0 + 41 * DAY, 40_000))
    const m = matchCurves(a, b)
    expect(m.lag).toBe(41)
    expect(m.score).toBeGreaterThan(90)
  })
  it('gives a negative gap for a twin who is ahead', () => {
    const b = crossingDays(account(T0 - 30 * DAY, 40_000))
    expect(matchCurves(a, b).lag).toBe(-30)
  })
  it('scores someone who sped up and slowed down much lower than a steady twin', () => {
    const wobbly = crossingDays(account(T0, 40_000).map((p, i) => ({ t: p.t, xp: p.xp * (i % 40 < 20 ? 1 : 1.6) })))
    const steady = crossingDays(account(T0 + 20 * DAY, 40_000))
    expect(matchCurves(a, wobbly).score).toBeLessThan(matchCurves(a, steady).score)
  })
  it('matches accounts with only a month or two of history', () => {
    const young = (shift) => crossingDays(account(T0 + shift * DAY, 300_000, { weeks: 10 }))
    const m = matchCurves(young(0), young(5))
    expect(m.span).toBeGreaterThanOrEqual(30)
    expect(m.span).toBeLessThan(90)
    expect(m.lag).toBe(5)
  })
  it('does not match when there is too little in common', () => {
    expect(matchCurves(a, crossingDays([{ t: 0, xp: 0 }, { t: DAY, xp: 600_000 }]))).toBeNull()
  })
})

describe('rankTwins', () => {
  it('puts the closest first and leaves out accounts it cannot compare', () => {
    const a = crossingDays(account(T0, 40_000))
    const pool = [
      { id: 1, days: crossingDays(account(T0 + 400 * DAY, 90_000)) },
      { id: 2, days: crossingDays(account(T0 + 12 * DAY, 40_000)) },
      { id: 3, days: crossingDays([{ t: 0, xp: 0 }, { t: DAY, xp: 600_000 }]) },
    ]
    expect(rankTwins(a, pool).map((r) => r.id)).toEqual([2, 1])
  })
})

describe('tierOf', () => {
  it('names the closeness', () => {
    expect([95, 80, 60, 10].map((s) => tierOf(s).key)).toEqual(['identical', 'twins', 'cousins', 'strangers'])
  })
})

describe('pairName and splitOf', () => {
  const lumber = { Woodcutting: { xp: 60_000_000 }, Slayer: { xp: 10_000_000 }, Farming: { xp: 5_000_000 } }
  it('names a pair for the skill both gave the most of their XP to', () => {
    expect(pairName(lumber, { Woodcutting: { xp: 50_000_000 }, Fishing: { xp: 4_000_000 } }).name).toBe('The Lumberjack Twins')
  })
  it('is plain when they have nothing in common', () => {
    expect(pairName({ Mining: { xp: 9_000_000 } }, { Fishing: { xp: 9_000_000 } }).name).toBe('The Twins')
    expect(pairName({}, {}).name).toBe('The Twins')
  })
  it('finds where each went further', () => {
    const s = splitOf({ Slayer: { xp: 8_000_000 }, Farming: { xp: 1_000_000 } }, { Slayer: { xp: 2_000_000 }, Farming: { xp: 5_000_000 } })
    expect(s.a).toMatchObject({ skill: 'Slayer', diff: 6_000_000, phrase: 'monster hunting' })
    expect(s.b).toMatchObject({ skill: 'Farming', diff: 4_000_000 })
  })
  it('keeps quiet about small differences', () => {
    expect(splitOf({ Slayer: { xp: 1_100_000 } }, { Slayer: { xp: 1_000_000 } }).a).toBeNull()
  })
})

describe('playStyle', () => {
  const skills = (combat, other) => ({ Attack: { xp: combat }, Strength: { xp: combat }, Cooking: { xp: other }, Fishing: { xp: other } })
  it('calls an account with little combat XP a skiller, a maxed one an all-rounder and a combat-heavy one a fighter', () => {
    expect(playStyle(skills(100_000, 5_000_000)).key).toBe('skiller')
    expect(playStyle(skills(3_500_000, 6_500_000)).key).toBe('allrounder')
    expect(playStyle(skills(9_000_000, 1_000_000)).key).toBe('fighter')
  })
  it('reports the combat share and the skill most of the XP went into', () => {
    const s = playStyle({ Woodcutting: { xp: 8_000_000 }, Attack: { xp: 1_000_000 }, Cooking: { xp: 1_000_000 } })
    expect(s.combatPct).toBe(10)
    expect(s.top).toEqual({ skill: 'Woodcutting', name: 'Lumberjack' })
  })
  it('says nothing for an account with no XP to go on', () => {
    expect(playStyle(null)).toBeNull()
    expect(playStyle({})).toBeNull()
  })
})

describe('lineUpMilestones', () => {
  const m = (type, value, day, skill = '') => ({ type, skill, value, at: day * DAY })
  it('lines up the milestones both have and says how far behind each was', () => {
    const rows = lineUpMilestones(
      [m('skill_level', 99, 100, 'Woodcutting'), m('total_level', 1500, 200), m('total_xp', 100_000_000, 300)],
      [m('skill_level', 99, 140, 'Woodcutting'), m('total_level', 1500, 241), m('total_xp', 100_000_000, 340)],
    )
    expect(rows.map((r) => r.key)).toEqual(['first99', 'level:1500', 'xp:100000000'])
    expect(rows.map((r) => r.lag)).toEqual([40, 41, 40])
  })
  it('skips milestones only one of them has, and ones with no known date', () => {
    const rows = lineUpMilestones([m('total_level', 1500, 200), m('total_level', 2000, 400)], [m('total_level', 1500, 210), { type: 'total_level', skill: '', value: 2000, at: null }])
    expect(rows.map((r) => r.key)).toEqual(['level:1500'])
  })
  it('calls out a same day finish', () => {
    expect(quipFor('level:1500', 0)).toBe('Same day. Spooky.')
  })
})

describe('whatCameNext', () => {
  const points = [{ t: 0, xp: 0 }, { t: 100 * DAY, xp: 10_000_000 }, { t: 300 * DAY, xp: 40_000_000 }]
  it('lists what the twin did after they were where you are now', () => {
    const next = whatCameNext(points, 10_000_000, [{ title: '99 Fletching', at: 103 * DAY }, { title: '2,000 total level', at: 108 * DAY }, { title: 'old', at: 50 * DAY }])
    expect(next).toEqual([{ title: '99 Fletching', inDays: 3 }, { title: '2,000 total level', inDays: 8 }])
  })
  it('has nothing when they never got that far', () => {
    expect(whatCameNext(points, 90_000_000, [{ title: 'x', at: 400 * DAY }])).toEqual([])
  })
})

describe('thin', () => {
  it('keeps the first and last points', () => {
    const pts = Array.from({ length: 1000 }, (_, i) => ({ t: i, xp: i }))
    const out = thin(pts, 100)
    expect(out).toHaveLength(100)
    expect(out[0]).toBe(pts[0])
    expect(out[99]).toBe(pts[999])
  })
})
