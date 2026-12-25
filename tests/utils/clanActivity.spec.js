import { describe, it, expect } from 'vitest'
import { agoText, dayLabel, recordValueText, recordWhen } from '@/utils/clanActivity'

describe('clan activity wording', () => {
  it('reads a day key as a short date', () => {
    expect(dayLabel('2026-12-24')).toBe('Dec 24')
    expect(dayLabel('2026-01-05')).toBe('Jan 5')
    expect(dayLabel('nope')).toBe('')
  })
  it('writes a record value with its unit', () => {
    expect(recordValueText({ unit: 'xp', value: 1_075_915 })).toBe('1.08M XP')
    expect(recordValueText({ unit: 'days', value: 44 })).toBe('44 days')
    expect(recordValueText({ unit: 'wins', value: 1 })).toBe('1 win')
    expect(recordValueText({ unit: 'skills', value: 24 })).toBe('24 skills at 99')
    expect(recordValueText({ unit: 'players', value: 9 })).toBe('9 players')
  })
  it('says when a record was set', () => {
    expect(recordWhen({ start: '2026-12-11', end: '2026-12-17' })).toBe('Dec 11 to Dec 17')
    expect(recordWhen({ start: '2026-12-24', end: '2026-12-24' })).toBe('Dec 24')
    expect(recordWhen({})).toBe('')
  })
  it('says how long ago', () => {
    const now = new Date('2026-12-24T12:00:00Z').getTime()
    expect(agoText(now - 20_000, now)).toBe('just now')
    expect(agoText(now - 5 * 60_000, now)).toBe('5 minutes ago')
    expect(agoText(now - 3 * 3_600_000, now)).toBe('3 hours ago')
    expect(agoText(now - 2 * 86_400_000, now)).toBe('2 days ago')
  })
})
