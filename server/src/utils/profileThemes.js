// The colour themes a claimed profile's owner can choose, and what each takes to unlock. Only the keys and rules live here; the colours are the
// site's (src/data/profileThemes.js, kept in step by tests/server/profileThemes.spec.js). Pure, so it is easy to test.
import { SKILL_NAMES } from '../services/osrsHiscores.service.js'
import { ETERNAL_WINS } from './campfires.js'

export const XP_200M = 200_000_000
export { ETERNAL_WINS }

const levelOf = (facts, skill) => Number(facts.skills?.[skill]?.level) || 0
const xpOf = (facts, skill) => Number(facts.skills?.[skill]?.xp) || 0

// key -> whether these facts about a player unlock it. facts: { skills, overallLevel, overallXp, combat, fireWins }.
const RULES = new Map([
  // Open to every claimed profile.
  ['midnight', () => true],
  ['plum', () => true],
  ['stone', () => true],
  // Earned.
  ['total2000', (f) => Number(f.overallLevel) >= 2000],
  ['billion', (f) => Number(f.overallXp) >= 1_000_000_000],
  ['combat126', (f) => Number(f.combat) >= 126],
  ['maxed', (f) => SKILL_NAMES.every((s) => levelOf(f, s) >= 99)],
  ['firekeeper', (f) => Number(f.fireWins) >= 1],
  ['eternal', (f) => Number(f.fireWins) >= ETERNAL_WINS],
  ...SKILL_NAMES.map((s) => [`skill99:${s}`, (f) => levelOf(f, s) >= 99]),
  ...SKILL_NAMES.map((s) => [`skill200:${s}`, (f) => xpOf(f, s) >= XP_200M]),
])

export const THEME_KEYS = [...RULES.keys()]
export const isThemeKey = (key) => typeof key === 'string' && RULES.has(key)
export const themeUnlocked = (key, facts) => isThemeKey(key) && RULES.get(key)(facts || {})
export const unlockedThemes = (facts) => THEME_KEYS.filter((k) => themeUnlocked(k, facts))
