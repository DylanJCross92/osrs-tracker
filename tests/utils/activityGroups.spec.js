import { describe, expect, it } from 'vitest'
import { groupActivity } from '@/utils/activityGroups'

const T1 = '2026-11-29T20:00:00.000Z'
const T2 = '2026-11-29T20:30:00.000Z'
const lvl = (playerId, skill, from, to, at) => ({ id: `lvl:${playerId}:${skill}:${to}`, kind: to >= 99 ? 'max' : 'levelup', playerId, username: `p${playerId}`, displayName: `P${playerId}`, skill, from, to, at, ...(to >= 99 ? { cheer: { type: 'skill_level', value: 99 } } : {}) })
const gain = (playerId, xp, at) => ({ id: `gain:${playerId}:${at}`, kind: 'gain', playerId, username: `p${playerId}`, displayName: `P${playerId}`, xp, at })

describe('one line per player per update', () => {
  it('puts everything one player changed in one update on one line', () => {
    const lines = groupActivity([lvl(1, 'Magic', 43, 45, T1), lvl(1, 'Crafting', 26, 29, T1), lvl(1, 'Smithing', 19, 20, T1), gain(1, 600_000, T1)])
    expect(lines).toHaveLength(1)
    expect(lines[0].events).toHaveLength(4)
    expect(lines[0].single).toBeNull()
    expect(lines[0].totalLevels).toBe(6)
    // The biggest jump first
    expect(lines[0].levels.map((e) => e.skill)).toEqual(['Crafting', 'Magic', 'Smithing'])
    expect(lines[0].gain.xp).toBe(600_000)
    expect(lines[0].kind).toBe('levelup')
  })

  it('keeps a later update of the same player on its own line, and other players apart', () => {
    const lines = groupActivity([lvl(1, 'Magic', 45, 46, T2), lvl(2, 'Prayer', 41, 43, T2), lvl(1, 'Magic', 43, 45, T1), lvl(1, 'Crafting', 26, 29, T1)])
    expect(lines.map((l) => [l.playerId, l.events.length])).toEqual([[1, 1], [2, 1], [1, 2]])
    expect(lines[0].single.skill).toBe('Magic')
    // Lines stay in the order the feed gave (newest first)
    expect(lines.map((l) => l.at)).toEqual([T2, T2, T1])
  })

  it('gives the line a 99 look and a cheer when one of its levels is a 99', () => {
    const [line] = groupActivity([lvl(1, 'Magic', 98, 99, T1), lvl(1, 'Prayer', 70, 71, T1)])
    expect(line.kind).toBe('max')
    expect(line.maxes).toHaveLength(1)
    expect(line.cheer.skill).toBe('Magic')
  })

  it('leaves a single event as it was, and copes with nothing', () => {
    const [line] = groupActivity([gain(3, 300_000, T1)])
    expect(line.single.kind).toBe('gain')
    expect(line.kind).toBe('gain')
    expect(groupActivity([])).toEqual([])
    expect(groupActivity(undefined)).toEqual([])
  })

  it('takes the same moment written two ways as one update', () => {
    const lines = groupActivity([lvl(1, 'Magic', 43, 45, new Date(T1)), lvl(1, 'Crafting', 26, 29, T1)])
    expect(lines).toHaveLength(1)
  })
})
