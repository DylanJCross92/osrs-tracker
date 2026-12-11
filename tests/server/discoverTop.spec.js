import { describe, it, expect } from 'vitest'
import { discoverCard, discoverTop } from '../../server/src/utils/discoverParts.js'

// 150 players, enough for every goal (top three, top 10, top 100); each gains a different amount over 7 days.
const players = Array.from({ length: 150 }, (_, i) => ({
  id: i + 1,
  username: `p${i + 1}`,
  displayName: `P${i + 1}`,
  overallXp: i,
  gains: { week: { xp: (150 - i) * 1000 }, ...(i < 3 ? { h24: { xp: 50 - i } } : {}) },
}))
const full = { generatedAt: '2026-12-11T00:00:00Z', trackedTotal: 150, players, activity: Array.from({ length: 80 }, (_, i) => ({ id: i })) }

describe('the top of Discover', () => {
  it('is small: the figures, the biggest gainers and only the newest activity', () => {
    const top = discoverTop(full)
    expect(top.active).toEqual({ count: 3, label: '24 hours' })
    expect(top.faces.map((f) => f.username)).toEqual(['p1', 'p2', 'p3'])
    expect(top.activity).toHaveLength(30)
    expect(top.quietDay).toBe(true)
    expect(top.players).toBeUndefined()
  })

  it('gives a rank card the standing, and the next place worth aiming for', () => {
    const week = (name) => discoverCard(full, name).standing.week
    expect(week('p1')).toEqual({ rank: 1, of: 150, xp: 150000, goal: null, crownGap: 0 })
    expect(week('p3')).toMatchObject({ rank: 3, goal: null, crownGap: 2001 })
    // 4th: the top three is next, and takes one XP more than third place has.
    expect(week('p4').goal).toEqual({ need: 1001, pct: 99, say: 'puts you in the top three' })
    expect(week('p11').goal).toMatchObject({ need: 1001, say: 'gets you into the top 10' })
    expect(week('p101').goal).toMatchObject({ need: 1001, say: 'puts you in the top 100' })
    expect(discoverCard(full, 'p1').standing.day).toBeNull()
    expect(discoverCard(full, 'nobody')).toEqual({ found: false })
  })
})
