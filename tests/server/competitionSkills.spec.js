import { describe, it, expect } from 'vitest'
import { skillGainsBetween, standings, freezeResults } from '../../server/src/utils/competitions.js'

const skills = (o) => Object.fromEntries(Object.entries(o).map(([k, xp]) => [k, { xp }]))

describe('skillGainsBetween', () => {
  it('lists only the skills that gained, without Overall', () => {
    const start = skills({ Overall: 1000, Mining: 100, Attack: 50, Cooking: 10 })
    const end = skills({ Overall: 1300, Mining: 400, Attack: 50, Cooking: 10 })
    expect(skillGainsBetween(start, end)).toEqual({ Mining: 300 })
  })

  it('is null when either side is missing, so a start never taken is not read as gaining everything', () => {
    expect(skillGainsBetween(null, skills({ Mining: 5 }))).toBeNull()
    expect(skillGainsBetween(skills({ Mining: 5 }), null)).toBeNull()
  })

  it('treats a skill that was unranked at the start as starting from where it is now', () => {
    expect(skillGainsBetween(skills({ Mining: 5 }), skills({ Mining: 5, Fishing: 99 }))).toEqual({})
  })
})

describe('standings carry each entrant\'s skill gains', () => {
  const members = [
    { playerId: 1, username: 'a', displayName: 'A', joinedAt: '2026-11-25T13:00:00Z', startXp: 0, endXp: null, currentXp: 500, skillGains: { Mining: 300, Fishing: 200 } },
    { playerId: 2, username: 'b', displayName: 'B', joinedAt: '2026-11-25T13:00:00Z', startXp: 0, endXp: null, currentXp: 100 },
  ]
  it('passes them through and keeps them when the results are frozen', () => {
    const table = standings(members, { startsAt: '2026-11-25T13:00:00Z' })
    expect(table[0].skillGains).toEqual({ Mining: 300, Fishing: 200 })
    expect(table[1].skillGains).toBeNull()
    expect(freezeResults(table)[0].skillGains).toEqual({ Mining: 300, Fishing: 200 })
  })
})
