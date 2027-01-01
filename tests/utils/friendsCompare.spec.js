import { describe, expect, it } from 'vitest'
import { compareRows, insights, scoreOf } from '../../src/utils/friendsCompare'

const person = (overallLevel, overallXp, weekGain, skills) => ({ overallLevel, overallXp, weekGain, skills })
const me = person(2000, 5e8, 12000, { Mining: { level: 99, xp: 13034431, week: 0 }, Attack: { level: 80, xp: 2e6, week: 5000 } })
const mira = person(1800, 3e8, 0, { Mining: { level: 99, xp: 14e6, week: 0 }, Attack: { level: 90, xp: 5e6, week: 0 } })
const quiet = person(1500, 1e8, 0, { Mining: { level: 70, xp: 8e5, week: 0 } })

describe('friends comparison rows', () => {
  it('scores a skill as its level, its XP or this week\'s gain, and the overall row from the whole account', () => {
    expect(scoreOf(me, 'Attack', 'level')).toBe(80)
    expect(scoreOf(me, 'Attack', 'xp')).toBe(2e6)
    expect(scoreOf(me, 'Attack', 'week')).toBe(5000)
    expect(scoreOf(me, 'Overall', 'level')).toBe(2000)
    expect(scoreOf(me, 'Overall', 'week')).toBe(12000)
    expect(scoreOf(quiet, 'Attack', 'level')).toBe(0)
  })

  it('marks the best in each row, all of them when they are level, and nobody when everyone is', () => {
    const rows = compareRows([me, mira, quiet], 'level', ['Overall', 'Mining', 'Attack'])
    const best = (name) => rows.find((r) => r.name === name).cells.map((c) => c.best)
    expect(best('Overall')).toEqual([true, false, false])
    // Two of three have 99: both are marked.
    expect(best('Mining')).toEqual([true, true, false])
    expect(best('Attack')).toEqual([false, true, false])
    // Everyone on 99 has no leader.
    expect(compareRows([me, mira], 'level', ['Mining'])[0].cells.map((c) => c.best)).toEqual([false, false])
  })

  it('never marks a zero, and says which cells have no figures at all', () => {
    const [week] = compareRows([mira, quiet], 'week', ['Mining'])
    expect(week.cells.map((c) => c.best)).toEqual([false, false])
    const [attack] = compareRows([mira, quiet], 'level', ['Attack'])
    expect(attack.cells.map((c) => c.missing)).toEqual([false, true])
    expect(attack.cells.map((c) => c.best)).toEqual([true, false])
  })

  it('compares XP as well as levels, so two 99s are told apart', () => {
    const [mining] = compareRows([me, mira], 'xp', ['Mining'])
    expect(mining.cells.map((c) => c.best)).toEqual([false, true])
  })

  it('says how you stand against each friend, and by how much, and how far each figure is toward the best', () => {
    const [mining, attack] = compareRows([me, mira, quiet], 'level', ['Mining', 'Attack'])
    expect(mining.cells.map((c) => c.vs)).toEqual([null, 'tied', 'ahead'])
    expect(mining.cells[2].diff).toBe(29)
    expect(attack.cells.map((c) => c.vs)).toEqual([null, 'behind', 'ahead'])
    expect(attack.cells[1].diff).toBe(10)
    expect(attack.cells.map((c) => Math.round(c.share * 100))).toEqual([89, 100, 0])
  })

  it('picks the skill you are closest to overtaking, furthest behind in and lead by the most, leaving out Overall', () => {
    const top = person(1900, 4e8, 0, { Mining: { level: 99, xp: 14e6, week: 0 }, Attack: { level: 60, xp: 3e5, week: 0 }, Defence: { level: 95, xp: 9e6, week: 0 } })
    const you = person(2000, 5e8, 0, { Mining: { level: 99, xp: 14e6, week: 0 }, Attack: { level: 40, xp: 1e5, week: 0 }, Defence: { level: 94, xp: 8.5e6, week: 0 }, Magic: { level: 70, xp: 7e5, week: 0 } })
    const rows = compareRows([you, top], 'level', ['Overall', 'Mining', 'Attack', 'Defence', 'Magic'])
    expect(insights(rows)).toEqual({
      closest: { skill: 'Defence', friend: 1, diff: 1, share: 1 / 95 },
      furthest: { skill: 'Attack', friend: 1, diff: 20, share: 20 / 60 },
      // Magic is the only skill they have nothing in, so it is the only one you lead.
      strongest: { skill: 'Magic', friend: 0, diff: 70, share: 1 },
    })
    expect(insights(compareRows([me, mira], 'level', ['Mining']))).toEqual({ closest: null, furthest: null, strongest: null })
  })
})
