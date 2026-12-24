// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { cleanCompetitionInput, describeCompetition, gainText, gainUnit, isRaceableActivity, metricLabel, metricValue, nobodyText, standings, exploreEntry } from '../../server/src/utils/competitions.js'
import { competitionRecord } from '../../server/src/utils/competitionRecord.js'

const NOW = new Date('2026-12-24T12:00:00Z')
const base = { title: 'Zulrah race', metric: 'activity', startsAt: '2026-12-24T12:00:00Z', endsAt: '2026-12-31T12:00:00Z' }
const SKILLS = ['Overall', 'Attack', 'Mining']
const KNOWN = ['Zulrah', 'Clue Scrolls (master)', 'Collections Logged', 'League Points']

describe('activity competitions: what they count', () => {
  it('reads an activity score from the newest reading, and a missing one is 0', () => {
    const snap = { activities: { Zulrah: [412, 9000], 'Clue Scrolls (all)': [30, null] } }
    expect(metricValue('activity', 'Zulrah', snap)).toBe(412)
    expect(metricValue('activity', 'Vorkath', snap)).toBe(0)
    expect(metricValue('activity', 'Zulrah', { activities: {} })).toBe(0)
    // No reading at all is unknown, not zero, so nobody is counted from nothing by mistake.
    expect(metricValue('activity', 'Zulrah', {})).toBeNull()
    expect(metricValue('activity', 'Zulrah', null)).toBeNull()
  })

  it('leaves XP competitions as they were', () => {
    expect(metricValue('overall_xp', '', { overallXp: 5 })).toBe(5)
    expect(metricValue('skill_xp', 'Mining', { skills: { Mining: { xp: 9 } } })).toBe(9)
  })
})

describe('starting an activity competition', () => {
  it('accepts a known boss, and keeps its name in skill', () => {
    const r = cleanCompetitionInput({ ...base, activity: 'Zulrah' }, SKILLS, NOW, KNOWN)
    expect(r.ok).toBe(true)
    expect(r.value).toMatchObject({ metric: 'activity', skill: 'Zulrah' })
  })

  it('refuses a name nobody has a score in, a rank, seasonal points and nothing at all', () => {
    expect(cleanCompetitionInput({ ...base, activity: 'Made Up Boss' }, SKILLS, NOW, KNOWN).ok).toBe(false)
    expect(cleanCompetitionInput({ ...base, activity: 'League Points' }, SKILLS, NOW, KNOWN).ok).toBe(false)
    expect(cleanCompetitionInput({ ...base, activity: 'LMS - Rank' }, SKILLS, NOW, ['LMS - Rank']).ok).toBe(false)
    expect(cleanCompetitionInput({ ...base }, SKILLS, NOW, KNOWN).ok).toBe(false)
    expect(cleanCompetitionInput({ ...base, activity: 'x'.repeat(200) }, SKILLS, NOW, null).ok).toBe(false)
  })

  it('still takes skill and overall competitions without an activity list', () => {
    expect(cleanCompetitionInput({ ...base, metric: 'skill_xp', skill: 'Mining' }, SKILLS, NOW).ok).toBe(true)
    expect(cleanCompetitionInput({ ...base, metric: 'overall_xp' }, SKILLS, NOW).ok).toBe(true)
  })

  it('knows which scores can be raced', () => {
    expect(isRaceableActivity('Zulrah')).toBe(true)
    expect(isRaceableActivity('Clue Scrolls (all)')).toBe(true)
    expect(isRaceableActivity('PvP Arena - Rank')).toBe(false)
    expect(isRaceableActivity('')).toBe(false)
  })
})

describe('wording for activity races', () => {
  const boss = { metric: 'activity', skill: 'Zulrah' }
  const clue = { metric: 'activity', skill: 'Clue Scrolls (master)' }
  const logs = { metric: 'activity', skill: 'Collections Logged' }

  it('names what is measured', () => {
    expect(metricLabel(boss)).toBe('Zulrah kills')
    expect(metricLabel(clue)).toBe('Master clues')
    expect(metricLabel({ metric: 'activity', skill: 'Clue Scrolls (all)' })).toBe('All clues')
    expect(metricLabel(logs)).toBe('Collections Logged')
    expect(metricLabel({ metric: 'skill_xp', skill: 'Mining' })).toBe('Mining XP')
  })

  it('writes a gain with its unit, singular for one', () => {
    expect(gainText(boss, 12)).toBe('+12 kills')
    expect(gainText(boss, 1)).toBe('+1 kill')
    expect(gainText(clue, 3)).toBe('+3 clues')
    expect(gainText(logs, 2)).toBe('+2 logs')
    expect(gainText({ metric: 'overall_xp' }, 1_200_000)).toBe('+1.2M XP')
    expect(gainUnit({ metric: 'skill_xp', skill: 'Mining' })).toBe('XP')
  })

  it('says what happened when nobody scored', () => {
    expect(nobodyText(boss)).toBe('Nobody got a Zulrah kill')
    expect(nobodyText(clue)).toBe('Nobody finished a clue')
    expect(nobodyText({ metric: 'overall_xp' })).toBe('Nobody gained any XP')
  })

  it('describes a running and a finished race in kills', () => {
    const c = { ...boss, title: 'Snake week', startsAt: '2026-12-20T00:00:00Z', endsAt: '2026-12-27T00:00:00Z', entrants: 4, status: 'running' }
    const rows = [{ rank: 1, gain: 14, pending: false, displayName: 'Ana' }, { rank: 2, gain: 9, pending: false, displayName: 'Bo' }]
    const live = describeCompetition(c, rows, new Date('2026-12-24T00:00:00Z').getTime())
    expect(live.headline).toBe('Ana leads with +14 kills')
    const done = describeCompetition({ ...c, status: 'finished' }, rows, new Date('2026-12-28T00:00:00Z').getTime())
    expect(done.headline).toBe('Ana won with +14 kills')
    expect(describeCompetition({ ...c, status: 'finished' }, [], new Date('2026-12-28T00:00:00Z').getTime()).headline).toBe('Nobody got a Zulrah kill')
  })

  it('puts the label and unit on the explore list entry', () => {
    const entry = exploreEntry({ id: 3, title: 'Snake week', metric: 'activity', skill: 'Zulrah', status: 'running', starts_at: 'a', ends_at: 'b', entrants: 2, clan_slug: 'c', clan_name: 'C' }, null)
    expect(entry).toMatchObject({ label: 'Zulrah kills', skill: 'Zulrah', unit: 'kills' })
  })
})

describe('ranking kills', () => {
  it('ranks by the increase in score, the same as for XP', () => {
    const members = [
      { playerId: 1, username: 'a', displayName: 'A', startXp: 100, currentXp: 112, joinedAt: '2026-12-24T12:00:00Z' },
      { playerId: 2, username: 'b', displayName: 'B', startXp: 5, currentXp: 25, joinedAt: '2026-12-24T12:00:00Z' },
      { playerId: 3, username: 'c', displayName: 'C', startXp: null, currentXp: 3, joinedAt: '2026-12-24T12:00:00Z' },
    ]
    const table = standings(members, { startsAt: '2026-12-24T12:00:00Z' })
    expect(table.map((r) => [r.username, r.gain, r.rank])).toEqual([['b', 20, 1], ['a', 12, 2], ['c', 0, 3]])
    expect(table[2].pending).toBe(true)
  })
})

describe('the record keeps kills out of XP totals', () => {
  it('counts a kill race as played and won, but not as XP or a skill champion', () => {
    const results = (a, b) => [{ playerId: 1, username: 'a', displayName: 'A', rank: 1, gain: a, pending: false }, { playerId: 2, username: 'b', displayName: 'B', rank: 2, gain: b, pending: false }]
    const rows = [
      { id: 1, title: 'XP race', metric: 'skill_xp', skill: 'Mining', ends_at: '2026-12-10T00:00:00Z', results: results(1000, 500), official: false, clan_name: 'C' },
      { id: 2, title: 'Snake week', metric: 'activity', skill: 'Zulrah', ends_at: '2026-12-17T00:00:00Z', results: results(40, 10), official: false, clan_name: 'C' },
    ]
    const r = competitionRecord(rows, 1)
    expect(r.played).toBe(2)
    expect(r.wins).toBe(2)
    expect(r.totalXp).toBe(1000)
    expect(r.skillWins).toEqual([{ skill: 'Mining', count: 1 }])
    expect(r.recent.find((x) => x.id === 2)).toMatchObject({ label: 'Zulrah kills', xp: false })
  })
})
