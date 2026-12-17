import { describe, expect, it } from 'vitest'
import { circleGap, confettiPieces, firstNinetyNineLine, lagPhrase, lensPath, raceTrack, spanWords, styleSentence } from '@/utils/twin'

describe('styleSentence and firstNinetyNineLine', () => {
  const skiller = { key: 'skiller', label: 'Skiller' }
  const fighter = { key: 'fighter', label: 'Fighter' }
  it('says when two accounts play the same way, and when they do not', () => {
    expect(styleSentence(skiller, skiller, 'You', 'Mossback')).toBe('You and Mossback play the same way: both are skillers.')
    expect(styleSentence(skiller, fighter, 'khint', 'Settled')).toContain('khint is a skiller and Settled is a fighter')
    expect(styleSentence(skiller, fighter, 'You', 'Settled')).toContain('You are a skiller')
  })
  it('says nothing without both styles', () => {
    expect(styleSentence(null, fighter, 'a', 'b')).toBe('')
  })
  it('notes a shared first 99, or both of them when they differ, and nothing until both have one', () => {
    expect(firstNinetyNineLine({ a: 'Fishing', b: 'Fishing' }, 'You', 'Settled')).toBe('Both got their first 99 in Fishing.')
    expect(firstNinetyNineLine({ a: 'Fishing', b: 'Thieving' }, 'You', 'Settled')).toBe('First 99s: You in Fishing, Settled in Thieving.')
    expect(firstNinetyNineLine({ a: 'Fishing', b: null }, 'You', 'Settled')).toBe('')
  })
})

describe('spanWords and lagPhrase', () => {
  it('uses days, then months, then years', () => {
    expect([1, 41, 119, 150, 800].map(spanWords)).toEqual(['1 day', '41 days', '119 days', '5 months', '2.2 years'])
  })
  it('says which way the twin is', () => {
    expect(lagPhrase(41)).toBe('41 days behind')
    expect(lagPhrase(-12)).toBe('12 days ahead')
    expect(lagPhrase(1)).toBe('in perfect step')
  })
})

describe('the two circles', () => {
  it('pulls closer the better the match', () => {
    expect(circleGap(94, 100)).toBeLessThan(circleGap(60, 100))
    expect(circleGap(100, 100)).toBe(6)
  })
  it('draws no middle for circles that do not touch', () => {
    expect(lensPath(0, 300, 0, 100)).toBe('')
    expect(lensPath(0, 60, 0, 100)).toMatch(/^M/)
  })
})

describe('confettiPieces', () => {
  it('makes the same pieces for the same seed', () => {
    expect(confettiPieces(10, 7)).toEqual(confettiPieces(10, 7))
    expect(confettiPieces(10, 7)).toHaveLength(10)
  })
})

describe('raceTrack', () => {
  const day = 86_400_000
  const line = (shift, per) => Array.from({ length: 50 }, (_, i) => [Date.UTC(2023, 0, 1) + (i * 20 + shift) * day, i * per])
  it('starts both runners at the beginning and ends them in order of who has more XP', () => {
    const t = raceTrack({ a: line(0, 4_000_000), b: line(40, 3_000_000) })
    const start = t.at(0)
    expect(start.a).toBe(0)
    expect(start.b).toBe(0)
    const end = t.at(1)
    expect(end.a).toBeGreaterThan(end.b)
    expect(end.a).toBeLessThanOrEqual(1)
  })
  it('puts the one that got there first ahead part of the way through', () => {
    const t = raceTrack({ a: line(0, 4_000_000), b: line(200, 4_000_000) })
    const mid = t.at(0.6)
    expect(mid.a).toBeGreaterThan(mid.b)
  })
  it('moves forward through real time', () => {
    const t = raceTrack({ a: line(0, 4_000_000), b: line(40, 4_000_000) })
    expect(t.at(0.5).t).toBeGreaterThan(t.at(0.2).t)
    expect(t.at(2).t).toBe(t.at(1).t)
  })
  it('marks XP levels along the track, in order and not crowded', () => {
    const { flags } = raceTrack({ a: line(0, 4_000_000), b: line(40, 4_000_000) })
    expect(flags.length).toBeGreaterThan(1)
    flags.forEach((f, n) => n && expect(f.at - flags[n - 1].at).toBeGreaterThanOrEqual(0.13))
  })
  it('has nothing to race without two readings each', () => {
    expect(raceTrack({ a: [], b: [] })).toBeNull()
    expect(raceTrack({ a: [[1, 1]], b: [[1, 1], [2, 2]] })).toBeNull()
  })
})
