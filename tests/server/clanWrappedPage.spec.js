import { describe, expect, it } from 'vitest'
import { CLAN_WRAPPED_PAGE } from '../../src/data/clanWrappedPage'
import { fitDescription, fitTitle } from '../../server/src/utils/seoText.js'
import { KNOWN_ROUTES } from '../../server/src/utils/knownRoutes.js'

describe('the clan Wrapped page for search', () => {
  it('has a title and description that a search result shows whole', () => {
    expect(fitTitle(CLAN_WRAPPED_PAGE.title)).toBe(CLAN_WRAPPED_PAGE.title)
    expect(fitDescription(CLAN_WRAPPED_PAGE.description)).toBe(CLAN_WRAPPED_PAGE.description)
    expect(CLAN_WRAPPED_PAGE.h1.toLowerCase()).toContain('clan')
  })

  it('answers how to get it first, and every question has an answer', () => {
    expect(CLAN_WRAPPED_PAGE.faq[0].q).toBe('How do I get my clan\'s Wrapped?')
    expect(CLAN_WRAPPED_PAGE.faq.every((f) => f.q && f.a)).toBe(true)
  })

  it('is a known page', () => {
    expect(CLAN_WRAPPED_PAGE.path).toBe('/clan-wrapped')
    expect(KNOWN_ROUTES).toContain(CLAN_WRAPPED_PAGE.path)
  })
})
