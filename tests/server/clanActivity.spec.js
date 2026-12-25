import { describe, it, expect } from 'vitest'
import { bestPersonalRecords, bingoItems, clanHistoryRecords, competitionItems, isNotableMilestone, mergeFeed, milestoneItems } from '../../server/src/utils/clanActivity.js'

const NOW = new Date('2026-12-24T12:00:00Z').getTime()
const hoursAgo = (h) => new Date(NOW - h * 3_600_000).toISOString()
const people = new Map([[1, { username: 'zezima', displayName: 'Zezima' }], [2, { username: 'woox', displayName: 'Woox' }]])
const titles = new Map([['skill_level|Mining|99', '99 Mining'], ['skill_level|Mining|90', '90 Mining'], ['total_level||2000', '2,000 Overall']])

describe('which milestones a clan hears about', () => {
  it('keeps 99s, big XP and the big overall marks', () => {
    expect(isNotableMilestone({ milestone_type: 'skill_level', value: 99 })).toBe(true)
    expect(isNotableMilestone({ milestone_type: 'skill_level', value: 90 })).toBe(false)
    expect(isNotableMilestone({ milestone_type: 'skill_xp', value: 200_000_000 })).toBe(true)
    expect(isNotableMilestone({ milestone_type: 'total_level', value: 1000 })).toBe(false)
    expect(isNotableMilestone({ milestone_type: 'total_level', value: 2000 })).toBe(true)
  })
})

describe('milestone feed items', () => {
  const row = (over) => ({ player_id: 1, milestone_type: 'skill_level', skill: 'Mining', value: 99, occurred_at: hoursAgo(3), occurred_after: hoursAgo(4), ...over })
  it('names the player and the milestone', () => {
    expect(milestoneItems([row()], people, titles)).toEqual([{ kind: 'milestone', at: hoursAgo(3), player: people.get(1), title: '99 Mining', skill: 'Mining' }])
  })
  it('leaves out minor ones, unknown players and milestones with no known moment', () => {
    expect(milestoneItems([row({ value: 90 }), row({ player_id: 9 }), row({ occurred_at: null })], people, titles)).toEqual([])
  })
  it('leaves out one that could have happened any time in a gap of days', () => {
    expect(milestoneItems([row({ occurred_after: hoursAgo(80) })], people, titles)).toEqual([])
    expect(milestoneItems([row({ occurred_after: hoursAgo(40) })], people, titles)).toHaveLength(1)
  })
  it('works for overall marks that have no skill', () => {
    const [i] = milestoneItems([row({ milestone_type: 'total_level', skill: '', value: 2000 })], people, titles)
    expect(i).toMatchObject({ title: '2,000 Overall', skill: null })
  })
})

describe('competition feed items', () => {
  const comp = (over) => ({ id: 5, title: 'Mining race', metric: 'skill_xp', skill: 'Mining', status: 'finished', startsAt: hoursAgo(170), endsAt: hoursAgo(2), entrants: 6, winners: [{ username: 'zezima', displayName: 'Zezima', gain: 1_500_000 }], ...over })
  it('gives a started and a finished item with the winner and what they gained', () => {
    const items = competitionItems([comp()], NOW)
    expect(items.map((i) => i.kind)).toEqual(['competition_started', 'competition_finished'])
    expect(items[1].winner).toEqual({ username: 'zezima', displayName: 'Zezima', text: '+1.5M XP' })
  })
  it('says kills for a boss race', () => {
    const [, fin] = competitionItems([comp({ metric: 'activity', skill: 'Zulrah', winners: [{ username: 'woox', displayName: 'Woox', gain: 12 }] })], NOW)
    expect(fin.winner.text).toBe('+12 kills')
  })
  it('has no winner when nobody scored, and nothing for one that has not started', () => {
    expect(competitionItems([comp({ winners: [] })], NOW)[1].winner).toBeNull()
    expect(competitionItems([comp({ status: 'scheduled', startsAt: hoursAgo(-24) })], NOW)).toEqual([])
  })
  it('only has a started item for one that is still running', () => {
    expect(competitionItems([comp({ status: 'running', winners: [] })], NOW).map((i) => i.kind)).toEqual(['competition_started'])
  })
})

describe('merging the feed', () => {
  const at = (h) => ({ kind: 'milestone', at: hoursAgo(h) })
  it('puts the newest first, drops anything older than 30 days and caps the length', () => {
    const merged = mergeFeed([at(5), at(1), at(24 * 40), at(3)], { now: NOW })
    expect(merged.map((i) => i.at)).toEqual([hoursAgo(1), hoursAgo(3), hoursAgo(5)])
    expect(mergeFeed([at(1), at(2), at(3)], { now: NOW, limit: 2 })).toHaveLength(2)
  })
})

describe('the best personal records in a clan', () => {
  const rec = (key, value, end, extra = {}) => ({ key, value, end, start: end, ...extra })
  const a = { who: { username: 'a', displayName: 'A' }, records: [rec('best-day', 900, '2026-12-01'), rec('best-week', 5000, '2026-12-10'), rec('longest-streak', 0, '2026-12-01')] }
  const b = { who: { username: 'b', displayName: 'B' }, records: [rec('best-day', 1200, '2026-12-05'), rec('best-week', 0, '2026-12-05', { locked: true }), rec('longest-streak', 12, '2026-12-09')] }
  it('picks the highest holder for each, skipping locked and empty ones', () => {
    const out = bestPersonalRecords([a, b])
    expect(out.map((r) => [r.key, r.holder.username, r.value])).toEqual([['best-day', 'b', 1200], ['best-week', 'a', 5000], ['longest-streak', 'b', 12]])
  })
  it('gives a tie to whoever set it first', () => {
    const c = { who: { username: 'c', displayName: 'C' }, records: [rec('best-day', 1200, '2026-12-02')] }
    expect(bestPersonalRecords([b, c]).find((r) => r.key === 'best-day').holder.username).toBe('c')
  })
  it('has nothing for an empty clan', () => {
    expect(bestPersonalRecords([])).toEqual([])
  })
})

describe('records from the clan\'s own history', () => {
  const fin = (id, winners, entrants = 5) => ({ id, title: `Race ${id}`, status: 'finished', entrants, winners })
  const w = (username) => [{ username, displayName: username.toUpperCase(), gain: 1 }]
  it('counts competition wins, 99s and the biggest competition', () => {
    const out = clanHistoryRecords([fin(1, w('a'), 4), fin(2, w('b'), 9), fin(3, w('a'), 3)], [{ username: 'x', displayName: 'X', count: 3 }, { username: 'y', displayName: 'Y', count: 7 }])
    expect(out.find((r) => r.key === 'most-wins')).toMatchObject({ value: 2, holder: { username: 'a' } })
    expect(out.find((r) => r.key === 'most-99s')).toMatchObject({ value: 7, holder: { username: 'y' } })
    expect(out.find((r) => r.key === 'biggest-competition')).toMatchObject({ value: 9, competition: { id: 2 } })
  })
  it('leaves out what does not exist yet', () => {
    expect(clanHistoryRecords([], [])).toEqual([])
    expect(clanHistoryRecords([{ id: 1, title: 'x', status: 'running', entrants: 1, winners: [] }], [])).toEqual([])
  })
})

describe('bingo feed items', () => {
  const b = (over) => ({ id: 3, title: 'Winter bingo', status: 'finished', finishedAt: hoursAgo(5), endsAt: hoursAgo(6), tilesTotal: 25, leader: { name: 'Red', tiles: 25, blackout: true }, ...over })
  it('gives one item for each finished bingo that had a winner', () => {
    const items = bingoItems([b(), b({ id: 4, leader: null }), b({ id: 5, status: 'running' })])
    expect(items).toEqual([{ kind: 'bingo_finished', at: hoursAgo(5), bingo: { id: 3, title: 'Winter bingo' }, winner: { name: 'Red', tiles: 25, blackout: true, total: 25 } }])
  })
  it('falls back to the end time', () => {
    expect(bingoItems([b({ finishedAt: null })])[0].at).toBe(hoursAgo(6))
  })
})
