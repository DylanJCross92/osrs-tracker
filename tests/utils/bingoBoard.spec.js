import { describe, it, expect } from 'vitest'
import { BOARD_SIZES, balancedSplit, blankBoard, buildBingoBody, centreOf, progressText, randomBoard, tileReady, tileTitle } from '@/utils/bingoBoard'

const seeded = (seed = 7) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646

describe('putting a tile into words', () => {
  it('reads each kind', () => {
    expect(tileTitle({ kind: 'activity', name: 'Zulrah', target: 25 })).toBe('25 Zulrah kills')
    expect(tileTitle({ kind: 'activity', name: 'Zulrah', target: 1 })).toBe('1 Zulrah kill')
    expect(tileTitle({ kind: 'skill_xp', name: 'Mining', target: 500000 })).toBe('500K Mining XP')
    expect(tileTitle({ kind: 'skill_level', name: 'Slayer', target: 90 })).toBe('Reach 90 Slayer')
    expect(tileTitle({ kind: 'manual', note: 'Get a pet' })).toBe('Get a pet')
    expect(tileTitle({ kind: 'free' })).toBe('Free square')
    expect(tileTitle({ kind: 'activity', name: '', target: 5 })).toBe('')
  })
  it('knows when a tile is finished', () => {
    expect(tileReady({ kind: 'manual', note: 'x' })).toBe(false)
    expect(tileReady({ kind: 'manual', note: 'Get a pet' })).toBe(true)
    expect(tileReady({ kind: 'activity', name: 'Zulrah', target: 0 })).toBe(false)
    expect(tileReady({ kind: 'activity', name: '', target: 5 })).toBe(false)
    expect(tileReady({ kind: 'skill_level', name: 'Slayer', target: 1 })).toBe(false)
    expect(tileReady({ kind: 'skill_level', name: 'Slayer', target: 90 })).toBe(true)
  })
})

describe('boards', () => {
  it('has a centre only on an odd board', () => {
    expect(centreOf(5)).toBe(12)
    expect(centreOf(4)).toBe(-1)
  })
  it('fills a random board with finished, different tiles', () => {
    for (const size of BOARD_SIZES) {
      const tiles = randomBoard(size, seeded(size))
      expect(tiles).toHaveLength(size * size)
      expect(tiles.every(tileReady)).toBe(true)
      expect(new Set(tiles.map((t) => `${t.kind}|${t.name}|${t.target}|${t.note}`)).size).toBe(size * size)
    }
  })
})

describe('building the request', () => {
  const form = (over = {}) => ({
    title: 'Winter bingo',
    mode: 'team',
    size: 3,
    freeCentre: true,
    tiles: randomBoard(3, seeded(3)),
    teams: [{ name: 'Red', players: ['a'] }, { name: 'Blue', players: ['b'] }, { name: 'Empty', players: [] }],
    startDate: '2026-12-25',
    startTime: '10:00',
    endDate: '2026-12-27',
    endTime: '10:00',
    ...over,
  })
  it('sends the tiles with a free centre, and only the teams that have players', () => {
    const r = buildBingoBody(form())
    expect(r.ok).toBe(true)
    expect(r.body.tiles).toHaveLength(9)
    expect(r.body.tiles[4]).toEqual({ kind: 'free' })
    expect(r.body.teams.map((t) => t.name)).toEqual(['Red', 'Blue'])
    expect(r.body.size).toBe(3)
  })
  it('sends manual tiles as notes and number targets as numbers', () => {
    const tiles = blankBoard(3).map((_, i) => (i % 2 ? { kind: 'activity', name: 'Zulrah', target: '25', note: '' } : { kind: 'manual', name: '', target: '', note: ` Do ${i} ` }))
    const r = buildBingoBody(form({ tiles, freeCentre: false }))
    expect(r.body.tiles[0]).toEqual({ kind: 'manual', note: 'Do 0' })
    expect(r.body.tiles[1]).toEqual({ kind: 'activity', name: 'Zulrah', target: 25 })
  })
  it('says what is missing', () => {
    expect(buildBingoBody(form({ title: 'x' })).error).toMatch(/title/)
    expect(buildBingoBody(form({ tiles: blankBoard(3) })).error).toMatch(/Tile 1 is not finished/)
    expect(buildBingoBody(form({ endDate: '2026-12-24' })).error).toMatch(/end has to come after/)
    expect(buildBingoBody(form({ startDate: '' })).error).toMatch(/start/)
    expect(buildBingoBody(form({ teams: [{ name: 'Red', players: ['a'] }] })).error).toMatch(/two teams/)
  })
  it('needs no teams for a solo bingo', () => {
    const r = buildBingoBody(form({ mode: 'solo', teams: [] }))
    expect(r.ok).toBe(true)
    expect(r.body.teams).toBeUndefined()
  })
})

describe('dealing players into teams', () => {
  it('makes near-equal teams with balanced strength', () => {
    const players = [2000, 1900, 1800, 1700, 1600, 1500].map((level, i) => ({ username: `p${i}`, level }))
    const teams = balancedSplit(players, 2)
    expect(teams.map((t) => t.length)).toEqual([3, 3])
    const sums = teams.map((t) => t.reduce((s, p) => s + p.level, 0))
    expect(Math.abs(sums[0] - sums[1])).toBeLessThanOrEqual(100)
  })
})

describe('progress text', () => {
  it('shows progress against the goal, capped, with big numbers shortened', () => {
    expect(progressText({ progress: 12, goal: 25 })).toBe('12 / 25')
    expect(progressText({ progress: 30, goal: 25 })).toBe('25 / 25')
    expect(progressText({ progress: 250000, goal: 500000 })).toBe('250K / 500K')
    expect(progressText(undefined)).toBe('')
  })
})
