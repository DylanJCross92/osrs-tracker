import { describe, it, expect } from 'vitest'
import { findPlayer, ranked, shareText } from '@/utils/discoverBoard'

const player = (id, xp) => ({ id, username: `p${id}`, displayName: `Player ${id}`, overallXp: id, gains: xp ? { day: { xp } } : {} })
const players = Array.from({ length: 14 }, (_, i) => player(i + 1, (14 - i) * 100)).concat(player(99, 0))
const list = ranked(players, 'day')

describe('the Discover champions sums', () => {
  it('ranks only those who gained, most first', () => {
    expect(list).toHaveLength(14)
    expect(list[0]).toMatchObject({ xp: 1400 })
    expect(ranked(players, 'week')).toEqual([])
  })

  it('finds a player by either name, however it is typed', () => {
    expect(findPlayer(players, 'PLAYER 3').id).toBe(3)
    expect(findPlayer(players, 'p4').id).toBe(4)
    expect(findPlayer(players, 'nobody')).toBeNull()
    expect(findPlayer(players, '')).toBeNull()
  })

  it('says the rank is among tracked accounts when shared', () => {
    expect(shareText('Zed', { rank: 2, of: 1200, xp: 5000 }, 'week', 'https://x/discover?player=zed')).toBe(
      'Zed is #2 of 1,200 tracked OSRS accounts for XP this week (+5K) on TickGains: https://x/discover?player=zed',
    )
  })
})
