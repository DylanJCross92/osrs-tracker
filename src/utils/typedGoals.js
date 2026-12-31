// Goals typed into the planner's search box: "93 ranged", "ranged to 93", "99 att str def", "13m slayer", "base 70". Pure, so it is easy to test.
// Anything that is not wholly such a goal is left to the ordinary search, so quest and item names are never taken for one.
import { MAX_VIRTUAL_LEVEL, MAX_XP } from '@/utils/planner'
import { SKILL_NAMES } from '@/utils/osrsSkills'

const SHORT = {
  Attack: ['att', 'atk'],
  Defence: ['def', 'defense'],
  Strength: ['str'],
  Hitpoints: ['hp', 'hitpoint', 'health'],
  Ranged: ['range', 'ranging', 'rng'],
  Prayer: ['pray'],
  Magic: ['mage', 'maging'],
  Cooking: ['cook'],
  Woodcutting: ['wc', 'wcing', 'woodcut', 'woodcutting'],
  Fletching: ['fletch'],
  Fishing: ['fish'],
  Firemaking: ['fm', 'fming'],
  Crafting: ['craft'],
  Smithing: ['smith'],
  Mining: ['mine'],
  Herblore: ['herb'],
  Agility: ['agil', 'agi'],
  Thieving: ['thieve', 'thiev', 'thief'],
  Slayer: ['slay', 'slaying'],
  Farming: ['farm'],
  Runecraft: ['rc', 'rcing', 'runecrafting'],
  Hunter: ['hunt', 'hunting'],
  Construction: ['con', 'cons'],
  Sailing: ['sail'],
}
const ALIASES = new Map(SKILL_NAMES.flatMap((s) => [s.toLowerCase(), ...(SHORT[s] || [])].map((word) => [word, [s]])))
ALIASES.set('melee', ['Attack', 'Strength', 'Defence'])

// Words that only join the goal together.
const FILLER = new Set(['to', 'lvl', 'lv', 'level', 'levels', 'xp', 'exp', 'and', 'get', 'reach', 'hit', 'train', 'in', 'i', 'want', 'my', 'a', 'goal', 'skill', 'skills'])
const EVERY = new Set(['base', 'all'])

/** Every word that names a skill: the names, the short forms. */
export const skillWords = () => [...ALIASES.keys()]

/** The skills a word names (a short name, or the unfinished start of one), or null. */
export function skillsFor(word) {
  if (ALIASES.has(word)) return ALIASES.get(word)
  if (word.length < 4) return null
  const starts = SKILL_NAMES.filter((s) => s.toLowerCase().startsWith(word))
  return starts.length === 1 ? starts : null
}

/** The one skill the text names ("ranged", "wc"), or null. */
export function skillNamed(text) {
  const words = goalTokens(text)
  const found = words.length === 1 ? skillsFor(words[0]) : null
  return found?.length === 1 ? found[0] : null
}

/** "93" is a level, "13m" or "500000" is experience. */
export function amountFor(word) {
  const found = /^(\d+(?:\.\d+)?)([km]?)s?$/.exec(word)
  if (!found) return null
  const value = Number(found[1]) * (found[2] === 'k' ? 1_000 : found[2] === 'm' ? 1_000_000 : 1)
  if (found[2] || value > MAX_VIRTUAL_LEVEL) return value >= 100 ? { xp: Math.min(Math.round(value), MAX_XP) } : null
  return Number.isInteger(value) && value >= 2 ? { level: value } : null
}

export const goalTokens = (text) =>
  String(text || '')
    .toLowerCase()
    .replace(/(\d),(?=\d{3}(?!\d))/g, '$1')
    .replace(/\b(wood|fire|hit|rune|herb) (cutting|making|points|crafting|craft|lore)\b/g, '$1$2')
    // "99ranged" and "ranged99" read as two words; "13m" and "70s" stay one.
    .replace(/([a-z])(\d)/g, '$1 $2')
    .replace(/(\d)(?!(?:[kms])(?![a-z]))([a-z])/g, '$1 $2')
    .split(/[^a-z0-9.]+/)
    .map((w) => w.replace(/^\.+|\.+$/g, ''))
    .filter((w) => w && !FILLER.has(w))

/**
 * { goals: [{ skill, level } | { skill, xp }], base: level | null }, or null when the text is not a goal.
 * One amount covers every skill named ("70 att str def"); several are paired off in the order typed ("93 ranged 80 magic").
 */
export function parseTypedGoals(text) {
  const words = goalTokens(text)
  if (!words.length) return null
  const parts = []
  let every = false
  for (const word of words) {
    if (EVERY.has(word)) every = true
    else if (word === 'max' || word === 'maxed') parts.push({ amount: { level: 99 } })
    else {
      const amount = amountFor(word)
      const skills = amount ? null : skillsFor(word)
      if (amount) parts.push({ amount })
      else if (skills) parts.push(...skills.map((skill) => ({ skill })))
      else return null
    }
  }
  const amounts = parts.filter((p) => p.amount)
  const named = parts.filter((p) => p.skill)
  if (!amounts.length) return null
  // "max" on its own is every skill at 99.
  if (!named.length && !every && words.length === 1 && (words[0] === 'max' || words[0] === 'maxed')) return { goals: [], base: 99 }
  if (every) return !named.length && amounts.length === 1 && amounts[0].amount.level ? { goals: [], base: amounts[0].amount.level } : null
  if (!named.length) return null
  const goals = new Map()
  if (amounts.length === 1) for (const p of named) goals.set(p.skill, { skill: p.skill, ...amounts[0].amount })
  else {
    if (parts.length !== amounts.length * 2) return null
    for (let i = 0; i < parts.length; i += 2) {
      const [a, b] = [parts[i], parts[i + 1]]
      const amount = a.amount || b.amount
      const skill = a.skill || b.skill
      if (!amount || !skill) return null
      goals.set(skill, { skill, ...amount })
    }
  }
  return { goals: [...goals.values()], base: null }
}
