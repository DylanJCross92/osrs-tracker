import { SKILL_NAMES } from '../services/osrsHiscores.service.js'
import { combatLevelFromSkills } from './combat.js'
import { isRaceableActivity } from './competitions.js'

// What a clan asks of someone who wants to join: a total level, a combat level or a level in a skill (a lowest, a highest or both, so level 3 skillers and
// 1 Defence pures can be asked for), kills / completions in a boss or clue tier, or a kind of account (ironman and so on). All of it comes from the
// hiscores, so it can be checked for anyone straight away. Pure helpers (no database) so they can be tested.
export const MAX_REQUIREMENTS = 8
export const REQUIREMENT_KINDS = ['total_level', 'combat_level', 'skill_level', 'activity', 'account_type']
const SKILLS = SKILL_NAMES.filter((s) => s !== 'Overall')
// What each kind's number can be, as [lowest, highest]. The editor (src/utils/requirementRanges.js) keeps its own copy; a test keeps them alike.
export const RANGES = { total_level: [30, 2277], combat_level: [3, 126], skill_level: [1, 99], activity: [1, 100_000] }
// The kinds that can have a highest as well as a lowest.
export const HAS_MAX = ['total_level', 'combat_level', 'skill_level']
// The account types that can be asked for, with the words for each and which of a player's account types count.
export const ACCOUNT_TYPES = {
  regular: { label: 'A main (not an ironman)', accepts: ['regular'] },
  ironman: { label: 'Ironman', accepts: ['ironman'] },
  hardcore: { label: 'Hardcore ironman', accepts: ['hardcore'] },
  ultimate: { label: 'Ultimate ironman', accepts: ['ultimate'] },
  any_ironman: { label: 'Any kind of ironman', accepts: ['ironman', 'hardcore', 'ultimate'] },
}
const ACCOUNT_WORDS = { regular: 'a main', ironman: 'an ironman', hardcore: 'a hardcore ironman', ultimate: 'an ultimate ironman' }
const fmt = (n) => Number(n).toLocaleString('en-US')

/** The words for one requirement, like "1,500 total level", "Exactly 3 combat level" or "At most 1 Defence". */
export function describeRequirement(r) {
  if (r.kind === 'account_type') return ACCOUNT_TYPES[r.name]?.label || 'An account type'
  const lo = r.target ?? null
  const hi = r.max ?? null
  const what = r.kind === 'total_level' ? 'total level' : r.kind === 'combat_level' ? 'combat level' : r.kind === 'skill_level' ? r.name : ''
  if (r.kind === 'activity') return r.name.startsWith('Clue Scrolls') ? `${fmt(r.target)} ${r.name} completed` : `${fmt(r.target)} ${r.name} kills`
  if (lo != null && hi != null) return lo === hi ? `Exactly ${fmt(lo)} ${what}` : `${fmt(lo)} to ${fmt(hi)} ${what}`
  if (hi != null) return `At most ${fmt(hi)} ${what}`
  return `${fmt(lo)} ${what}`
}

// A whole number inside a kind's range, or null when it is not one.
function inRange(raw, kind) {
  const n = Math.floor(Number(raw))
  const [min, max] = RANGES[kind]
  return Number.isFinite(n) && n >= min && n <= max ? n : null
}

/** { ok: true, value: { items, enforce } } or { ok: false, error } from a request body. An empty list is fine: it means the clan asks for nothing. */
export function cleanRequirements(input) {
  const list = Array.isArray(input?.items) ? input.items : []
  if (list.length > MAX_REQUIREMENTS) return { ok: false, error: `A clan can ask for up to ${MAX_REQUIREMENTS} things.` }
  const items = []
  const seen = new Set()
  for (const raw of list) {
    const kind = raw?.kind
    if (!REQUIREMENT_KINDS.includes(kind)) return { ok: false, error: 'Choose what to ask for.' }
    let name = ''
    const item = { kind }
    if (kind === 'account_type') {
      name = String(raw.name || '')
      if (!ACCOUNT_TYPES[name]) return { ok: false, error: 'Choose a type of account.' }
    } else {
      const [min, max] = RANGES[kind]
      const hasLo = raw.target !== undefined && raw.target !== null && raw.target !== ''
      const hasHi = HAS_MAX.includes(kind) && raw.max !== undefined && raw.max !== null && raw.max !== ''
      const lo = hasLo ? inRange(raw.target, kind) : null
      const hi = hasHi ? inRange(raw.max, kind) : null
      const words = kind === 'activity' ? 'Kills' : 'Levels'
      if ((hasLo && lo == null) || (hasHi && hi == null)) return { ok: false, error: `${words} must be between ${fmt(min)} and ${fmt(max)}.` }
      if (!hasLo && !hasHi) return { ok: false, error: `Enter ${hasHi || HAS_MAX.includes(kind) ? 'a lowest or a highest' : 'a number'} for each requirement.` }
      if (lo != null && hi != null && lo > hi) return { ok: false, error: 'The lowest cannot be above the highest.' }
      if (lo != null) item.target = lo
      if (hi != null) item.max = hi
      if (kind === 'skill_level') {
        name = String(raw.name || '')
        if (!SKILLS.includes(name)) return { ok: false, error: 'Choose a skill.' }
      } else if (kind === 'activity') {
        name = String(raw.name || '')
        if (!isRaceableActivity(name)) return { ok: false, error: 'Choose a boss or clue tier.' }
      }
    }
    const key = kind === 'account_type' ? kind : `${kind}|${name}`
    if (seen.has(key)) return { ok: false, error: 'The same thing is listed twice.' }
    seen.add(key)
    if (name) item.name = name
    items.push(item)
  }
  return { ok: true, value: { items, enforce: Boolean(input?.enforce) && items.length > 0 } }
}

/** What is stored on a clan, as the pages get it: the same list with the words for each. */
export function shapeRequirements(stored) {
  const items = Array.isArray(stored?.items) ? stored.items : []
  return { items: items.map((r) => ({ ...r, text: describeRequirement(r) })), enforce: Boolean(stored?.enforce) && items.length > 0 }
}

/**
 * Each requirement against a player's numbers: { ...requirement, text, have, met }. `stats` is { overallLevel, accountType, skills: { Mining: { level } },
 * activities: { Zulrah: [score, rank] } | null }. `have` and `met` are null when the number is not known (not tracked yet), so nobody is turned away for a gap.
 * For an account type `have` is the words for the player's own account.
 */
export function evaluateRequirements(items, stats) {
  return (items || []).map((r) => {
    let have = null
    if (stats) {
      if (r.kind === 'total_level') have = stats.overallLevel ?? null
      else if (r.kind === 'combat_level') have = combatLevelFromSkills(stats.skills)
      else if (r.kind === 'skill_level') have = Number.isFinite(Number(stats.skills?.[r.name]?.level)) ? Number(stats.skills[r.name].level) : null
      else if (r.kind === 'account_type') have = stats.accountType || null
      else if (stats.activities) have = Number(stats.activities[r.name]?.[0]) || 0
    }
    const text = describeRequirement(r)
    if (have == null) return { ...r, text, have: null, met: null }
    if (r.kind === 'account_type') return { ...r, text, have: ACCOUNT_WORDS[have] || have, met: ACCOUNT_TYPES[r.name].accepts.includes(have) }
    return { ...r, text, have, met: (r.target == null || have >= r.target) && (r.max == null || have <= r.max) }
  })
}

/** The checks that are not met, for a message. */
export const unmetOf = (checks) => checks.filter((c) => c.met === false)
