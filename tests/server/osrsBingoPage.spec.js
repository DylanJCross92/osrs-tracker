import { describe, expect, it } from 'vitest'
import { OSRS_BINGO } from '../../src/data/osrsBingo'
import { fitDescription, fitTitle } from '../../server/src/utils/seoText.js'
import { THEMES } from '../../src/utils/bingoPresets'

describe('the OSRS bingo maker page for search', () => {
  it('has a title and description that a search result shows whole', () => {
    expect(fitTitle(OSRS_BINGO.title)).toBe(OSRS_BINGO.title)
    expect(fitDescription(OSRS_BINGO.description)).toBe(OSRS_BINGO.description)
    expect(OSRS_BINGO.title.toLowerCase()).toContain('osrs bingo')
    expect(OSRS_BINGO.h1.toLowerCase()).toContain('osrs bingo')
  })

  it('answers how to make a board first, and every question has an answer', () => {
    expect(OSRS_BINGO.faq[0].q).toBe('How do I make an OSRS bingo board?')
    expect(OSRS_BINGO.faq.every((f) => f.q && f.a)).toBe(true)
  })

  it('shows a full example board with one free square in the middle', () => {
    const { size, tiles } = OSRS_BINGO.sample
    expect(tiles).toHaveLength(size * size)
    expect(tiles.filter((t) => t.kind === 'free')).toHaveLength(1)
    expect(tiles[(size * size - 1) / 2].kind).toBe('free')
  })

  it('describes every preset theme the setup page offers', () => {
    expect(OSRS_BINGO.presets.themes.map((t) => t.name).sort()).toEqual(THEMES.map((t) => t.label).sort())
  })

  it('sends people to a clan to make one', () => {
    expect(OSRS_BINGO.path).toBe('/osrs-bingo')
    expect(OSRS_BINGO.cta.to).toBe('/clans/mine')
  })
})
