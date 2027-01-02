import { describe, expect, it } from 'vitest'
import { RENAME_COOLDOWN_DAYS, cleanNewName, continuesFrom, lowerSkills, renameWaitDays } from '../../server/src/utils/renameRules.js'

describe('cleanNewName', () => {
  it('keeps a name the game allows, trimmed and with single spaces', () => {
    expect(cleanNewName('  Lynx   Titan ')).toBe('Lynx Titan')
    expect(cleanNewName('Zezima')).toBe('Zezima')
    expect(cleanNewName('a_b-c 1')).toBe('a_b-c 1')
  })
  it('refuses anything else', () => {
    expect(cleanNewName('')).toBeNull()
    expect(cleanNewName('this name is far too long')).toBeNull()
    expect(cleanNewName("'; drop table")).toBeNull()
    expect(cleanNewName('-leading')).toBeNull()
    expect(cleanNewName(null)).toBeNull()
  })
})

describe('continuesFrom', () => {
  const before = { Attack: { xp: 1000 }, Magic: { xp: 500 } }
  it('is the same character when no skill lost experience', () => {
    expect(continuesFrom(before, { Attack: { xp: 1000 }, Magic: { xp: 900 }, Cooking: { xp: 5 } })).toBe(true)
  })
  it('is a different character when any skill has less', () => {
    expect(continuesFrom(before, { Attack: { xp: 999 }, Magic: { xp: 9000 } })).toBe(false)
    expect(continuesFrom(before, { Attack: { xp: 1000 } })).toBe(false)
  })
  it('has nothing to compare for a profile with no history', () => {
    expect(continuesFrom({}, { Attack: { xp: 1 } })).toBe(true)
    expect(continuesFrom(undefined, {})).toBe(true)
  })
})

describe('renameWaitDays', () => {
  const day = 86_400_000
  const now = Date.UTC(2026, 11, 7)
  it('is allowed with no earlier rename or after the cooldown', () => {
    expect(renameWaitDays(null, now)).toBe(0)
    expect(renameWaitDays(new Date(now - RENAME_COOLDOWN_DAYS * day), now)).toBe(0)
  })
  it('counts the days left, rounding up', () => {
    expect(renameWaitDays(new Date(now - 1 * day), now)).toBe(RENAME_COOLDOWN_DAYS - 1)
    expect(renameWaitDays(new Date(now - RENAME_COOLDOWN_DAYS * day + 1000), now)).toBe(1)
  })
})

describe('lowerSkills', () => {
  it('names each skill with less XP now than before', () => {
    expect(lowerSkills({ Attack: { xp: 1000 }, Magic: { xp: 900 } }, { Attack: { xp: 999 }, Magic: { xp: 9000 } })).toEqual([{ skill: 'Attack', before: 1000, after: 999 }])
    expect(lowerSkills({ Attack: { xp: 1000 } }, { Attack: { xp: 1000 } })).toEqual([])
    expect(lowerSkills({}, {})).toEqual([])
  })
})
