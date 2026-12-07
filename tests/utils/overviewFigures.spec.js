import { describe, expect, it } from 'vitest'
import { overviewFigures, roadPercent } from '../../src/utils/overviewFigures.js'

const latest = {
  overallLevel: 393,
  overallXp: 13_694_960,
  overallRank: 107_549,
  skills: { Agility: { level: 99, xp: 13_100_000 }, Attack: { level: 60 }, Strength: { level: 50 }, Defence: { level: 10 }, Hitpoints: { level: 51 } },
}
const byKey = (list) => Object.fromEntries(list.map((f) => [f.key, f]))

describe('overview figures', () => {
  it('shows what the account is and how it is going', () => {
    const f = byKey(overviewFigures({ latest, month: { xp: 8_060_000, topSkill: 'Agility', topSkillXp: 7_460_000 }, streak: { current: 26, longest: 26 }, firstAt: '2026-10-20T12:00:00Z', trackedAt: '2026-11-02T12:00:00Z', now: new Date('2026-11-30T12:00:00Z').getTime() }))
    expect(f.total).toMatchObject({ value: '393', sub: 'of 2,376' })
    expect(f.total.pct).toBeCloseTo(16.5, 0)
    expect(f.n99.pct).toBeCloseTo(4.2, 0)
    expect(f.xp).toMatchObject({ value: '13.7M', sub: '0.3% of max' })
    expect(f.combat.value).toBe('51')
    expect(f.n99).toMatchObject({ value: '1', sub: 'of 24' })
    expect(f.rank.value).toBe('#107,549')
    expect(f.month).toMatchObject({ value: '+8.06M', tone: 'gain', sub: '93% in Agility' })
    expect(f.streak).toMatchObject({ value: '26 days', sub: 'their longest yet' })
    expect(f.tracked).toMatchObject({ value: 'Oct 20, 2026', sub: '41 days of history', note: 'On TickGains since Nov 2, 2026' })
  })

  it('leaves out what it does not know', () => {
    const f = byKey(overviewFigures({ latest: { overallLevel: 40, overallXp: 1000, skills: {} }, month: { xp: 0 }, streak: { current: 0, longest: 3 } }))
    expect(Object.keys(f)).toEqual(['total', 'xp', 'n99'])
    expect(overviewFigures({ latest: null })).toEqual([])
  })

  it('names the best streak when it is not the current one', () => {
    expect(byKey(overviewFigures({ latest, streak: { current: 1, longest: 5 } })).streak).toMatchObject({ value: '1 day', sub: 'best is 5' })
  })

  it('works out how far along the road to 200M an account is', () => {
    expect(roadPercent(13_694_960)).toBe(0.3)
    expect(roadPercent(2_400_000_000)).toBe(50)
  })
})
