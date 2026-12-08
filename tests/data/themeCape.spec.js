import { describe, expect, it } from 'vitest'
import { capeTier, dressTheme, themeByKey } from '../../src/data/profileThemes.js'

const skills = (obj) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, typeof v === 'number' ? { level: v, xp: 0 } : v]))
const attack99 = themeByKey('skill99:Attack')
const attack200 = themeByKey('skill200:Attack')

describe('the cape a player wears for a skill theme', () => {
  it('is the plain cape with just the one 99', () => {
    const s = skills({ Attack: 99, Strength: 80 })
    expect(capeTier(attack99, s)).toBe('plain')
    const dressed = dressTheme(attack99, s)
    expect(dressed.cape.icon).toContain('Attack_cape.png')
    expect(dressed.cape.icon).not.toContain('(t)')
  })

  it('is the trimmed cape with more than one 99', () => {
    const s = skills({ Attack: 99, Strength: 99 })
    expect(capeTier(attack99, s)).toBe('trimmed')
    const dressed = dressTheme(attack99, s)
    expect(dressed.cape.icon).toContain('Attack_cape(t).png')
    expect(dressed.cape.render).toContain('Attack_cape(t)_detail')
    expect(dressed.cape.trim).toBe('#e8bd55')
  })

  it('keeps the 99 theme to the 99 capes even with 200M XP in the skill', () => {
    const s = skills({ Attack: { level: 99, xp: 200_000_000 }, Strength: 99 })
    expect(capeTier(attack99, s)).toBe('trimmed')
    expect(dressTheme(attack99, s).earned).toBe('99 Attack')
    expect(capeTier(attack99, skills({ Attack: { level: 99, xp: 200_000_000 } }))).toBe('plain')
  })

  it('gives the 200M theme its own treatment, even before it is earned (trying it on)', () => {
    expect(capeTier(attack200, skills({ Attack: 70 }))).toBe('mastery')
    expect(dressTheme(attack200, skills({ Attack: 70 })).earned).toBe('200M Attack XP')
  })

  it('leaves themes without a skill alone, and copes with no stats', () => {
    const maxed = themeByKey('maxed')
    expect(dressTheme(maxed, skills({ Attack: 99 }))).toBe(maxed)
    expect(capeTier(maxed, {})).toBeNull()
    expect(capeTier(attack99, undefined)).toBe('plain')
    expect(dressTheme(themeByKey('midnight'), undefined).key).toBe('midnight')
  })

  it('uses the wiki name for the odd ones', () => {
    const s = skills({ Woodcutting: 99, Ranged: 99 })
    expect(dressTheme(themeByKey('skill99:Woodcutting'), s).cape.icon).toContain('Woodcut._cape(t).png')
    expect(dressTheme(themeByKey('skill99:Ranged'), s).cape.icon).toContain('Ranging_cape(t).png')
  })
})
