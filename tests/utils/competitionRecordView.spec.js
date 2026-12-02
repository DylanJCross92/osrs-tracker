import { describe, expect, it } from 'vitest'
import { badgeNote, bestFinishText, hasCompeted, ordinal, winsChip } from '@/utils/competitionRecord'

describe('ordinal', () => {
  it('writes places in words', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 101, 111].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '101st', '111th'])
  })
})

describe('bestFinishText', () => {
  it('says the place and the field, or nothing', () => {
    expect(bestFinishText({ rank: 2, of: 12 })).toBe('2nd of 12')
    expect(bestFinishText(null)).toBe('')
  })
})

describe('badgeNote', () => {
  it('says how often a won badge was earned', () => {
    expect(badgeNote({ key: 'top3', earned: true, count: 1, description: 'x' })).toBe('Earned')
    expect(badgeNote({ key: 'top3', earned: true, count: 4, description: 'x' })).toBe('4 times')
  })
  it('shows progress towards the next step on a stepped badge', () => {
    expect(badgeNote({ key: 'played', earned: true, count: 6, next: 10, description: 'x' })).toBe('6 of 10 for the next')
    expect(badgeNote({ key: 'played', earned: true, count: 50, next: null, description: 'x' })).toBe('Earned')
  })
  it('says what it takes when not won yet, with progress when there is one', () => {
    expect(badgeNote({ key: 'runner_up', earned: false, count: 0, description: 'Finish second in a competition' })).toBe('Finish second in a competition')
    expect(badgeNote({ key: 'streak', earned: false, count: 1, next: 2, description: 'Win 2 competitions in a row' })).toBe('Win 2 competitions in a row (1 of 2)')
  })
})

describe('hasCompeted and winsChip', () => {
  it('needs a finished competition', () => {
    expect(hasCompeted(null)).toBe(false)
    expect(hasCompeted({ played: 0 })).toBe(false)
    expect(hasCompeted({ played: 2 })).toBe(true)
  })
  it('shows a chip from the first win, and mentions the weekly race', () => {
    expect(winsChip({ wins: 0 })).toBeNull()
    expect(winsChip(null)).toBeNull()
    expect(winsChip({ wins: 1, weeklyWins: 0 })).toMatchObject({ text: '1 competition win' })
    expect(winsChip({ wins: 3, weeklyWins: 2 })).toMatchObject({ text: '3 competition wins', hint: '2 of them in the TickGains weekly race' })
  })
})
