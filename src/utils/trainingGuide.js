// What the training method pages work out about a method, from the planner's own catalog and rules: who can use it, what beats it later, what is
// good and not so good about it, the picks for a skill and the table filters. Nothing here keeps its own rates.
import { MATERIALS } from '@/data/methodMaterials'
import { locationsFor } from '@/data/methodLocations'
import { ECONOMY } from '@/data/methodEconomy'
import { F2P_METHOD_IDS } from '@/data/plannerMilestones'
import { itemsStatus } from '@/utils/methodItems'
import { rateAt } from '@/utils/methodRates'
import { gpPerHourAt } from '@/utils/methodPricing'
import { methodAvailability } from '@/utils/requirements'
import { formatGp } from '@/utils/planner'

export const EFFORTS = ['AFK', 'Low', 'Medium', 'High']

export const gpLabel = (gp) => (gp == null ? 'No GP data' : gp === 0 ? 'Break-even' : `${formatGp(gp)}/h`)
export const lastLevel = (m) => (m.maxLevel == null ? 99 : Math.min(m.maxLevel, 99))
export const coversLevel = (m, level) => m.minLevel <= level && (m.maxLevel == null || level <= m.maxLevel)
export const isFreeMethod = (m) => F2P_METHOD_IDS.has(m.id)
/** Nothing has to be bought or gathered first (chopping, mining, rooftops). Combat is left out: its food and potions are not listed. */
export const needsNoSupplies = (m) => itemsStatus(m) === 'none'

/** The items a method uses up, by name (empty when it uses none, or they are not listed). */
export function supplyNames(method, limit = 10) {
  const names = []
  for (const it of MATERIALS[method.id] || []) names.push(it.name, ...(it.extra || []).map((e) => e.name))
  for (const [name] of ECONOMY[method.id]?.inputs || []) names.push(name)
  return [...new Set(names)].slice(0, limit)
}

const labels = (items) => items.map((i) => i.req.label).join(', ')

/** Places with an access condition of their own (Ammonite Crabs need Bone Voyage where Rock Crabs need nothing), as "Place needs X". */
export function placeConditions(method) {
  return locationsFor(method).flatMap((p) => {
    const need = /(?:^|; )(needs [^;]+|after [^;]+)/i.exec(p.note || '')
    return need ? [`${p.name} ${/^after/i.test(need[1]) ? `is open ${need[1]}` : need[1]}`] : []
  })
}

/**
 * Whether this player can use a method: 'level' (not high enough yet), 'blocked' (they said they lack something), 'unconfirmed' (something we cannot
 * see has not been confirmed) or 'open'. An unknown requirement is never treated as met. ctx: { levels: { Skill: level } | null, confirmations }.
 */
export function eligibility(method, ctx = {}) {
  const level = ctx.levels?.[method.skill]
  if (Number.isFinite(level) && level < method.minLevel) return { state: 'level', text: `Unlocks at level ${method.minLevel}` }
  const a = methodAvailability(method, ctx)
  if (a.unmet.length) return { state: 'blocked', text: `Needs ${labels(a.unmet)}` }
  if (a.unknown.length) return { state: 'unconfirmed', text: `Needs ${labels(a.unknown)} (not confirmed)` }
  return { state: 'open', text: a.items.some((i) => i.req.kind !== 'note') ? 'Requirements met' : 'No quest or item requirements' }
}

/** The methods that overtake this one as levels go up: the best of them at each step, only when clearly faster. [{ level, method, rate }] */
export function fasterLater(method, others, limit = 3) {
  const out = []
  const seen = new Set()
  for (let level = method.minLevel; level <= Math.min(lastLevel(method) + 1, 99) && out.length < limit; level++) {
    const mine = rateAt(method, Math.min(level, lastLevel(method)))
    const best = others.filter((o) => o.id !== method.id && coversLevel(o, level)).sort((a, b) => rateAt(b, level) - rateAt(a, level))[0]
    if (!best || seen.has(best.id) || rateAt(best, level) <= mine * 1.15) continue
    seen.add(best.id)
    out.push({ level, method: best, rate: rateAt(best, level) })
  }
  return out
}

/** Plain facts for and against a method, each one read from its own figures. */
export function prosAndCons(method, others) {
  const pros = []
  const cons = []
  if (method.intensity === 'AFK') pros.push('Very little attention needed')
  else if (method.intensity === 'Low') pros.push('Light attention needed')
  else if (method.intensity === 'High') cons.push('Needs your full attention')
  if (method.gpPerHour > 0) pros.push(`Makes about ${formatGp(method.gpPerHour).replace(/^\+/, '')} an hour`)
  else if (method.gpPerHour === 0) pros.push('About breaks even')
  else if (method.gpPerHour < 0) cons.push(`Costs about ${formatGp(method.gpPerHour).replace(/^-/, '')} an hour`)
  if (method.requirements) cons.push(`Needs ${method.requirements}`)
  else if (placeConditions(method).length) pros.push('No requirement to start: some places have their own')
  else pros.push('No quest or item requirements')
  if (needsNoSupplies(method)) pros.push('Nothing to buy or gather first')
  const level = Math.round((method.minLevel + lastLevel(method)) / 2)
  const best = others.filter((o) => o.id !== method.id && coversLevel(o, level)).sort((a, b) => rateAt(b, level) - rateAt(a, level))[0]
  if (!best || rateAt(method, level) >= rateAt(best, level)) pros.push(`The fastest XP we list at level ${level}`)
  else if (rateAt(best, level) > rateAt(method, level) * 1.5) cons.push(`Much slower XP than ${best.name} at level ${level}`)
  return { pros, cons }
}

/**
 * The three picks for a skill: fastest XP, least effort and most profitable. With a level, only methods usable at it (and not ones the player said they
 * cannot do); without one, each method at the best point of its own levels.
 */
export function pickMethods(methods, { level = null, ctx = {}, iron = false } = {}) {
  const pool = level == null ? methods : methods.filter((m) => coversLevel(m, level) && eligibility(m, ctx).state !== 'blocked')
  const at = (m) => (level == null ? lastLevel(m) : level)
  const top = (list, value) => list.slice().sort((a, b) => value(b) - value(a))[0] || null
  const xp = (m) => rateAt(m, at(m))
  const easyPool = pool.filter((m) => m.intensity === 'AFK')
  const picks = [
    { kind: 'fastest', label: 'Fastest XP', method: top(pool, xp) },
    { kind: 'easy', label: 'Low effort', method: top(easyPool.length ? easyPool : pool.filter((m) => m.intensity === 'Low'), xp) },
  ]
  if (!iron) picks.push({ kind: 'profit', label: 'Profitable', method: top(pool.filter((m) => gpPerHourAt(m, at(m)) > 0), (m) => gpPerHourAt(m, at(m))) })
  return picks.filter((p) => p.method).map((p) => ({ ...p, level: at(p.method), rate: xp(p.method), gp: gpPerHourAt(p.method, at(p.method)) }))
}

/** The methods left after the table's filters. Every filter is optional. */
export function filterMethods(methods, { search = '', level = null, effort = '', gp = '', members = true, noSupplies = false, unlockedOnly = false, ctx = {} } = {}) {
  const term = search.trim().toLowerCase()
  return methods.filter((m) => {
    if (term && !m.name.toLowerCase().includes(term)) return false
    if (level != null && !coversLevel(m, level)) return false
    if (effort && m.intensity !== effort) return false
    if (gp === 'profit' && !(m.gpPerHour > 0)) return false
    if (gp === 'nocost' && !(m.gpPerHour >= 0)) return false
    if (!members && !isFreeMethod(m)) return false
    if (noSupplies && !needsNoSupplies(m)) return false
    if (unlockedOnly && eligibility(m, ctx).state !== 'open') return false
    return true
  })
}

const SORTS = {
  name: (m) => m.name.toLowerCase(),
  level: (m) => m.minLevel,
  xp: (m) => m.xpPerHour,
  gp: (m) => (m.gpPerHour == null ? -Infinity : m.gpPerHour),
  effort: (m) => EFFORTS.indexOf(m.intensity),
}
export function sortMethods(methods, key = 'level', dir = 1) {
  const value = SORTS[key] || SORTS.level
  return methods.slice().sort((a, b) => {
    const x = value(a)
    const y = value(b)
    return (x < y ? -1 : x > y ? 1 : a.minLevel - b.minLevel) * dir
  })
}
