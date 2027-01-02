import { describe, it, expect } from 'vitest'
import { activityIcon, activityLabel, groupActivities } from '../../src/utils/hiscoreActivities'
import { gameImage } from '@/utils/gameImage'

const a = (name, score, rank = null, week = 0) => ({ name, score, rank, gains: { week } })

describe('groupActivities', () => {
  const items = [a('Zulrah', 50, 900, 1), a('Clue Scrolls (hard)', 4), a('Vorkath', 300, 5000, 0), a('Clue Scrolls (all)', 9), a('Collections Logged', 600), a('A Brand New Boss', 7, 3, 7)]

  it('puts clues in tier order, the named minigames together and everything else with the bosses', () => {
    const g = groupActivities(items)
    expect(g.bosses.map((x) => x.name)).toEqual(['Vorkath', 'Zulrah', 'A Brand New Boss'])
    expect(g.clues.map((x) => x.name)).toEqual(['Clue Scrolls (all)', 'Clue Scrolls (hard)'])
    expect(g.others.map((x) => x.name)).toEqual(['Collections Logged'])
  })

  it('can order bosses by what was gained or by rank', () => {
    expect(groupActivities(items, { sort: 'gain', period: 'week' }).bosses[0].name).toBe('A Brand New Boss')
    expect(groupActivities(items, { sort: 'rank' }).bosses.map((x) => x.rank)).toEqual([3, 900, 5000])
  })
})

describe('names and pictures', () => {
  it('shortens the hiscores names', () => {
    expect(activityLabel('Clue Scrolls (elite)')).toBe('Elite clues')
    expect(activityLabel('Clue Scrolls (all)')).toBe('All clues')
    expect(activityLabel('LMS - Rank')).toBe('Last Man Standing')
    expect(activityLabel('Theatre of Blood: Hard Mode')).toBe('Theatre of Blood: Hard Mode')
  })

  it("uses the wiki's drawing where there is one, and otherwise the official hiscores' small picture", () => {
    expect(decodeURIComponent(activityIcon("K'ril Tsutsaroth"))).toMatch(/\/images\/w64\/K'ril_Tsutsaroth\.png$/)
    expect(activityIcon('LMS - Rank')).toBe(gameImage('game', 'game_icon_lmsrank.png'))
    expect(activityIcon('League Points')).toBeNull()
  })
})
