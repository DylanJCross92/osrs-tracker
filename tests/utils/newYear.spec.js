import { describe, expect, it } from 'vitest'
import { countdownText, newYearCountdown } from '@/utils/resolutionYear'

describe('the countdown to the new year', () => {
  it('counts days, hours and minutes to 1 January', () => {
    expect(newYearCountdown(2027, new Date(2026, 11, 26, 21, 0))).toEqual({ started: false, days: 5, hours: 3, minutes: 0 })
    expect(newYearCountdown(2027, new Date(2026, 11, 31, 23, 15))).toEqual({ started: false, days: 0, hours: 0, minutes: 45 })
  })
  it('says it in words, with the singular where it is one', () => {
    expect(countdownText(2027, new Date(2026, 11, 26, 21, 0))).toBe('5 days, 3 hours to 2027')
    expect(countdownText(2027, new Date(2026, 11, 26, 0, 0))).toBe('6 days to 2027')
    expect(countdownText(2027, new Date(2026, 11, 30, 23, 0))).toBe('1 day, 1 hour to 2027')
    expect(countdownText(2027, new Date(2026, 11, 31, 22, 30))).toBe('1 hour, 30 minutes to 2027')
    expect(countdownText(2027, new Date(2026, 11, 31, 23, 59, 30))).toBe('1 minute to 2027')
  })
  it('turns into how far into the year it is once it has begun', () => {
    expect(newYearCountdown(2027, new Date(2027, 0, 11))).toMatchObject({ started: true, daysIn: 10 })
    expect(countdownText(2027, new Date(2027, 0, 1, 0, 5))).toMatch(/^2027 has begun, with \d+ weeks to make it count$/)
    expect(countdownText(2027, new Date(2027, 0, 13))).toMatch(/^2027 is 12 days old, with 5\d weeks left$/)
  })
})
