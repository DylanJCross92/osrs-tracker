import { SKILL_NAMES } from '@/utils/osrsSkills'
import { cleanCustomMethod, cleanCustomName } from '@/utils/planner'

// The player's own methods, kept as a list they can use again in any plan: { id, skill, name, xpPerHour, gpPerHour, intensity, minLevel, note, addedAt } (the last
// three only when given). A plan keeps its own copy of the figures it uses (see planner.js, cleanCustomMethod), so changing or removing an entry here never changes a
// plan. Pure; the list itself is stored by composables/useCustomMethods.js and kept in step with the account by utils/accountData.js.
export const MAX_CUSTOM_METHODS = 40
const ID_RE = /^[A-Za-z0-9_-]{1,24}$/
const same = (a, b) => a.toLowerCase() === b.toLowerCase()
const sameFigures = (a, b) => a.xpPerHour === b.xpPerHour && a.gpPerHour === b.gpPerHour && (a.intensity || '') === (b.intensity || '') && (a.minLevel || 0) === (b.minLevel || 0) && (a.note || '') === (b.note || '')

/** The list with only what makes sense: a known skill, a name, usable figures, one entry for each name in a skill. */
export function cleanSavedMethods(list) {
  if (!Array.isArray(list)) return []
  const seenId = new Set()
  const out = []
  for (const m of list) {
    const c = m && typeof m === 'object' ? cleanCustomMethod(m) : null
    const name = cleanCustomName(m?.name)
    if (!c || !name || typeof m.id !== 'string' || !ID_RE.test(m.id) || !SKILL_NAMES.includes(m.skill) || seenId.has(m.id)) continue
    if (out.some((x) => x.skill === m.skill && same(x.name, name))) continue
    seenId.add(m.id)
    out.push({ id: m.id, skill: m.skill, ...c, name, addedAt: typeof m.addedAt === 'string' ? m.addedAt : null })
  }
  return out.slice(0, MAX_CUSTOM_METHODS)
}

/** The methods saved for one skill, newest first. */
export const savedFor = (list, skill) => cleanSavedMethods(list).filter((m) => m.skill === skill).sort((a, b) => String(b.addedAt || '').localeCompare(String(a.addedAt || '')))

/** Whether this exact method (name and every figure) is already in the list for the skill. */
export function isSaved(list, skill, custom) {
  const c = cleanCustomMethod(custom)
  return !!c && !!c.name && cleanSavedMethods(list).some((m) => m.skill === skill && same(m.name, c.name) && sameFigures(m, c))
}

/**
 * Adds a method to the list, or, when the skill already has one by that name, updates it. Needs a name and xp an hour, or the list comes back as it was.
 * At the limit the oldest goes. `id` and `now` are given so this stays pure.
 */
export function saveMethod(list, skill, custom, { id, now }) {
  const c = cleanCustomMethod(custom)
  const current = cleanSavedMethods(list)
  if (!c || !c.name || !SKILL_NAMES.includes(skill)) return current
  const at = current.findIndex((m) => m.skill === skill && same(m.name, c.name))
  const entry = { id: at >= 0 ? current[at].id : id, skill, ...c, addedAt: at >= 0 ? current[at].addedAt : now }
  const next = at >= 0 ? current.map((m, i) => (i === at ? entry : m)) : [...current, entry]
  return next.slice(-MAX_CUSTOM_METHODS)
}

export const removeMethod = (list, id) => cleanSavedMethods(list).filter((m) => m.id !== id)

/** Two copies of the list (this browser's and the account's) joined: each method once, the one added last winning where both have the same name. */
export function mergeSavedMethods(a, b) {
  const all = [...cleanSavedMethods(a), ...cleanSavedMethods(b)].sort((x, y) => String(x.addedAt || '').localeCompare(String(y.addedAt || '')))
  const byName = new Map()
  for (const m of all) byName.set(`${m.skill}|${m.name.toLowerCase()}`, m)
  return cleanSavedMethods([...byName.values()])
}

/** A saved method shaped like a catalog training method, so it can be listed with them (the method picker's rows: level, xp, gp, effort). */
export const asMethod = (m) => ({ id: `custom-${m.id}`, savedId: m.id, skill: m.skill, name: m.name, minLevel: m.minLevel || 1, maxLevel: null, xpPerHour: m.xpPerHour, gpPerHour: m.gpPerHour, intensity: m.intensity || '', description: m.note || '', custom: true })
