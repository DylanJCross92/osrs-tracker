import { describe, expect, it } from 'vitest'
import { CLAN_IMPORT } from '../../src/data/clanImport'
import { fitDescription, fitTitle } from '../../server/src/utils/seoText.js'
import { KNOWN_ROUTES } from '../../server/src/utils/knownRoutes.js'
import { MAX_CLANS_PER_USER, MAX_MEMBERS } from '../../server/src/utils/clans.js'

describe('the clan import page for search', () => {
  it('has a title and description that a search result shows whole', () => {
    expect(fitTitle(CLAN_IMPORT.title)).toBe(CLAN_IMPORT.title)
    expect(fitDescription(CLAN_IMPORT.description)).toBe(CLAN_IMPORT.description)
    expect(CLAN_IMPORT.title).toContain('Wise Old Man')
    expect(CLAN_IMPORT.h1).toContain('Wise Old Man')
  })

  it('answers how to import first, and every question has an answer', () => {
    expect(CLAN_IMPORT.faq[0].q).toBe('How do I import my clan from Wise Old Man?')
    expect(CLAN_IMPORT.faq.every((f) => f.q && f.a)).toBe(true)
  })

  it('states the limits the clans really have', () => {
    const limits = CLAN_IMPORT.faq.find((f) => f.q === 'How many members can a clan have?').a
    expect(limits).toContain(`Up to ${MAX_MEMBERS}`)
    expect(limits).toContain(`up to ${MAX_CLANS_PER_USER} clans`)
  })

  it('says who can import, and tells people about join requirements and Clan Wrapped', () => {
    const q = (t) => CLAN_IMPORT.faq.find((f) => f.q === t)
    expect(q('Who can import a clan?').a).toContain('leader, administrator or moderator')
    expect(q('Can I choose who joins my clan?').a).toContain('requirements')
    expect(q('What is Clan Wrapped?').a).toContain('achievements')
    const names = CLAN_IMPORT.gets.items.map((i) => i.name)
    expect(names).toEqual(expect.arrayContaining(['Clan Wrapped', 'Choose who can join', 'Look after your members']))
  })

  it('is a known page, and its button opens the import window', () => {
    expect(CLAN_IMPORT.path).toBe('/wise-old-man-clan-import')
    expect(KNOWN_ROUTES).toContain(CLAN_IMPORT.path)
    expect(CLAN_IMPORT.cta.to).toBe('/clans?import=1')
  })
})
