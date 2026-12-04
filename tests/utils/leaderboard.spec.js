import { describe, it, expect } from 'vitest'
import { accountTags, activityChoices, boardCrowd, boardTitle, detailOf, gapText, kindLeaders, matchesBuild, matchesType, rankPlayers, scoringCount, standingOf, valueOf, valueText } from '../../src/utils/leaderboard'

const player = (id, username, extra = {}) => ({ id, username, displayName: username, overallXp: 1000 * id, overallLevel: 100 + id, gains: {}, ...extra })
const list = [
  player(1, 'reg', { gains: { day: { xp: 500, topSkill: 'Mining' } } }),
  player(2, 'iron', { accountType: 'ironman', gains: { day: { xp: 90_500, topSkill: 'Agility' } } }),
  player(3, 'hcim', { accountType: 'hardcore', build: 'skiller' }),
  player(4, 'f2p', { build: 'pure', freeToPlay: true, gains: { day: { xp: 2000, topSkill: 'Magic' } } }),
]

describe('leaderboard filters', () => {
  it('counts every sort of ironman under Ironman, and missing fields as an ordinary account', () => {
    expect(list.filter((p) => matchesType(p, 'iron')).map((p) => p.username)).toEqual(['iron', 'hcim'])
    expect(list.filter((p) => matchesType(p, 'regular')).map((p) => p.username)).toEqual(['reg', 'f2p'])
    expect(list.filter((p) => matchesBuild(p, 'main')).map((p) => p.username)).toEqual(['reg', 'iron'])
    expect(list.filter((p) => matchesBuild(p, 'f2p')).map((p) => p.username)).toEqual(['f2p'])
  })
  it('finds who leads each kind, with the other choice applied', () => {
    const view = { metric: 'gains', period: 'day', skill: 'Overall' }
    const read = (rows) => Object.fromEntries(rows.map((k) => [k.key, [k.count, k.leader?.p.username ?? null]]))
    expect(read(kindLeaders(list, view).type)).toMatchObject({ all: [4, 'iron'], regular: [2, 'f2p'], hardcore: [1, null], group: [0, null] })
    expect(read(kindLeaders(list, view, { type: 'iron' }).build)).toMatchObject({ all: [2, 'iron'], skiller: [1, null], pure: [0, null] })
    expect(read(kindLeaders(list, view, { build: 'pure' }).type)).toMatchObject({ all: [1, 'f2p'], iron: [0, null] })
  })
  it('words what marks an account out', () => {
    expect(accountTags(list[2])).toEqual(['Hardcore ironman', 'Skiller'])
    expect(accountTags(list[3])).toEqual(['Pure', 'F2P'])
    expect(accountTags(list[0])).toEqual([])
  })
})

describe('leaderboard ranks', () => {
  const view = { metric: 'gains', period: 'day', skill: 'Overall' }
  const rows = rankPlayers(list, view)
  it('ranks best first, breaking ties by total XP, and counts those with something to show', () => {
    expect(rows.map((r) => [r.rank, r.p.username])).toEqual([[1, 'iron'], [2, 'f2p'], [3, 'reg'], [4, 'hcim']])
    expect(scoringCount(rows, 'gains')).toBe(3)
    expect(scoringCount(rows, 'life')).toBe(4)
  })
  it('says where a player stands', () => {
    expect(standingOf(rows, 'REG', 'gains')).toMatchObject({ rank: 3, of: 3, gap: 1500, ahead: { p: { username: 'f2p' } } })
    expect(standingOf(rows, 'iron', 'gains')).toMatchObject({ rank: 1, ahead: null })
    expect(standingOf(rows, 'hcim', 'gains')).toMatchObject({ rank: 0 })
    expect(standingOf(rows, 'nobody', 'gains')).toBeNull()
  })
  it('reads each kind of board', () => {
    expect(valueOf(list[0], { metric: 'level' })).toBe(101)
    expect(valueOf(list[0], { metric: 'boss', scores: { 1: 42 } })).toBe(42)
    expect(valueOf({ lifeStartedAt: '2026-12-01T00:00:00Z' }, { metric: 'life', now: Date.parse('2026-12-04T00:00:00Z') })).toBe(3)
    expect(valueOf(list[0], { metric: 'xp', skill: 'Mining' })).toBe(0)
  })
  it('words the figures, the gap and the board', () => {
    expect(valueText(rows[0], view)).toBe('+90.5K')
    expect(valueText({ value: 1, p: {} }, { metric: 'resets' })).toBe('1 reset')
    expect(valueText({ value: 1200, p: {} }, { metric: 'boss', activity: 'Zulrah' })).toBe('1,200 KC')
    expect(valueText({ value: 12, p: {} }, { metric: 'boss', activity: 'Clue Scrolls (all)' })).toBe('12 clues')
    expect(valueText({ value: 4_800_000_000, p: {} }, { metric: 'xp' }, { short: true })).toBe('4.8B XP')
    expect(gapText(1500, view)).toBe('1.5K XP')
    expect(gapText(1, { metric: 'level' })).toBe('1 level')
    expect(detailOf(list[1], view)).toEqual({ text: 'Mostly Agility', skill: 'Agility' })
    expect(boardTitle({ metric: 'gains', period: 'week', skill: 'Mining' })).toBe('Most Mining XP gained in the last 7 days')
    expect(boardTitle({ metric: 'boss', activity: 'Zulrah' })).toBe('Zulrah kill count')
    expect(boardCrowd({ type: 'iron', build: 'skiller' })).toBe('Ironmen · level 3 skillers')
    expect(boardCrowd({})).toBe('Everyone')
  })
  it('groups the activities and opens on all clues', () => {
    const { groups, first } = activityChoices([{ name: 'Zulrah', players: 2 }, { name: 'Clue Scrolls (all)', players: 5 }, { name: 'Abyssal Sire', players: 1 }])
    expect(groups.map((g) => [g.label, g.items.map((a) => a.name)])).toEqual([['Clue scrolls', ['Clue Scrolls (all)']], ['Bosses', ['Abyssal Sire', 'Zulrah']]])
    expect(first).toBe('Clue Scrolls (all)')
    expect(activityChoices([]).first).toBe('')
  })
})
