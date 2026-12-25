// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { balancedSplit, baselineFrom, boardNeeds, centreOf, cleanBingoInput, cleanProof, cleanTile, completedLines, describeTile, goalOf, memberContribution, memberStats, ranking, teamProgress, winnerOf } from '../../server/src/utils/bingo.js'

const SKILLS = ['Overall', 'Attack', 'Mining', 'Slayer']
const NOW = new Date('2026-12-24T12:00:00Z')
const iso = (h) => new Date(NOW.getTime() + h * 3_600_000).toISOString()

const manual = (note) => ({ kind: 'manual', note })
const board = (size, over = {}) => Array.from({ length: size * size }, (_, i) => over[i] || manual(`Do thing ${i}`))
const input = (over = {}) => ({
  title: 'Winter bingo',
  mode: 'team',
  size: 3,
  startsAt: iso(1),
  endsAt: iso(48),
  tiles: board(3),
  teams: [{ name: 'Red', players: ['A', 'b'] }, { name: 'Blue', players: ['c'] }],
  ...over,
})

describe('checking a tile', () => {
  it('accepts each kind with a sane target', () => {
    expect(cleanTile({ kind: 'activity', name: 'Zulrah', target: 25 }, SKILLS).tile).toEqual({ kind: 'activity', name: 'Zulrah', target: 25, note: '' })
    expect(cleanTile({ kind: 'skill_xp', name: 'Mining', target: 500000 }, SKILLS).ok).toBe(true)
    expect(cleanTile({ kind: 'skill_level', name: 'Slayer', target: 90 }, SKILLS).ok).toBe(true)
    expect(cleanTile({ kind: 'manual', note: '  Get a   pet ' }, SKILLS).tile.note).toBe('Get a pet')
  })
  it('refuses bad ones', () => {
    expect(cleanTile({ kind: 'nope' }, SKILLS).ok).toBe(false)
    expect(cleanTile({ kind: 'manual', note: 'x' }, SKILLS).ok).toBe(false)
    expect(cleanTile({ kind: 'activity', name: 'League Points', target: 5 }, SKILLS).ok).toBe(false)
    expect(cleanTile({ kind: 'activity', name: 'Made Up Boss', target: 5 }, SKILLS, ['Zulrah']).ok).toBe(false)
    expect(cleanTile({ kind: 'activity', name: 'Zulrah', target: 0 }, SKILLS).ok).toBe(false)
    expect(cleanTile({ kind: 'skill_xp', name: 'Overall', target: 5 }, SKILLS).ok).toBe(false)
    expect(cleanTile({ kind: 'skill_xp', name: 'Mining', target: 999_999_999 }, SKILLS).ok).toBe(false)
    expect(cleanTile({ kind: 'skill_level', name: 'Mining', target: 100 }, SKILLS).ok).toBe(false)
    expect(cleanTile({ kind: 'skill_level', name: 'Mining', target: 1 }, SKILLS).ok).toBe(false)
  })
})

describe('checking a new bingo', () => {
  it('accepts a team bingo', () => {
    const r = cleanBingoInput(input(), SKILLS, NOW)
    expect(r.ok).toBe(true)
    expect(r.value.tiles).toHaveLength(9)
    expect(r.value.teams[0].players).toEqual(['a', 'b'])
  })
  it('puts a free square in the middle of an odd board only when asked', () => {
    expect(centreOf(3)).toBe(4)
    expect(centreOf(4)).toBe(-1)
    const withFree = cleanBingoInput(input({ freeCentre: true, tiles: board(3, { 4: { kind: 'junk' } }) }), SKILLS, NOW)
    expect(withFree.ok).toBe(true)
    expect(withFree.value.tiles[4].kind).toBe('free')
    expect(cleanBingoInput(input({ size: 4, freeCentre: true, tiles: board(4) }), SKILLS, NOW).value.tiles.some((t) => t.kind === 'free')).toBe(false)
  })
  it('needs the right number of tiles and no repeats', () => {
    expect(cleanBingoInput(input({ tiles: board(3).slice(1) }), SKILLS, NOW).error).toMatch(/9 tiles/)
    expect(cleanBingoInput(input({ tiles: board(3, { 1: manual('Do thing 0') }) }), SKILLS, NOW).error).toMatch(/repeats/)
    expect(cleanBingoInput(input({ tiles: board(3, { 2: { kind: 'activity', name: 'Zulrah', target: 0 } }) }), SKILLS, NOW).error).toMatch(/^Tile 3/)
  })
  it('checks the size, title and times', () => {
    expect(cleanBingoInput(input({ size: 2 }), SKILLS, NOW).ok).toBe(false)
    expect(cleanBingoInput(input({ size: 8 }), SKILLS, NOW).ok).toBe(false)
    expect(cleanBingoInput(input({ title: 'x' }), SKILLS, NOW).ok).toBe(false)
    expect(cleanBingoInput(input({ mode: 'duo' }), SKILLS, NOW).ok).toBe(false)
    expect(cleanBingoInput(input({ startsAt: iso(-5) }), SKILLS, NOW).error).toMatch(/passed/)
    expect(cleanBingoInput(input({ endsAt: iso(1.5) }), SKILLS, NOW).error).toMatch(/at least/)
    expect(cleanBingoInput(input({ endsAt: iso(24 * 70) }), SKILLS, NOW).error).toMatch(/at most/)
  })
  it('checks the teams', () => {
    expect(cleanBingoInput(input({ teams: [{ name: 'Red', players: ['a'] }] }), SKILLS, NOW).error).toMatch(/two teams/)
    expect(cleanBingoInput(input({ teams: [{ name: 'Red', players: ['a'] }, { name: 'red', players: ['b'] }] }), SKILLS, NOW).error).toMatch(/Two teams/)
    expect(cleanBingoInput(input({ teams: [{ name: 'Red', players: ['a'] }, { name: 'Blue', players: ['A'] }] }), SKILLS, NOW).error).toMatch(/more than one team/)
    expect(cleanBingoInput(input({ teams: [{ name: 'Red', players: ['a'] }, { name: 'Blue', players: [] }] }), SKILLS, NOW).error).toMatch(/no players/)
  })
  it('accepts a solo bingo, optionally narrowed to some players', () => {
    expect(cleanBingoInput(input({ mode: 'solo', teams: undefined }), SKILLS, NOW).value.players).toBeNull()
    expect(cleanBingoInput(input({ mode: 'solo', players: ['A', 'b', 'a'] }), SKILLS, NOW).value.players).toEqual(['a', 'b'])
    expect(cleanBingoInput(input({ mode: 'solo', players: ['a'] }), SKILLS, NOW).ok).toBe(false)
  })
})

describe('counting progress', () => {
  const zulrah = { kind: 'activity', name: 'Zulrah', target: 10 }
  const mining = { kind: 'skill_xp', name: 'Mining', target: 1000 }
  const slayer = { kind: 'skill_level', name: 'Slayer', target: 90 }
  const snap = (z, xp, lvl) => ({ skills: { Mining: { xp, level: 60 }, Slayer: { xp: 0, level: lvl } }, activities: z == null ? {} : { Zulrah: [z, 1] } })
  const tiles = [zulrah, mining, slayer, manual('x')]

  it('lists what a board needs and takes a baseline of only that', () => {
    expect(boardNeeds(tiles)).toEqual({ skills: ['Mining', 'Slayer'], activities: ['Zulrah'] })
    expect(baselineFrom(tiles, snap(4, 5000, 89))).toEqual({ skills: { Mining: 5000, Slayer: 0 }, levels: { Mining: 60, Slayer: 89 }, activities: { Zulrah: 4 } })
    expect(baselineFrom(tiles, null)).toBeNull()
  })
  it('counts a boss with no score yet as zero', () => {
    expect(baselineFrom([zulrah], snap(null, 0, 1)).activities.Zulrah).toBe(0)
  })
  it('counts what was gained since the start', () => {
    const base = baselineFrom(tiles, snap(4, 5000, 89))
    expect(memberContribution(zulrah, base, snap(9, 5000, 89))).toBe(5)
    expect(memberContribution(mining, base, snap(4, 5600, 89))).toBe(600)
    expect(memberContribution(zulrah, base, snap(2, 5000, 89))).toBe(0)
  })
  it('counts a level only when it was reached during the event', () => {
    expect(memberContribution(slayer, baselineFrom(tiles, snap(0, 0, 89)), snap(0, 0, 90))).toBe(1)
    expect(memberContribution(slayer, baselineFrom(tiles, snap(0, 0, 90)), snap(0, 0, 92))).toBe(0)
    expect(memberContribution(slayer, baselineFrom(tiles, snap(0, 0, 80)), snap(0, 0, 85))).toBe(0)
  })
  it('cannot tell without a baseline or a current reading', () => {
    expect(memberContribution(zulrah, null, snap(1, 1, 1))).toBeNull()
    expect(memberContribution(zulrah, baselineFrom(tiles, snap(1, 1, 1)), null)).toBeNull()
    expect(memberContribution(manual('x'), baselineFrom(tiles, snap(1, 1, 1)), snap(1, 1, 1))).toBeNull()
  })
  it('adds teammates up, and a level counts once for the team', () => {
    const a = { baseline: baselineFrom(tiles, snap(0, 0, 80)), snap: snap(6, 0, 90) }
    const b = { baseline: baselineFrom(tiles, snap(0, 0, 80)), snap: snap(5, 0, 91) }
    expect(teamProgress(zulrah, [a, b])).toEqual({ progress: 11, goal: 10, done: true })
    expect(teamProgress(zulrah, [a])).toEqual({ progress: 6, goal: 10, done: false })
    expect(teamProgress(slayer, [a, b]).done).toBe(true)
    expect(goalOf(slayer)).toBe(1)
    expect(teamProgress(zulrah, [{ baseline: null, snap: null }])).toEqual({ progress: 0, goal: 10, done: false })
  })
})

describe('lines on the board', () => {
  it('counts rows, columns and diagonals', () => {
    expect(completedLines(3, new Set())).toBe(0)
    expect(completedLines(3, new Set([0, 1, 2]))).toBe(1)
    expect(completedLines(3, new Set([0, 3, 6]))).toBe(1)
    expect(completedLines(3, new Set([0, 4, 8]))).toBe(1)
    expect(completedLines(3, new Set([2, 4, 6]))).toBe(1)
    expect(completedLines(3, new Set([0, 1, 2, 3, 4, 5, 6, 7, 8]))).toBe(8)
    expect(completedLines(3, new Set([0, 1, 3]))).toBe(0)
  })
})

describe('ranking teams', () => {
  const team = (id, name, positions, lastDoneAt = null) => ({ id, name, done: new Set(positions), lastDoneAt })
  it('puts a full board first, then the most tiles, then the earliest finisher', () => {
    const rows = ranking(3, [
      team(1, 'A', [0, 1, 2], '2026-12-25T10:00:00Z'),
      team(2, 'B', [0, 1, 2], '2026-12-25T09:00:00Z'),
      team(3, 'C', [0, 1, 2, 3, 4, 5, 6, 7, 8], '2026-12-26T00:00:00Z'),
      team(4, 'D', []),
    ])
    expect(rows.map((r) => r.name)).toEqual(['C', 'B', 'A', 'D'])
    expect(rows[0]).toMatchObject({ rank: 1, blackout: true, tiles: 9, lines: 8 })
    expect(rows.map((r) => r.rank)).toEqual([1, 2, 3, 4])
  })
  it('lets teams that are level in every way share a rank', () => {
    const rows = ranking(3, [team(1, 'A', [0], null), team(2, 'B', [1], null)])
    expect(rows.map((r) => r.rank)).toEqual([1, 1])
  })
  it('has no winner when nothing was completed', () => {
    expect(winnerOf(ranking(3, [team(1, 'A', []), team(2, 'B', [])]))).toBeNull()
    expect(winnerOf(ranking(3, [team(1, 'A', [4], '2026-12-25T00:00:00Z'), team(2, 'B', [])])).name).toBe('A')
  })
})

describe('proof links and splitting players', () => {
  it('accepts only normal https links', () => {
    expect(cleanProof('')).toBe('')
    expect(cleanProof('https://i.imgur.com/abc.png')).toBe('https://i.imgur.com/abc.png')
    expect(cleanProof('http://example.com')).toBeNull()
    expect(cleanProof('javascript:alert(1)')).toBeNull()
    expect(cleanProof('not a link')).toBeNull()
    expect(cleanProof(`https://example.com/${'a'.repeat(300)}`)).toBeNull()
  })
  it('splits players into near-equal teams with the levels balanced', () => {
    const players = [2000, 1900, 1800, 1700, 1600, 1500, 1400].map((level, i) => ({ id: i, level }))
    const teams = balancedSplit(players, 3)
    expect(teams.map((t) => t.length).sort()).toEqual([2, 2, 3])
    // The teams of two get a strong and a weak player each; the team of three gets the weakest leftover.
    const pairs = teams.filter((t) => t.length === 2).map((t) => t.reduce((s, p) => s + p.level, 0))
    expect(pairs).toEqual([3500, 3500])
    expect(teams.flat()).toHaveLength(7)
  })
})

describe('describing a tile', () => {
  it('uses the units people say', () => {
    expect(describeTile({ kind: 'activity', name: 'Zulrah', target: 25 })).toBe('25 Zulrah kills')
    expect(describeTile({ kind: 'activity', name: 'Clue Scrolls (hard)', target: 10 })).toBe('10 Clue Scrolls (hard) clues')
    expect(describeTile({ kind: 'skill_xp', name: 'Mining', target: 500000 })).toBe('500K Mining XP')
    expect(describeTile({ kind: 'skill_level', name: 'Slayer', target: 90 })).toBe('Reach 90 Slayer')
    expect(describeTile({ kind: 'manual', note: 'Get a pet' })).toBe('Get a pet')
  })
})

describe('what one player added to the board', () => {
  const tiles = [
    { id: 1, kind: 'skill_xp', name: 'Mining', target: 500000 },
    { id: 2, kind: 'skill_xp', name: 'Mining', target: 1000000 },
    { id: 3, kind: 'activity', name: 'Zulrah', target: 25 },
    { id: 4, kind: 'skill_level', name: 'Slayer', target: 90 },
  ]
  const baseline = { skills: { Mining: 1000 }, levels: { Slayer: 89 }, activities: { Zulrah: 100 } }
  const snap = { skills: { Mining: { xp: 301000, level: 70 }, Slayer: { xp: 5, level: 90 } }, activities: { Zulrah: [112, 1] } }

  it('lists the tiles they moved and totals xp, kills and levels once each', () => {
    const s = memberStats(tiles, baseline, snap)
    expect(s.gains).toEqual({ 1: 300000, 2: 300000, 3: 12, 4: 1 })
    expect(s.xp).toBe(300000)
    expect(s.kills).toBe(12)
    expect(s.levels).toBe(1)
  })

  it('is unknown without starting numbers or a reading', () => {
    expect(memberStats(tiles, null, snap)).toBeNull()
    expect(memberStats(tiles, baseline, null)).toBeNull()
  })

  it('leaves out tiles they did not move', () => {
    expect(memberStats(tiles, baseline, { skills: { Mining: { xp: 1000, level: 70 } }, activities: { Zulrah: [100, 1] } }).gains).toEqual({})
  })
})
