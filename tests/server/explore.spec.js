import { describe, expect, it } from 'vitest'
import { exploreEntry } from '../../server/src/utils/competitions.js'

const row = { id: 7, title: 'Mining Madness', metric: 'skill_xp', skill: 'Mining', status: 'running', starts_at: '2026-12-01T00:00:00Z', ends_at: '2026-12-08T00:00:00Z', clan_slug: 'ore-a1b2c', clan_name: 'Ore Brothers', entrants: '5' }

describe('exploreEntry', () => {
  it('describes a running competition, with its leader and entrant count', () => {
    const e = exploreEntry(row, { username: 'a', displayName: 'A', gain: 120_000 })
    expect(e).toMatchObject({ id: 7, title: 'Mining Madness', skill: 'Mining', label: 'Mining XP', status: 'running', entrants: 5, clan: { slug: 'ore-a1b2c', name: 'Ore Brothers' }, top: { username: 'a', gain: 120_000 }, tied: 0 })
    expect(e.startsAt).toBe(row.starts_at)
  })
  it('marks the site\'s own weekly race as official', () => {
    expect(exploreEntry({ ...row, official: true }).official).toBe(true)
    expect(exploreEntry(row).official).toBe(false)
  })
  it('has no leader for a competition nobody has gained in yet', () => {
    expect(exploreEntry(row).top).toBeNull()
  })
  it('names overall XP with no skill', () => {
    const e = exploreEntry({ ...row, metric: 'overall_xp', skill: '' })
    expect(e).toMatchObject({ skill: '', label: 'Overall XP' })
  })
  it('names the winner of a finished one from its frozen results, and counts everyone who took part', () => {
    const results = [
      { rank: 1, username: 'w', displayName: 'W', gain: 900 },
      { rank: 2, username: 'x', displayName: 'X', gain: 400 },
      { rank: 3, username: 'y', displayName: 'Y', gain: 0 },
    ]
    const e = exploreEntry({ ...row, status: 'finished', results })
    expect(e).toMatchObject({ status: 'finished', entrants: 3, top: { username: 'w', displayName: 'W', gain: 900 }, tied: 0 })
  })
  it('counts a tie for first place', () => {
    const results = [{ rank: 1, username: 'a', displayName: 'A', gain: 50 }, { rank: 1, username: 'b', displayName: 'B', gain: 50 }]
    expect(exploreEntry({ ...row, status: 'finished', results })).toMatchObject({ top: { username: 'a' }, tied: 2 })
  })
  it('has no winner when nobody gained', () => {
    const e = exploreEntry({ ...row, status: 'finished', results: [{ rank: 1, username: 'a', displayName: 'A', gain: 0 }] })
    expect(e.top).toBeNull()
    expect(e.entrants).toBe(1)
  })
})
