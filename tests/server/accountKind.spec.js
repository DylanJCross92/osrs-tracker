import { describe, expect, it } from 'vitest'
import { BUILD_CAPS, accountTypeOf, buildFromStats, detectAccountType, isFreeToPlay, rankTableFor } from '../../server/src/utils/accountKind.js'
import { byActivity } from '../../server/src/services/leaderboard.service.js'
import { BUILDS } from '../../src/data/builds.js'
import { F2P_SKILLS } from '../../src/data/plannerMilestones.js'
import { SKILL_NAMES } from '../../src/utils/osrsSkills.js'

// Every skill at 1 (Hitpoints 10), with some raised.
const stats = (raised = {}) => Object.fromEntries(SKILL_NAMES.map((s) => [s, { level: raised[s] ?? (s === 'Hitpoints' ? 10 : 1) }]))
const total = (skills) => Object.values(skills).reduce((n, s) => n + s.level, 0)
const build = (raised, declared) => buildFromStats(stats(raised), total(stats(raised)), declared)

describe('builds on the leaderboards', () => {
  it('keeps the same limits as the planner', () => {
    for (const [key, caps] of Object.entries(BUILD_CAPS)) expect(caps).toEqual(BUILDS.find((b) => b.key === key).caps)
  })
  it('reads a skiller, a pure and a zerker from the levels', () => {
    expect(build({ Mining: 80, Fishing: 70 })).toBe('skiller')
    expect(build({ Attack: 60, Strength: 80, Hitpoints: 70 })).toBe('pure')
    expect(build({ Attack: 60, Strength: 80, Defence: 45, Hitpoints: 75, Prayer: 52 })).toBe('zerker')
    expect(build({ Attack: 60, Strength: 80, Defence: 70 })).toBe('main')
    expect(build({ Attack: 60, Strength: 80, Prayer: 70 })).toBe('main')
  })
  it('does not call a barely played account a skiller or a pure', () => {
    expect(build({})).toBe('main')
    expect(build({ Attack: 5, Strength: 5 })).toBe('main')
    expect(buildFromStats(undefined, 0)).toBe('main')
  })
  it('takes the owner at their word only while the levels still fit', () => {
    expect(build({ Attack: 20 }, 'pure')).toBe('pure')
    expect(build({ Attack: 60, Strength: 80, Defence: 70 }, 'pure')).toBe('main')
  })
  it('knows a free-to-play account by its untouched members skills', () => {
    const f2p = Object.fromEntries(F2P_SKILLS.map((s) => [s, 40]))
    expect(isFreeToPlay(stats(f2p), total(stats(f2p)))).toBe(true)
    for (const skill of SKILL_NAMES.filter((s) => !F2P_SKILLS.includes(s))) {
      const one = stats({ ...f2p, [skill]: 20 })
      expect(isFreeToPlay(one, total(one))).toBe(false)
    }
    // Levels in the overall that no listed skill accounts for.
    expect(isFreeToPlay(stats(f2p), total(stats(f2p)) + 40)).toBe(false)
    expect(isFreeToPlay(stats(), total(stats()))).toBe(false)
  })
})

describe('account types', () => {
  it('reads the ironman hiscores', () => {
    expect(detectAccountType({ ironman: null })).toBe('regular')
    expect(detectAccountType({ main: 50_000_000, ironman: 50_000_000, hardcore: null, ultimate: null })).toBe('ironman')
    expect(detectAccountType({ main: 50_000_000, ironman: 50_000_000, hardcore: 50_000_000, ultimate: null })).toBe('hardcore')
    expect(detectAccountType({ main: 50_000_000, ironman: 50_000_000, hardcore: null, ultimate: 50_000_000 })).toBe('ultimate')
    // A hardcore who died, and an ironman who stopped being one.
    expect(detectAccountType({ main: 90_000_000, ironman: 90_000_000, hardcore: 40_000_000 })).toBe('ironman')
    expect(detectAccountType({ main: 90_000_000, ironman: 40_000_000, hardcore: 40_000_000 })).toBe('regular')
  })
  it('does not mistake tables that are slightly out of step for a lost status', () => {
    // An ironman who is playing: the normal table was refreshed a moment before the ironman one.
    expect(detectAccountType({ main: 157_107_478, ironman: 157_050_000, hardcore: null, ultimate: null })).toBe('ironman')
    expect(detectAccountType({ main: 157_107_478, ironman: 157_107_478, hardcore: 157_000_000, ultimate: null })).toBe('hardcore')
  })
  it('reads ranks from the ironman table for any kind of ironman', () => {
    expect(rankTableFor('ironman')).toBe('ironman')
    expect(rankTableFor('hardcore')).toBe('hardcore')
    expect(rankTableFor('ultimate')).toBe('ultimate')
    expect(rankTableFor('regular')).toBeNull()
    expect(rankTableFor('group')).toBeNull()
    expect(rankTableFor(null)).toBeNull()
  })
  it('prefers the hiscores to what was said, except for a group ironman', () => {
    expect(accountTypeOf('regular', 'standard')).toBe('regular')
    expect(accountTypeOf(null, 'hardcore')).toBe('hardcore')
    expect(accountTypeOf('regular', 'group')).toBe('group')
    expect(accountTypeOf('ultimate', null)).toBe('ultimate')
    expect(accountTypeOf(null, null)).toBe('regular')
  })
})

describe('boss and clue boards', () => {
  it('turns each player’s scores into a board per activity', () => {
    const boards = byActivity([
      { player_id: 1, activities: { Zulrah: [50, 10], 'Clue Scrolls (all)': [3, null] } },
      { player_id: 2, activities: { Zulrah: [9, 99], Broken: [] } },
    ])
    expect(boards.get('Zulrah')).toEqual({ 1: 50, 2: 9 })
    expect(boards.get('Clue Scrolls (all)')).toEqual({ 1: 3 })
    expect(boards.has('Broken')).toBe(false)
  })
})
