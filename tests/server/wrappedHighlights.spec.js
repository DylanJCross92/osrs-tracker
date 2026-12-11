import { describe, it, expect } from 'vitest'
import { candidateIds, pickHighlights } from '../../server/src/utils/wrappedHighlights.js'

const skills = (level) => ({ Overall: { level: 99 }, Mining: { level } })
const row = (id, xp, level, mining = 50) => ({ id, baseXp: 0, baseLevel: 0, baseSkills: skills(50), xp, level, skills: skills(mining) })
const year = (name, extra = {}) => ({
  username: name,
  displayName: name.toUpperCase(),
  totalXp: 0,
  levelsGained: 0,
  ninetyNines: [],
  daily: true,
  streak: { days: 0 },
  skills: [{ skill: 'Mining' }],
  months: [{ xp: 1 }, { xp: 2 }],
  ...extra,
})

describe('the standout years on Discover', () => {
  it('works out only the best of each kind, and nobody who gained nothing', () => {
    const rows = [...Array.from({ length: 8 }, (_, i) => row(i + 1, 1000 - i, i)), row(20, 5, 0, 99), row(21, 0, 500)]
    const ids = candidateIds(rows, [30])
    expect(ids).toEqual(expect.arrayContaining([1, 5, 8, 20, 30]))
    expect(ids).not.toContain(21)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('gives each card to a different player, and leaves out a kind nobody has', () => {
    const cards = pickHighlights([
      year('a', { totalXp: 900, levelsGained: 40, streak: { days: 9 } }),
      year('b', { totalXp: 500, levelsGained: 30, streak: { days: 5 } }),
      year('c', { totalXp: 100, streak: { days: 3 }, daily: false }),
    ])
    expect(cards.map((c) => [c.key, c.username, c.value])).toEqual([['xp', 'a', 900], ['levels', 'b', 30]])
    expect(cards[0]).toMatchObject({ displayName: 'A', topSkill: 'Mining', months: [1, 2] })
    expect(pickHighlights([])).toEqual([])
  })
})
