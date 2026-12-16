import { describe, expect, it } from 'vitest'
import { MIN_PLAYERS, bragFor, summarizeStandings } from '../../server/src/utils/wrappedStandings.js'

// 200 years: XP from 1 to 200, ten of them Marathoners, half Grinders.
const rows = Array.from({ length: 200 }, (_, i) => ({ xp: String(i + 1), persona: i < 10 ? 'marathoner' : i < 110 ? 'grinder' : i < 112 ? 'maxer' : i === 112 ? 'completionist' : 'adventurer' }))
const standings = summarizeStandings(rows)
const year = (totalXp, key, title = 'The Title') => ({ totalXp, persona: { key, title } })

describe('where a Wrapped stands among the rest', () => {
  it('says how many players gained less, rounded down', () => {
    expect(bragFor(year(184, 'grinder'), standings).xp).toBe('More XP than 91% of players on TickGains')
  })

  it('calls the very top the top 1%, never 100%', () => {
    expect(bragFor(year(200, 'grinder'), standings).xp).toBe('Top 1% for XP on TickGains')
    expect(bragFor(year(999999, 'grinder'), standings).xp).toBe('Top 1% for XP on TickGains')
  })

  it('keeps quiet about a year in the bottom half', () => {
    expect(bragFor(year(100, 'grinder'), standings).xp).toBeUndefined()
  })

  it('brags about a rare title and not a common one', () => {
    expect(bragFor(year(5, 'marathoner', 'The Marathoner'), standings).persona).toBe('Only 5% of players are The Marathoner')
    expect(bragFor(year(5, 'completionist', 'The Completionist'), standings).persona).toBe('Fewer than 1% of players are The Completionist')
    expect(bragFor(year(5, 'grinder', 'The Grinder'), standings).persona).toBeUndefined()
  })

  it('never brags about the title everyone else gets, or one nobody has been counted with', () => {
    expect(bragFor(year(5, 'adventurer'), summarizeStandings(rows.map((r, i) => ({ ...r, persona: i ? 'grinder' : 'adventurer' })))).persona).toBeUndefined()
    expect(bragFor(year(5, 'sprinter'), standings).persona).toBeUndefined()
  })

  it('says nothing until there are enough players to compare with', () => {
    expect(bragFor(year(999999, 'marathoner'), summarizeStandings(rows.slice(0, MIN_PLAYERS - 1)))).toEqual({})
    expect(bragFor(null, standings)).toEqual({})
  })
})
