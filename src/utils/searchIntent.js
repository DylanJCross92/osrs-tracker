// Searches that ask for suggestions rather than name something: "afk training", "money making", "fast mining xp", "easy quests", "rare items".
// Pure, so it is easy to test. A search is only read this way when every word of it is understood; anything else is an ordinary search, so
// quest and item names are never taken for one.
import { skillsFor } from '@/utils/typedGoals'

const PHRASES = [
  [/\b(money|gp|gold)[\s-]*(making|maker|makers|make)\b/g, 'profit'],
  [/\b(make|making|earn|earning)\s+(money|gp|gold)\b/g, 'profit'],
  [/\b(low|no|minimal)[\s-]+(effort|attention|intensity|clicks?|click intensity)\b/g, 'afk'],
  [/\bafk[\s'-]*able\b/g, 'afk'],
  [/\b(low|no)[\s-]+cost\b/g, 'cheap'],
  [/\bfree[\s-]+to[\s-]+play\b/g, ''],
]
const MODES = {
  afk: ['afk', 'idle', 'chill', 'lazy', 'relaxed', 'relaxing', 'passive'],
  profit: ['profit', 'profits', 'profitable', 'money', 'gp', 'gold', 'moneymaking', 'moneymaker'],
  cheap: ['cheap', 'cheapest', 'free'],
  fast: ['fast', 'fastest', 'quick', 'quickest', 'efficient', 'best'],
}
// Words that ask for nothing by themselves.
const FILLER = new Set([
  'a', 'an', 'the', 'to', 'for', 'of', 'in', 'on', 'at', 'me', 'my', 'i', 'can', 'should', 'do', 'what', 'some', 'something', 'stuff', 'please',
  'show', 'find', 'with', 'and', 'while', 'good', 'get', 'getting', 'way', 'ways', 'method', 'methods', 'option', 'options', 'idea', 'ideas',
  'recommend', 'recommended', 'recommendation', 'recommendations', 'make', 'making', 'how', 'is', 'are', 'there', 'any',
])
const TRAINING = new Set(['training', 'train', 'xp', 'exp', 'experience', 'skill', 'skills', 'skilling', 'level', 'levels', 'leveling', 'levelling', 'gains'])
const QUESTS = new Set(['quest', 'quests', 'questing'])
const ITEMS = new Set(['item', 'items', 'drop', 'drops', 'gear', 'upgrade', 'upgrades'])
const EASY = new Set(['easy', 'easiest', 'simple', 'novice', 'beginner', 'common'])
const HARD = new Set(['hard', 'hardest', 'difficult', 'master', 'grandmaster', 'rare', 'rarest'])
const SHORT = new Set(['short', 'shortest', 'quick', 'quickest', 'fast', 'fastest'])
const LONG = new Set(['long', 'longest'])

/** "afk", "low effort", "idle"...: the words that ask for a way to train that takes little attention. */
export const AFK_WORDS = new Set(MODES.afk)
export const LOW_EFFORT = /\b(low|no|minimal)[\s-]+(effort|attention|intensity|clicks?|click intensity)\b/g

/** The words that ask for a kind of training (afk, profit, cheap, fast...). */
export const intentWords = () => Object.values(MODES).flat()

const modeOf = (word) => Object.keys(MODES).find((m) => MODES[m].includes(word)) || null

/**
 * { kind: 'training', afk, profit, cheap, fast, skills: [] } (no skills: all of them),
 * { kind: 'quests', difficulty: 'easy' | 'hard' | null, length: 'short' | 'long' | null },
 * { kind: 'items', order: 'easy' | 'hard' }, or null for an ordinary search.
 */
export function searchIntent(text) {
  let said = String(text || '').toLowerCase()
  for (const [from, to] of PHRASES) said = said.replace(from, to)
  const words = said.split(/[^a-z0-9]+/).filter((w) => w && !FILLER.has(w))
  if (!words.length) return null

  if (words.some((w) => QUESTS.has(w))) {
    const rest = words.filter((w) => !QUESTS.has(w))
    if (!rest.length || !rest.every((w) => EASY.has(w) || HARD.has(w) || SHORT.has(w) || LONG.has(w))) return null
    return {
      kind: 'quests',
      difficulty: rest.some((w) => EASY.has(w)) ? 'easy' : rest.some((w) => HARD.has(w)) ? 'hard' : null,
      length: rest.some((w) => SHORT.has(w)) ? 'short' : rest.some((w) => LONG.has(w)) ? 'long' : null,
    }
  }
  if (words.some((w) => ITEMS.has(w))) {
    const rest = words.filter((w) => !ITEMS.has(w))
    if (!rest.length || !rest.every((w) => EASY.has(w) || HARD.has(w))) return null
    return { kind: 'items', order: rest.some((w) => EASY.has(w)) ? 'easy' : 'hard' }
  }

  const flags = { afk: false, profit: false, cheap: false, fast: false }
  const skills = new Set()
  let training = false
  for (const word of words) {
    const mode = modeOf(word)
    if (mode) flags[mode] = true
    else if (TRAINING.has(word)) training = true
    else {
      const named = skillsFor(word)
      if (!named) return null
      named.forEach((s) => skills.add(s))
    }
  }
  if (!Object.values(flags).some(Boolean)) return null
  // "fast", "free" and "cheap" alone say too little: they need a skill or a word about training beside them.
  if (!flags.afk && !flags.profit && !training && !skills.size) return null
  return { kind: 'training', ...flags, skills: [...skills] }
}
