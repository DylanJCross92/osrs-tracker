import { describe, expect, it } from 'vitest'
import { seasonYear } from '../../server/src/services/wrapped.service.js'
import { WRAPPED_ALTERNATIVES } from '../../src/data/wrappedAlternatives'
import { WRAPPED_FAQ, fillYear } from '../../src/data/wrappedFaq.js'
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
    const description = 'Free OSRS Wrapped 2026, your RuneScape year in review: XP gained, 99s, boss kills, biggest day and streaks as a story to share. Type your name, no sign-up.'
    expect(fitTitle(title)).toBe(title)
    expect(fitDescription(description)).toBe(description)
  })

  it('answers what Wrapped is first', () => {
    expect(WRAPPED_FAQ[0].q).toBe('What is OSRS Wrapped?')
    expect(WRAPPED_FAQ.every((f) => f.q && f.a)).toBe(true)
  })

  it('fills the season\'s year into the questions, leaving no placeholder behind', () => {
    const faq = fillYear(WRAPPED_FAQ, 2026)
    expect(faq.some((f) => f.q === 'How do I see my OSRS Year in Review 2026?')).toBe(true)
    expect(JSON.stringify(faq)).not.toContain('{year}')
  })

  it('has an alternatives page whose short answer points at options on the page', () => {
    const page = fillYear(WRAPPED_ALTERNATIVES, 2026)
    expect(JSON.stringify(page)).not.toContain('{year}')
    const ids = page.options.map((o) => o.id)
    expect(page.picks.map((p) => p.id)).toEqual(ids)
    expect(page.options.filter((o) => o.ours).map((o) => o.id)).toEqual(['tickgains'])
  })
})
