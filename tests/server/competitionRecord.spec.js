import { describe, expect, it } from 'vitest'
import { competitionRecord } from '../../server/src/utils/competitionRecord.js'

const ME = 1
let n = 0
const day = (d) => new Date(Date.UTC(2026, 10, d)).toISOString()
// A finished competition where I placed `rank` with `gain`, among `field` players (the others always gained something).
function comp({ rank = 1, gain = 1000, field = 4, official = false, metric = 'skill_xp', skill = 'Mining', ends = 10, pendingMe = false } = {}) {
  const others = Array.from({ length: field - 1 }, (_, i) => ({ playerId: 100 + i, username: `o${i}`, displayName: `O${i}`, rank: i + 1 < rank ? i + 1 : i + 2, gain: 500 + i, pending: false }))
  const me = { playerId: ME, username: 'me', displayName: 'Me', rank, gain, pending: pendingMe }
  return { id: ++n, title: `C${n}`, metric, skill: metric === 'overall_xp' ? '' : skill, ends_at: day(ends), results: [me, ...others], official, clan_name: official ? 'TickGains Weekly' : 'Ore Brothers' }
}
const by = (r, key) => r.achievements.find((a) => a.key === key)

describe('competitionRecord', () => {
  it('is all zero with nothing finished, and every badge still to win', () => {
    const r = competitionRecord([], ME)
    expect(r).toMatchObject({ played: 0, wins: 0, podiums: 0, runnerUps: 0, weeklyWins: 0, best: null, totalXp: 0, streak: { current: 0, longest: 0 }, recent: [] })
    expect(r.achievements.every((a) => !a.earned)).toBe(true)
  })

  it('counts wins, runner-up and podium finishes, the XP gained and the best place', () => {
    const r = competitionRecord([comp({ rank: 1, gain: 3000, ends: 1 }), comp({ rank: 2, gain: 2000, ends: 2 }), comp({ rank: 3, gain: 1000, ends: 3 }), comp({ rank: 4, gain: 100, ends: 4 })], ME)
    expect(r).toMatchObject({ played: 4, wins: 1, runnerUps: 1, podiums: 3, totalXp: 6100 })
    expect(r.best).toMatchObject({ rank: 1, of: 4 })
  })

  it('does not count a race with nobody to beat, or one the player never got a starting number in', () => {
    const r = competitionRecord([comp({ field: 1 }), comp({ pendingMe: true })], ME)
    expect(r.played).toBe(0)
    expect(r.wins).toBe(0)
  })

  it('does not call first place a win when nothing was gained', () => {
    const r = competitionRecord([comp({ rank: 1, gain: 0 })], ME)
    expect(r).toMatchObject({ played: 1, wins: 0, podiums: 0, best: null })
  })

  it('keeps the weekly race apart from clan wins: only an official win is a Weekly Champion, only a clan win makes a skill champion', () => {
    const r = competitionRecord([comp({ official: true, metric: 'overall_xp', ends: 1 }), comp({ skill: 'Fishing', ends: 2 }), comp({ skill: 'Fishing', ends: 3 }), comp({ skill: 'Mining', ends: 4 })], ME)
    expect(r.weeklyWins).toBe(1)
    expect(by(r, 'weekly_champion')).toMatchObject({ earned: true, count: 1 })
    expect(r.skillWins).toEqual([{ skill: 'Fishing', count: 2 }, { skill: 'Mining', count: 1 }])
    expect(by(r, 'champion:Fishing')).toMatchObject({ earned: true, count: 2, skill: 'Fishing' })
    expect(by(r, 'champion')).toBeUndefined()
  })

  it('works out the winning streak in the order the competitions ended, and a loss resets it', () => {
    const wins = [comp({ ends: 1 }), comp({ ends: 2 }), comp({ ends: 3 }), comp({ rank: 2, ends: 4 }), comp({ ends: 5 })]
    const r = competitionRecord(wins.reverse(), ME)
    expect(r.streak).toEqual({ current: 1, longest: 3 })
    expect(by(r, 'streak')).toMatchObject({ earned: true, title: '3 Win Streak', next: 5 })
  })

  it('steps the participation badge up as more are played', () => {
    const many = (k) => Array.from({ length: k }, (_, i) => comp({ rank: 2, ends: i + 1 }))
    expect(by(competitionRecord(many(1), ME), 'played')).toMatchObject({ title: '1 Competition', earned: true, next: 5 })
    expect(by(competitionRecord(many(10), ME), 'played')).toMatchObject({ title: '10 Competitions', earned: true, count: 10, next: 25 })
    expect(by(competitionRecord([], ME), 'played')).toMatchObject({ earned: false, next: 1 })
  })

  it('lists the latest results first, at most six', () => {
    const r = competitionRecord(Array.from({ length: 9 }, (_, i) => comp({ ends: i + 1 })), ME)
    expect(r.recent).toHaveLength(6)
    expect(new Date(r.recent[0].endsAt) > new Date(r.recent[5].endsAt)).toBe(true)
  })
})
