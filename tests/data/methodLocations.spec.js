import { describe, expect, it } from 'vitest'
import { METHOD_LOCATIONS, locationsFor, parsePlaces, placesLine, wikiUrl } from '../../src/data/methodLocations.js'
import { TRAINING_METHODS } from '../../src/data/trainingMethods.js'

describe('method locations', () => {
  it('only names methods that exist', () => {
    const ids = new Set(TRAINING_METHODS.map((m) => m.id))
    expect(Object.keys(METHOD_LOCATIONS).filter((id) => !ids.has(id))).toEqual([])
  })

  it('keeps every entry to at most four places, each with a name', () => {
    for (const [id, places] of Object.entries(METHOD_LOCATIONS)) {
      expect(places.length, id).toBeGreaterThan(0)
      expect(places.length, id).toBeLessThanOrEqual(4)
      for (const p of places) expect(p.name.length, id).toBeGreaterThan(2)
    }
  })

  it('has no leftover summary markers in a note', () => {
    for (const [id, places] of Object.entries(METHOD_LOCATIONS)) for (const p of places) expect(`${p.name} ${p.note}`, id).not.toMatch(/\(sum\)|\*/)
  })

  it('splits "Place: note ; Place: note"', () => {
    expect(parsePlaces('A: one ; B: two: more ; C')).toEqual([
      { name: 'A', note: 'one' },
      { name: 'B', note: 'two: more' },
      { name: 'C', note: '' },
    ])
  })

  it('finds the places of a method, and Strength and Defence use the Attack entry', () => {
    const wc = TRAINING_METHODS.find((m) => m.id === 'woodcutting-yew')
    expect(locationsFor(wc)[0].name).toBe('Woodcutting Guild')
    expect(locationsFor({ id: 'strength-crabs', skill: 'Strength' })).toEqual(METHOD_LOCATIONS['attack-crabs'])
    expect(locationsFor({ id: 'defence-sand-crabs', skill: 'Defence' })).toEqual(METHOD_LOCATIONS['attack-sand-crabs'])
    expect(locationsFor({ id: 'herblore-nothing', skill: 'Herblore' })).toEqual([])
    expect(locationsFor(null)).toEqual([])
  })

  it('writes the first places as one short line', () => {
    expect(placesLine({ id: 'woodcutting-yew', skill: 'Woodcutting' })).toBe('Woodcutting Guild · South of the Seers\' flax field')
    expect(placesLine({ id: 'woodcutting-yew', skill: 'Woodcutting' }, 1)).toBe('Woodcutting Guild')
    expect(placesLine({ id: 'nope', skill: 'Herblore' })).toBe('')
  })

  it('links a place to the Wiki search, cut at a bracket', () => {
    expect(wikiUrl('Cape Conch mine')).toBe('https://oldschool.runescape.wiki/?search=Cape%20Conch%20mine')
    expect(wikiUrl('Sand Crabs (Hosidius south coast)')).toBe('https://oldschool.runescape.wiki/?search=Sand%20Crabs')
    expect(wikiUrl('Blast Mine, Lovakengj')).toBe('https://oldschool.runescape.wiki/?search=Blast%20Mine')
    expect(wikiUrl('Infernal shale, Chasm of Fire')).toBe('https://oldschool.runescape.wiki/?search=Chasm%20of%20Fire')
  })
})
