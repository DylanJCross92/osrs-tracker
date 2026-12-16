import { describe, expect, it } from 'vitest'
import { compareYears, unevenNote } from '@/utils/wrappedVersus'
import { sharedLinkItem, sharedLinkKind } from '@/utils/shareEvents'

const year = (over = {}) => ({
  displayName: 'Zezima', from: '2026-01-01', totalXp: 18_000_000, levelsGained: 255, daily: true, activeDays: 43,
  streak: { days: 42 }, bestDay: { xp: 900_000 }, ninetyNines: [], ...over,
})

describe('two Wrapped years side by side', () => {
  it('says who is ahead on each number and who takes it', () => {
    const out = compareYears(year(), year({ totalXp: 7_000_000, levelsGained: 300, activeDays: 20, streak: { days: 10 }, bestDay: { xp: 400_000 } }))
    expect(out.rows.map((r) => [r.key, r.lead])).toEqual([['xp', 'a'], ['levels', 'b'], ['days', 'a'], ['streak', 'a'], ['day', 'a']])
    expect(out.score).toEqual({ a: 4, b: 1 })
    expect(out.winner).toBe('a')
  })

  it('gives nobody a number that is the same, and can end even', () => {
    const out = compareYears(year(), year())
    expect(out.rows.every((r) => r.lead === '')).toBe(true)
    expect(out.winner).toBe('')
  })

  it('leaves out day by day numbers unless both years have them', () => {
    const out = compareYears(year(), year({ daily: false, bestDay: null }))
    expect(out.rows.map((r) => r.key)).toEqual(['xp', 'levels'])
  })

  it('compares 99s once either player got one', () => {
    const out = compareYears(year(), year({ ninetyNines: [{ skill: 'Mining' }] }))
    expect(out.rows.find((r) => r.key === 'nines')).toMatchObject({ lead: 'b', a: { text: '0' }, b: { text: '1' } })
  })

  it('says so when the two years are counted from very different days', () => {
    expect(unevenNote(year(), year({ displayName: 'Woox', from: '2026-10-20' }))).toBe('Not quite an even race: Zezima is counted from Jan 1 and Woox from Oct 20.')
    expect(unevenNote(year(), year({ from: '2026-01-09' }))).toBe('')
  })

  it('counts a visit through a challenge link as a visit through that player\'s Wrapped', () => {
    for (const path of ['/wrapped/vs/Zezima', '/wrapped/vs/Zezima/Woox?year=2026']) {
      expect(sharedLinkKind(path)).toBe('wrapped')
      expect(sharedLinkItem(path)).toBe('zezima')
    }
    expect(sharedLinkKind('/wrapped')).toBeNull()
  })
})
