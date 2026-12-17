import { describe, expect, it } from 'vitest'
import { XP_MARKS, crossingDays, lineUpMilestones, matchCurves, archetypeOf, balanceOf, biggestDay, confidenceOf, daysToXp, levelOf, pairName, playStyle, quipFor, showdown, rankByStats, skillKinds, skillLikeness, statsMatch, twinHeadline, rankTwins, splitOf, thin, tierOf, whatCameNext } from '../../server/src/utils/twin.js'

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
    expect([97, 90, 80, 70, 50, 10].map((s) => tierOf(s).key)).toEqual(['identical', 'longlost', 'soulmates', 'cousins', 'relatives', 'strangers'])
    expect([tierOf(64.9).key, tierOf(64.4).key, tierOf(94.6).key]).toEqual(['cousins', 'relatives', 'identical'])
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

const NAMES = ['Attack', 'Defence', 'Strength', 'Hitpoints', 'Ranged', 'Prayer', 'Magic', 'Cooking', 'Woodcutting', 'Fletching', 'Fishing', 'Firemaking', 'Crafting', 'Smithing', 'Mining', 'Herblore', 'Agility', 'Thieving', 'Slayer', 'Farming', 'Runecraft', 'Hunter', 'Construction']
const mix = (base, over = {}) => Object.fromEntries(NAMES.map((n) => [n, { xp: over[n] ?? base }]))

describe('matching by current stats, for a player with no history', () => {
  const skiller = mix(1_000_000, { Agility: 9_000_000, Mining: 5_000_000 })
  it('scores a similar mix at a similar size high and a very different size lower', () => {
    const near = statsMatch(skiller, mix(1_100_000, { Agility: 9_500_000, Mining: 4_500_000 }))
    const huge = statsMatch(skiller, mix(20_000_000, { Agility: 180_000_000, Mining: 100_000_000 }))
    expect(near.score).toBeGreaterThan(90)
    expect(huge.likeness).toBeGreaterThan(90)
    expect(huge.score).toBeLessThan(near.score - 40)
  })
  it('ranks the closest build first and skips accounts with no XP', () => {
    const fighter = mix(500_000, { Attack: 40_000_000, Strength: 40_000_000, Defence: 20_000_000 })
    const ranked = rankByStats(skiller, [{ id: 1, skills: fighter }, { id: 2, skills: mix(1_050_000, { Agility: 8_500_000, Mining: 5_500_000 }) }, { id: 3, skills: {} }])
    expect(ranked.map((r) => r.id)).toEqual([2, 1])
  })
  it('does not claim the pace matched when the match was made from stats', () => {
    const d = { kind: 'xp', basis: 'stats', asked: false, player: { displayName: 'a' }, twin: { displayName: 'b' }, match: { score: 70 }, confidence: { level: 'stats' }, likeness: 20, alike: null, style: null }
    expect(twinHeadline(d)).toBe('I found my OSRS twin!')
  })
})

describe('twinHeadline', () => {
  const base = (over = {}) => ({ kind: 'xp', asked: false, player: { displayName: 'khint' }, twin: { displayName: 'Settled' }, match: { score: 80 }, confidence: { level: 'strong' }, alike: null, style: null, ...over })
  it('says the player found their twin, or names them when it is someone else\'s', () => {
    expect(twinHeadline(base())).toBe('I found my OSRS twin!')
    expect(twinHeadline(base(), { firstPerson: false })).toBe('Meet the OSRS twin of khint')
  })
  it('picks a themed line from the data', () => {
    expect(twinHeadline(base({ match: { score: 96 } }))).toBe('Separated at Tutorial Island.')
    expect(twinHeadline(base({ alike: { skill: 'Agility', aPct: 18, bPct: 20 } }))).toBe('Running in circles together.')
    expect(twinHeadline(base({ alike: { skill: 'Runecraft', aPct: 18, bPct: 20 } }))).toBe('United by suffering.')
    expect(twinHeadline(base({ alike: { skill: 'Mining', aPct: 18, bPct: 20 } }))).toBe('Different accounts. Same grind.')
    expect(twinHeadline(base({ alike: { skill: 'Agility', aPct: 5, bPct: 20 } }))).toBe('I found my OSRS twin!')
    expect(twinHeadline(base({ style: { a: { key: 'skiller' }, b: { key: 'fighter' } } }))).toBe('One grinds skills. The other grinds monsters.')
  })
  it('says same pace, different style when the skills barely overlap', () => {
    expect(twinHeadline(base({ likeness: 12 }))).toBe('Same pace. Different style.')
    expect(twinHeadline(base({ likeness: 70 }))).toBe('I found my OSRS twin!')
  })
  it('does not claim a twin for a thin match or when nobody is close', () => {
    expect(twinHeadline(base({ confidence: { level: 'thin' } }))).toBe('Maybe I found my OSRS twin?')
    expect(twinHeadline(base({ match: { score: 30 } }))).toBe('Nobody has grown quite like me.')
  })
  it('words evil, future and chosen pairs on their own', () => {
    expect(twinHeadline(base({ kind: 'evil', likeness: 50 }), { firstPerson: false })).toBe('khint and Settled: evil twins')
    expect(twinHeadline(base({ kind: 'future' }), { firstPerson: false })).toBe("Settled is khint's future self")
  })
  it('words a chosen pair by how alike the two turn out to be', () => {
    const pair = (score, over = {}) => twinHeadline(base({ asked: true, match: { score }, ...over }))
    expect(pair(96)).toBe('Separated at Tutorial Island.')
    expect(pair(88)).toBe('Practically the same account.')
    expect(pair(70)).toBe("More alike than you'd think.")
    expect(pair(50)).toBe('Same road, different pace.')
    expect(pair(36, { alike: { skill: 'Mining', aPct: 20, bPct: 30 } })).toBe('Not much alike, but both love Mining.')
    expect(pair(36)).toBe("Not much in common. That's the fun of it.")
    expect(pair(10)).toBe('Nothing alike. Somehow both here.')
    // A skill pair goes by the skill mix, not the curve.
    expect(twinHeadline(base({ asked: true, kind: 'skill', likeness: 36, match: { score: 0 }, alike: { skill: 'Mining', aPct: 20, bPct: 30 } }))).toBe('Not much alike, but both love Mining.')
  })
  it('words a skill twin by how alike it is, naming the shared skill', () => {
    const skill = (likeness, over = {}, opts) => twinHeadline(base({ kind: 'skill', likeness, ...over }), opts)
    expect(skill(80, { alike: { skill: 'Mining', aPct: 20, bPct: 30 } })).toBe('We both live in Mining.')
    expect(skill(80)).toBe('I found my skill twin!')
    expect(skill(80, {}, { firstPerson: false })).toBe("Meet khint's skill twin")
    expect(skill(36)).toBe('My closest skill twin is only 36% alike.')
    expect(skill(36, {}, { firstPerson: false })).toBe("khint's closest skill twin is only 36% alike.")
  })
  it('puts the gap in an evil twin headline when it is big', () => {
    expect(twinHeadline(base({ kind: 'evil', likeness: 12 }))).toBe('I found my evil twin. Only 12% alike.')
    expect(twinHeadline(base({ kind: 'evil', likeness: 12 }), { firstPerson: false })).toBe('khint and Settled: evil twins, only 12% alike')
    expect(twinHeadline(base({ kind: 'evil', likeness: 40 }))).toBe('My evil twin trains the opposite way.')
  })
})

describe('levelOf', () => {
  it('turns skill XP into a level', () => {
    expect([0, 83, 13_034_430, 13_034_431, 200_000_000].map(levelOf)).toEqual([1, 2, 98, 99, 99])
  })
})

describe('archetypeOf', () => {
  it('names a fresh account, a maxed one and a pure', () => {
    expect(archetypeOf(mix(50_000)).key).toBe('fresh')
    expect(archetypeOf(mix(13_034_431)).key).toBe('completionist')
    expect(archetypeOf(mix(5_000_000, { Attack: 20_000_000, Strength: 20_000_000, Defence: 30_000 })).key).toBe('pure')
  })
  it('does not call a skiller a pure just because Defence is low', () => {
    const skiller = mix(3_000_000, { Attack: 273_742, Strength: 100_000, Defence: 1_154, Hitpoints: 100_000, Ranged: 1_000, Prayer: 1_000, Magic: 1_000, Slayer: 1_000, Agility: 13_100_000 })
    expect(archetypeOf(skiller).key).toBe('skiller')
    expect(archetypeOf(skiller).label).toBe('The Peaceful Skiller')
  })
  it('names an account after the skill most of its XP went into, and says why', () => {
    const a = archetypeOf(mix(5_000_000, { Agility: 40_000_000 }))
    expect(a.label).toBe('The Rooftop Resident')
    expect(a.evidence).toMatch(/Agility is \d+% of all XP/)
    expect(archetypeOf(mix(5_000_000, { Slayer: 40_000_000 })).label).toBe('The Slayer Addict')
  })
  it('calls a Runecrafting grinder the masochist, and an account with little combat a peaceful skiller', () => {
    expect(archetypeOf(mix(5_000_000, { Runecraft: 40_000_000 })).label).toBe('The Masochist')
    expect(archetypeOf(mix(5_000_000, { Attack: 100_000, Strength: 100_000, Defence: 100_000, Hitpoints: 100_000, Ranged: 1000, Prayer: 1000, Magic: 1000, Slayer: 1000 })).key).toBe('skiller')
  })
  it('falls back to a balanced adventurer and says nothing without XP', () => {
    expect(archetypeOf(mix(3_000_000)).key).toBe('balanced')
    expect(archetypeOf(null)).toBeNull()
  })
})

describe('skill likeness and balance', () => {
  it('is 100 for the same mix, lower the more the XP goes to different skills', () => {
    expect(skillLikeness(mix(3_000_000), mix(1_000_000))).toBe(100)
    expect(skillLikeness(mix(3_000_000), mix(1_000_000, { Agility: 30_000_000 }))).toBeLessThan(60)
    expect(skillLikeness(null, mix(1))).toBeNull()
  })
  it('scores an even spread 100 and a lopsided one lower', () => {
    expect(balanceOf(mix(2_000_000))).toBe(100)
    expect(balanceOf(mix(100_000, { Agility: 50_000_000 }))).toBeLessThan(60)
  })
  it('picks the most alike and the least alike account of a similar size', () => {
    const mine = mix(3_000_000, { Agility: 20_000_000 })
    const total = Object.values(mine).reduce((n, v) => n + v.xp, 0)
    const pool = [
      { id: 1, skills: mix(3_000_000, { Agility: 18_000_000 }), total },
      { id: 2, skills: mix(3_000_000, { Cooking: 40_000_000 }), total },
      { id: 3, skills: mix(100, { Cooking: 500 }), total: 3000 },
    ]
    const { skill, evil } = skillKinds(mine, total, pool)
    expect(skill.id).toBe(1)
    expect(evil.id).toBe(2)
  })
})

describe('confidenceOf', () => {
  it('trusts a long, well-marked history and doubts a short one', () => {
    expect(confidenceOf({ marks: 13, span: 1500, pool: 800 }).level).toBe('strong')
    expect(confidenceOf({ marks: 8, span: 200, pool: 800 }).level).toBe('fair')
    expect(confidenceOf({ marks: 6, span: 40, pool: 800 }).level).toBe('thin')
  })
})

describe('daysToXp and biggestDay', () => {
  const DAY = 86_400_000
  const points = [0, 1, 2, 3, 10].map((d, i) => ({ t: d * DAY, xp: i * 4_000_000 }))
  it('counts days from the first reading to the XP, between readings in proportion', () => {
    expect(daysToXp(points, 6_000_000)).toBeCloseTo(1.5)
    expect(daysToXp(points, 1e12)).toBeNull()
  })
  it('has no answer when the account was already past it at the first reading', () => {
    expect(daysToXp([{ t: 0, xp: 20_000_000 }, { t: DAY, xp: 21_000_000 }], 10_000_000)).toBeNull()
  })
  it('finds the most gained across readings a day apart, ignoring longer gaps', () => {
    expect(biggestDay(points).xp).toBe(4_000_000)
    expect(biggestDay([{ t: 0, xp: 0 }, { t: 5 * DAY, xp: 9e9 }])).toBeNull()
  })
})

describe('showdown', () => {
  const DAY = 86_400_000
  const side = (perDay, first99Days, balanced = 3_000_000) => ({
    points: Array.from({ length: 200 }, (_, i) => ({ t: i * DAY, xp: 100_000 + i * perDay })),
    skills: mix(balanced),
    first99At: first99Days == null ? null : first99Days * DAY,
  })
  it('gives a point a round to the faster and bigger, with a winner at the end', () => {
    const r = showdown(side(200_000, 60), side(100_000, 120, 1_000_000))
    expect(r.rounds.map((x) => x.key)).toEqual(['first99', 'tenm', 'balance', 'bigday'])
    expect(r.rounds.find((x) => x.key === 'first99').winner).toBe('a')
    expect(r.rounds.find((x) => x.key === 'tenm').winner).toBe('a')
    expect(r.rounds.find((x) => x.key === 'bigday').winner).toBe('a')
    expect(r.score.a).toBeGreaterThanOrEqual(3)
    expect(r.winner).toBe('a')
  })
  it('leaves a round out when there is too little to go on, rather than guessing', () => {
    const r = showdown(side(200_000, null), side(100_000, 120))
    expect(r.rounds.find((x) => x.key === 'first99').winner).toBeNull()
    expect(r.scored).toBe(r.rounds.filter((x) => x.winner).length)
  })
  it('calls an identical pair a tie', () => {
    expect(showdown(side(100_000, 60), side(100_000, 60)).winner).toBe('tie')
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
