import { describe, expect, it } from 'vitest'
import { seasonYear } from '../../server/src/services/wrapped.service.js'
import { WRAPPED_FAQ } from '../../src/data/wrappedFaq.js'
import { wrappedSeason } from '../../src/utils/wrapped.js'
import { fitDescription, fitTitle } from '../../server/src/utils/seoText.js'

describe('the Wrapped page for search', () => {
  it('is about the same year on the server as in the app, every month', () => {
    for (let month = 0; month < 12; month++) {
      const now = new Date(2027, month, 15)
      expect(seasonYear(now)).toBe(wrappedSeason(now).year)
    }
  })

  it('has a title and description that a search result shows whole', () => {
    const title = 'OSRS Wrapped 2026: Your RuneScape Year in Review | TickGains'
    const description = 'See your 2026 in OSRS: XP gained, 99s, boss kills, biggest day, streaks and what kind of player you are. Free, no sign-up.'
    expect(fitTitle(title)).toBe(title)
    expect(fitDescription(description)).toBe(description)
  })

  it('answers what Wrapped is first', () => {
    expect(WRAPPED_FAQ[0].q).toBe('What is OSRS Wrapped?')
    expect(WRAPPED_FAQ.every((f) => f.q && f.a)).toBe(true)
  })
})
