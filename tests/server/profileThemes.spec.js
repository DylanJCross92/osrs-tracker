import { describe, expect, it } from 'vitest'
import { THEME_KEYS, themeUnlocked, unlockedThemes } from '../../server/src/utils/profileThemes.js'
import { sanitizeProfilePage } from '../../server/src/utils/profilePage.js'
import { THEMES, capeImage, themeByKey, themeVars } from '../../src/data/profileThemes.js'
import { SCENE, SCENE_KEYS, sceneItems, spritePaths } from '../../src/data/themeScenes.js'
import { COLORS } from '../../src/data/themeSprites.js'
import { SKILL_NAMES } from '../../src/utils/osrsSkills.js'

const OPEN = ['midnight', 'plum', 'stone']
const skills = (over = {}, rest = { level: 1, xp: 0 }) => Object.fromEntries(SKILL_NAMES.map((s) => [s, over[s] || rest]))

describe('what unlocks a theme', () => {
  it('gives every claimed profile the open ones and nothing else', () => {
    expect(unlockedThemes({})).toEqual(OPEN)
    expect(unlockedThemes({ skills: skills(), overallLevel: 32, overallXp: 1154, combat: 3, fireWins: 0 })).toEqual(OPEN)
  })
  it('opens a skill’s cape at 99 and the rarer one at 200M, for that skill only', () => {
    const facts = { skills: skills({ Mining: { level: 99, xp: 13_034_431 }, Fishing: { level: 99, xp: 200_000_000 }, Magic: { level: 98, xp: 12_000_000 } }) }
    expect(unlockedThemes(facts)).toEqual([...OPEN, 'skill99:Fishing', 'skill99:Mining', 'skill200:Fishing'].sort((a, b) => THEME_KEYS.indexOf(a) - THEME_KEYS.indexOf(b)))
    expect(themeUnlocked('skill200:Mining', facts)).toBe(false)
    expect(themeUnlocked('skill99:Magic', facts)).toBe(false)
  })
  it('needs every skill for the max cape', () => {
    expect(themeUnlocked('maxed', { skills: skills({}, { level: 99, xp: 13_034_431 }) })).toBe(true)
    expect(themeUnlocked('maxed', { skills: skills({ Sailing: { level: 98, xp: 12_000_000 } }, { level: 99, xp: 13_034_431 }) })).toBe(false)
  })
  it('opens milestones at their mark', () => {
    expect(['total2000', 'billion', 'combat126'].map((k) => themeUnlocked(k, { overallLevel: 1999, overallXp: 999_999_999, combat: 125 }))).toEqual([false, false, false])
    expect(['total2000', 'billion', 'combat126'].map((k) => themeUnlocked(k, { overallLevel: 2000, overallXp: 1_000_000_000, combat: 126 }))).toEqual([true, true, true])
  })
  it('counts campfire wins', () => {
    expect(themeUnlocked('firekeeper', { fireWins: 1 })).toBe(true)
    expect(themeUnlocked('eternal', { fireWins: 9 })).toBe(false)
    expect(themeUnlocked('eternal', { fireWins: 10 })).toBe(true)
  })
  it('knows no other keys, and a save turns anything else into the site’s own colors', () => {
    expect(themeUnlocked('skill99:Overall', { skills: { Overall: { level: 99 } } })).toBe(false)
    expect(sanitizeProfilePage({ theme: 'skill99:Mining' }).theme).toBe('skill99:Mining')
    for (const theme of ['classic', '', '__proto__', 'red; background: url(x)', 7, null]) expect(sanitizeProfilePage({ theme }).theme).toBe('')
    expect('theme' in sanitizeProfilePage({ bio: 'hi' })).toBe(false)
  })
})

describe('the themes’ looks', () => {
  it('has colors for exactly the themes the server knows', () => {
    expect(THEMES.map((t) => t.key).sort()).toEqual([...THEME_KEYS].sort())
  })
  it('keeps text, quiet text and the accent readable on every theme', () => {
    const lum = (hex) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
      return 0.2126 * r + 0.7152 * g + 0.0722 * b
    }
    const contrast = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05)
    for (const t of THEMES) {
      const v = themeVars(t)
      for (const on of ['--bg', '--panel', '--panel-alt', '--bg-glow']) {
        expect(contrast(v['--text'], v[on]), `${t.key} text on ${on}`).toBeGreaterThan(7)
        expect(contrast(v['--muted'], v[on]), `${t.key} muted on ${on}`).toBeGreaterThan(4.5)
        expect(contrast(v['--gold'], v[on]), `${t.key} accent on ${on}`).toBeGreaterThan(4.5)
      }
      expect(contrast(v['--gold-ink'], v['--gold']), `${t.key} button text`).toBeGreaterThan(4.5)
    }
  })
  it('says how far off a locked theme is', () => {
    expect(themeByKey('skill99:Mining').progress({ skills: { Mining: { level: 87 } } })).toBe('Level 87 now')
    expect(themeByKey('skill200:Mining').progress({ skills: { Mining: { xp: 13_050_000 } } })).toBe('186.9M XP to go')
    expect(themeByKey('maxed').progress({ skills: { Mining: { level: 99 } } })).toBe('1 of 24 skills at 99')
    expect(themeByKey('eternal').progress({ fireWins: 3 })).toBe('3 of 10 wins')
  })
})

describe('the scenes behind themed headers', () => {
  it('gives every earned theme a scene, and the open ones none', () => {
    expect(THEMES.filter((t) => !t.scene).map((t) => t.key)).toEqual(OPEN)
    for (const t of THEMES.filter((x) => x.scene)) expect(SCENE_KEYS, t.key).toContain(t.scene)
    for (const skill of SKILL_NAMES) expect(themeByKey(`skill99:${skill}`).scene).toBe(skill)
  })
  it('draws each scene from well formed sprites in known colors', () => {
    for (const t of THEMES.filter((x) => x.scene)) {
      const items = sceneItems(t)
      expect(items.length, t.key).toBeGreaterThan(10)
      for (const it of items) {
        expect(new Set(it.sprite.map((row) => row.length)).size, `${t.key} at ${it.x},${it.y}: ${it.sprite[0]}`).toBe(1)
        expect(it.sprite.join('').split('').filter((c) => c !== '.' && c !== ' ' && !COLORS[it.swap?.[c] || c]), t.key).toEqual([])
        expect(Number.isFinite(it.x) && Number.isFinite(it.y), t.key).toBe(true)
      }
      // Something is happening where the header keeps room for it, and it moves.
      expect(items.some((it) => it.anim && it.x > SCENE.focus - 40 && it.x < SCENE.focus + 50), t.key).toBe(true)
    }
  })
  it('turns a sprite into one path for each color', () => {
    expect(spritePaths(['nn.', '.bb'])).toEqual([{ fill: COLORS.n, d: 'M0 0h2v1h-2z' }, { fill: COLORS.b, d: 'M1 1h2v1h-2z' }])
    expect(spritePaths(['X'], { X: 'r' })).toEqual([{ fill: COLORS.r, d: 'M0 0h1v1h-1z' }])
  })
  it('hangs the skill’s own cape, trimmed for 200M', () => {
    expect(themeByKey('skill99:Ranged').cape.icon).toBe('https://oldschool.runescape.wiki/images/Ranging_cape.png')
    expect(themeByKey('skill200:Woodcutting').cape.icon).toBe('https://oldschool.runescape.wiki/images/Woodcut._cape(t).png')
    expect(themeByKey('skill99:Construction').cape.render).toBe('https://oldschool.runescape.wiki/images/thumb/Construct._cape_detail.png/150px-Construct._cape_detail.png')
    expect(capeImage('Max')).toBe('https://oldschool.runescape.wiki/images/Max_cape.png')
  })
})
