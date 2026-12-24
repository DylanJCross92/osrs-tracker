import { getMethod, methodsForSkill } from '@/data/trainingMethods'
import { addPickParams, picksFromQuery } from '@/utils/planPicks'
import { requirementsFor } from '@/data/methodRequirements'
import { questId } from '@/utils/questSlug'
import { cleanBuild, cleanIronKind, cleanWorld } from '@/data/builds'
import { MAX_VIRTUAL_LEVEL, levelAtXp, xpAtLevel } from '@/utils/xpLevels'
import { hasTiers, hoursForXp, ratePieces, rateAt } from '@/utils/methodRates'
import { gpPerHourAt } from '@/utils/methodPricing'
import { QUESTS, getQuest, questChain, questOrder, questXpFor } from '@/data/quests'
import { boostMethod } from '@/data/xpBoosts'
import { activeBoosts } from '@/utils/xpBoostContext'
import { gpOverXp, minutesPerDay, planIdleDays, withRuns } from '@/utils/farmingRuns'

export const MAX_XP = 200_000_000
export { MAX_VIRTUAL_LEVEL, levelAtXp, xpAtLevel }

// --- XP boosts ---------------------------------------------------------------------------------------------------------------------------
// Gear and perks the player has (data/xpBoosts.js) raise the XP an hour of the methods they apply to. Every method the planner reads goes
// through catalog() / catalogMethod(), which give the boosted copy, so routes, hours and rates all agree. A goal can name its own list of boost
// ids (`goal.boosts`, [] for none), used for what-ifs such as "what do my boosts save"; otherwise the player's own are used.
let scopedBoosts = null
const boostIds = () => scopedBoosts ?? activeBoosts.value
// Farming runs follow how many runs a day of each kind the goal says it does (`goal.farmRuns`; the usual amount when it says nothing).
let scopedRuns = null
const catalog = (skill) => {
  const ids = boostIds()
  const list = methodsForSkill(skill).map((m) => withRuns(m, scopedRuns))
  return ids.length ? list.map((m) => boostMethod(m, ids)) : list
}
const catalogMethod = (id) => {
  const method = withRuns(getMethod(id), scopedRuns)
  const ids = boostIds()
  return method && ids.length ? boostMethod(method, ids) : method
}

// How fast a method is for the player's own time. Farming runs wait on crops, so their rate in the plan is spread over the calendar; what they
// cost in playing time is only the few minutes of each run, which makes them far the fastest Farming (the wiki says the same).
function speedAt(meth, level) {
  const rate = rateAt(meth, level)
  if (!meth.runBased) return rate
  const minutes = minutesPerDay(meth.runs, level)
  return minutes > 0 ? (rate * 24 * 60) / minutes : rate
}

// Best catalog method usable at a given level (null if none). 'fast' picks the
// highest xp/hr; 'cheap' picks the lowest cost per xp (net gp / xp, so profit
// methods win), ignoring methods with no trustworthy gp figure.
function bestMethodAt(skill, level, mode = 'fast', valuePerHour = DEFAULT_GP_VALUE, allowed = null, blocked = null) {
  const candidates = catalog(skill).filter((meth) => meth.minLevel <= level && (meth.maxLevel == null || level <= meth.maxLevel) && (!allowed || allowed.has(meth.id)))
  // Methods with a confirmed unmet requirement are not recommended. If nothing else covers this level they are used anyway
  // (and flagged in the route) rather than leaving a gap in the plan.
  const open = blocked ? candidates.filter((meth) => !blocked.has(meth.id)) : candidates
  const usable = open.length ? open : candidates
  if (!usable.length) return null
  // A method's rate and gp an hour are the ones it has at this level (they step up with level for tiered methods).
  const rate = (meth) => rateAt(meth, level)
  const gp = (meth) => gpPerHourAt(meth, level)
  const byFast = (a, b) => rate(b) - rate(a)
  if (mode === 'afk') {
    // The least effort that is on offer at this level: AFK and low-effort methods first (the fastest of them), and only when there are none
    // at this level, medium effort, then high. Time is the tie-break, so the route is as quick as the effort allows.
    const effort = (meth) => (meth.intensity === 'AFK' || meth.intensity === 'Low' ? 0 : meth.intensity === 'Medium' ? 1 : 2)
    const least = Math.min(...usable.map(effort))
    return usable.filter((meth) => effort(meth) === least).sort(byFast)[0]
  }
  if (mode === 'balanced') {
    // Lowest effective cost per xp, where each hour of your time is worth `valuePerHour` gp:
    // (valuePerHour - gp/hr) / xp/hr. Unpriced methods are skipped when anything is priced.
    const priced = usable.filter((meth) => gp(meth) != null)
    if (priced.length) {
      const score = (meth) => (valuePerHour - gp(meth)) / rate(meth)
      return priced.sort((a, b) => score(a) - score(b) || byFast(a, b))[0]
    }
  }
  if (mode === 'profit') {
    // Most gp per hour among methods that actually make money; where nothing does, fall back to the cheapest.
    const profitable = usable.filter((meth) => gp(meth) != null && gp(meth) > 0)
    if (profitable.length) return profitable.sort((a, b) => gp(b) - gp(a) || byFast(a, b))[0]
    mode = 'cheap'
  }
  if (mode === 'cheap') {
    const priced = usable.filter((meth) => gp(meth) != null)
    if (priced.length) return priced.sort((a, b) => gp(b) / rate(b) - gp(a) / rate(a) || byFast(a, b))[0]
  }
  // Fastest for the time played. A method that splits its xp with another skill is only used when nothing else covers the level.
  const alone = usable.filter((meth) => !meth.shared)
  return (alone.length ? alone : usable).sort((a, b) => speedAt(b, level) - speedAt(a, level))[0]
}

/**
 * Fills [fromXp, toXp) with the fastest usable method at each point. The
 * range is cut at every level where any method of the skill unlocks or
 * stops being valid, so each piece uses whatever is best at that level,
 * e.g. copper -> iron -> Motherlode -> Blast Mine on the way to granite.
 * Pieces with no catalog method come back with method: null.
 */
function fillRoute(skill, fromXp, toXp, mode = 'fast', valuePerHour = DEFAULT_GP_VALUE, allowed = null, blocked = null) {
  if (toXp <= fromXp) return []
  const cuts = new Set([fromXp, toXp])
  for (const meth of catalog(skill)) {
    const start = xpAtLevel(meth.minLevel)
    if (start > fromXp && start < toXp) cuts.add(start)
    if (meth.maxLevel != null) {
      const end = xpAtLevel(meth.maxLevel + 1)
      if (end > fromXp && end < toXp) cuts.add(end)
    }
    // Where a method's rate steps up, the best method is worked out again.
    if (hasTiers(meth)) {
      for (const [from] of [...meth.rates, ...(meth.gpRates || [])]) {
        const at = xpAtLevel(from)
        if (at > fromXp && at < toXp) cuts.add(at)
      }
    }
  }
  const points = [...cuts].sort((x, y) => x - y)
  const pieces = []
  for (let i = 0; i < points.length - 1; i++) {
    const level = levelAtXp(points[i], true)
    let method = bestMethodAt(skill, level, mode, valuePerHour, allowed, blocked)
    const last = pieces[pieces.length - 1]
    // Rates that step with level can put two methods within a hair of each other, so the route would swap back and forth every few levels.
    // Keep the method already in use while it is still open and within 3% of the best one.
    if (mode === 'fast' && last?.method && method && last.method !== method && (hasTiers(last.method) || hasTiers(method))) {
      const prev = last.method
      const open = prev.minLevel <= level && (prev.maxLevel == null || level <= prev.maxLevel) && (!allowed || allowed.has(prev.id)) && !blocked?.has(prev.id)
      if (open && !prev.shared && speedAt(prev, level) >= speedAt(method, level) * 0.97) method = prev
    }
    if (last && last.method === method) last.toXp = points[i + 1]
    else pieces.push({ method, fromXp: points[i], toXp: points[i + 1] })
  }
  return pieces
}

function finishSegment(seg, kind) {
  const xp = seg.toXp - seg.fromXp
  // Hours and gp are worked out piece by piece where a method's rate steps with level; the rate shown is then the average over the segment.
  const hours = seg.method ? hoursForXp(seg.method, seg.fromXp, seg.toXp) : null
  const rate = hours ? xp / hours : 0
  // A farming-runs piece is paced by the calendar: its hours are hours of waiting, so they make days, and the time actually spent is only the runs.
  let days = null
  let gpRange = null
  let played = hours
  if (hours != null && seg.method.runBased) {
    days = hours / 24
    // The crops cost and sell for different amounts, so the gp is a range (worst case to best case); the plan totals use the middle of it.
    const g = gpOverXp(seg.method, seg.fromXp, seg.toXp)
    if (g) gpRange = [Math.round(g.worst), Math.round(g.best)]
    played = ratePieces(seg.method, seg.fromXp, seg.toXp).reduce((sum, p) => sum + ((p.toXp - p.fromXp) / p.rate / 24) * minutesPerDay(seg.method.runs, levelAtXp(p.fromXp, true)) / 60, 0)
  }
  let netGp = null
  if (hours != null && seg.method.gpPerHour != null) {
    const pieces = ratePieces(seg.method, seg.fromXp, seg.toXp)
    netGp = Math.round(pieces.reduce((sum, p) => sum + ((p.toXp - p.fromXp) / p.rate) * (gpPerHourAt(seg.method, levelAtXp(p.fromXp, true)) ?? 0), 0))
  }
  return {
    ...seg,
    kind,
    xp,
    startLevel: levelAtXp(seg.fromXp, true),
    endLevel: levelAtXp(seg.toXp, true),
    xpPerHour: rate,
    hours: played,
    ...(days != null ? { calendar: true, days, xpPerDay: xp / days } : {}),
    ...(gpRange ? { netGpRange: gpRange } : {}),
    netGp: gpRange ? Math.round((gpRange[0] + gpRange[1]) / 2) : netGp,
  }
}

// --- Staying with one way of training -------------------------------------------------------------------------------------------------
// Courses and routes that are really one way of training (every rooftop, the Sepulchre floors), so a player who trained one can be offered
// the others for the levels that follow. Methods outside a family are only ever "the same method".
const FAMILIES = [
  { id: 'rooftop', label: 'Rooftop courses', test: (m) => m.skill === 'Agility' && (/rooftop/i.test(m.name) || /^Gnome Stronghold/i.test(m.name)) },
  { id: 'sepulchre', label: 'Hallowed Sepulchre', test: (m) => m.skill === 'Agility' && /sepulchre/i.test(m.name) },
  { id: 'pyramid', label: 'Agility Pyramid', test: (m) => m.skill === 'Agility' && /pyramid/i.test(m.name) },
]
/** The family a method belongs to ({ id, label }), or null. */
export function methodFamily(method) {
  if (!method) return null
  const f = FAMILIES.find((x) => x.test(method))
  return f ? { id: f.id, label: f.label } : null
}
/** The families that have a method in a skill. */
export function familiesFor(skill) {
  return FAMILIES.filter((f) => methodsForSkill(skill).some((m) => f.test(m))).map(({ id, label }) => ({ id, label }))
}

/**
 * The manual choices that train [fromXp, toXp) one way: with a family's methods (`family`, the best of them at each level), with one
 * method (`methodId`, where it covers the levels), or with the fastest method at each level (neither). Levels the way does not cover are
 * left out, so the planner fills them as it would. Returns [{ fromLevel, toLevel, methodId }].
 */
export function routeOverrides(goal, fromXp, toXp, { family = null, methodId = null } = {}) {
  if (!(toXp > fromXp)) return []
  const ids = family ? FAMILIES.find((f) => f.id === family)?.test : null
  let allowed = Array.isArray(goal.allowedMethodIds) && goal.allowedMethodIds.length ? new Set(goal.allowedMethodIds) : null
  if (family || methodId) {
    const pool = methodsForSkill(goal.skill).filter((m) => (methodId ? m.id === methodId : ids(m)) && (!allowed || allowed.has(m.id)))
    allowed = new Set(pool.map((m) => m.id))
  }
  const blocked = Array.isArray(goal.blockedMethodIds) && goal.blockedMethodIds.length ? new Set(goal.blockedMethodIds) : null
  return fillRoute(goal.skill, fromXp, toXp, 'fast', goal.gpValuePerHour ?? DEFAULT_GP_VALUE, allowed, blocked)
    .filter((piece) => piece.method)
    .map((piece) => {
      // Choices are by level: a piece that ends part of the way through a level reaches up to the next one.
      const end = levelAtXp(piece.toXp, true)
      return { fromLevel: levelAtXp(piece.fromXp, true), toLevel: xpAtLevel(end) < piece.toXp ? end + 1 : end, methodId: piece.method.id }
    })
}
/** Lays such choices over a goal's own, replacing whatever was chosen for those levels. */
export function withRouteOverrides(list, picks) {
  return picks.reduce((acc, o) => setOverrideRange(acc, o.fromLevel, o.toLevel, o.methodId), list || [])
}

// --- A method of the player's own ----------------------------------------------------------------------------------------------------
// Something the catalog does not list, with the rates the player gets from it: a name, xp an hour and (optionally) gp an hour. It is the method
// 'custom' for a whole skill (goal.customXpPerHour, customGpPerHour, customName) or, for a set of levels, an override with methodId 'custom' that
// carries its own name, xpPerHour and gpPerHour.
export const CUSTOM_ID = 'custom'
export const CUSTOM_NAME = 'Custom rate'
const CUSTOM_NAME_MAX = 30
const CUSTOM_MAX_XP = 10_000_000
const CUSTOM_MAX_GP = 1_000_000_000

const CUSTOM_NOTE_MAX = 60
/** Words kept to letters, numbers, spaces and a few marks, so they travel in a plan link without trouble. */
const cleanCustomText = (text, max) => String(text ?? '').replace(/[^A-Za-z0-9 '&()+-]/g, '').replace(/\s+/g, ' ').trim().slice(0, max)
export const cleanCustomName = (name) => cleanCustomText(name, CUSTOM_NAME_MAX)
export const cleanCustomNote = (note) => cleanCustomText(note, CUSTOM_NOTE_MAX)
/** How much attention a method wants, in the catalog's own words ('AFK', 'Low', 'Medium', 'High'); '' for not said. */
export const CUSTOM_INTENSITIES = ['AFK', 'Low', 'Medium', 'High']
export const cleanCustomIntensity = (v) => CUSTOM_INTENSITIES.find((i) => i.toLowerCase() === String(v ?? '').trim().toLowerCase()) || ''
/** The level a method needs (2 to 99), or null for not said (or 1, which is no requirement). */
export const cleanCustomLevel = (v) => {
  const n = Math.floor(Number(v))
  return v !== null && v !== undefined && v !== '' && n >= 2 && n <= 99 ? n : null
}

/**
 * { name, xpPerHour, gpPerHour } with each part made sensible, or null when there is no usable xp an hour. gpPerHour may be negative (a cost) or null (not known).
 * `intensity` (AFK, Low, Medium or High), `minLevel` (the level it needs) and `note` (a few words about it) are there only when they were given.
 */
export function cleanCustomMethod(c) {
  const xp = Math.floor(Number(c?.xpPerHour))
  if (!(xp >= 1) || xp > CUSTOM_MAX_XP) return null
  const raw = c?.gpPerHour
  const gp = raw === null || raw === undefined || raw === '' ? NaN : Math.round(Number(raw))
  const intensity = cleanCustomIntensity(c?.intensity)
  const minLevel = cleanCustomLevel(c?.minLevel)
  const note = cleanCustomNote(c?.note)
  return { name: cleanCustomName(c?.name), xpPerHour: xp, gpPerHour: Number.isFinite(gp) && Math.abs(gp) <= CUSTOM_MAX_GP ? gp : null, ...(intensity ? { intensity } : {}), ...(minLevel ? { minLevel } : {}), ...(note ? { note } : {}) }
}

/** The method object the planner works with for a custom method (the same shape the catalog's methods have, so effort and notes show where the catalog's do). */
export const customMethod = (c) => {
  const intensity = cleanCustomIntensity(c?.intensity)
  const minLevel = cleanCustomLevel(c?.minLevel)
  const note = cleanCustomNote(c?.note)
  return { name: cleanCustomName(c?.name) || CUSTOM_NAME, xpPerHour: Math.floor(Number(c?.xpPerHour)), gpPerHour: Number.isFinite(c?.gpPerHour) ? c.gpPerHour : null, custom: true, ...(intensity ? { intensity } : {}), ...(minLevel ? { minLevel } : {}), ...(note ? { description: note } : {}) }
}

/** The custom fields of a whole-skill goal (customXpPerHour, customName, customGpPerHour, customIntensity, customMinLevel, customNote) as a custom method, or null. */
export const goalCustom = (g) => cleanCustomMethod({ name: g?.customName, xpPerHour: g?.customXpPerHour, gpPerHour: g?.customGpPerHour, intensity: g?.customIntensity, minLevel: g?.customMinLevel, note: g?.customNote })
/** The goal fields for a custom method, only the ones with something in them: what a saved or shared goal keeps next to customXpPerHour. */
export function goalCustomFields(g) {
  const c = g?.methodId === CUSTOM_ID ? goalCustom(g) : null
  if (!c) return {}
  return { ...(c.gpPerHour !== null ? { customGpPerHour: c.gpPerHour } : {}), ...(c.name ? { customName: c.name } : {}), ...(c.intensity ? { customIntensity: c.intensity } : {}), ...(c.minLevel ? { customMinLevel: c.minLevel } : {}), ...(c.note ? { customNote: c.note } : {}) }
}

const sameCustom = (a, b) => a.methodId !== CUSTOM_ID || (a.name === b.name && a.xpPerHour === b.xpPerHour && a.gpPerHour === b.gpPerHour && (a.intensity || '') === (b.intensity || '') && (a.minLevel || 0) === (b.minLevel || 0) && (a.note || '') === (b.note || ''))

const spaced = (text) => String(text || '').replace(/ /g, '_')
const unspaced = (text) => String(text || '').replace(/_/g, ' ')
/** One level range as it goes in a plan link: from:to:method, or from:to:custom:xp:gp:name:effort:level:note (_ for spaces; an older link stops after the name). Nothing in it needs escaping. */
export const overrideToken = (o) => `${o.fromLevel}:${o.toLevel}:${o.methodId === CUSTOM_ID ? `${CUSTOM_ID}:${o.xpPerHour}:${o.gpPerHour ?? ''}:${spaced(o.name)}:${o.intensity || ''}:${o.minLevel || ''}:${spaced(o.note)}`.replace(/:+$/, '') : o.methodId}`
/** The other way: a range as it was written in a link, as an override (not yet cleaned). */
export function parseOverrideToken(token) {
  const [from, to, id, xp, gp, name, intensity, minLevel, note] = String(token).split(':')
  const base = { fromLevel: from, toLevel: to, methodId: id }
  return id === CUSTOM_ID ? { ...base, xpPerHour: xp, gpPerHour: gp === undefined || gp === '' ? null : gp, name: unspaced(name), intensity, minLevel, note: unspaced(note) } : base
}

/**
 * Manual choices for sets of levels: [{ fromLevel, toLevel, methodId }], each meaning "train from fromLevel up to toLevel with
 * this method". They sit on top of whatever route the goal's strategy gives and never overlap each other. A choice of methodId 'custom'
 * also has the player's own name, xpPerHour and gpPerHour (see cleanCustomMethod); one without a usable xp an hour is dropped.
 */
export function cleanOverrides(list) {
  if (!Array.isArray(list)) return []
  return list
    .map((o) => ({ fromLevel: Math.floor(Number(o?.fromLevel)), toLevel: Math.floor(Number(o?.toLevel)), methodId: o?.methodId, own: o?.methodId === CUSTOM_ID ? cleanCustomMethod(o) : null }))
    .filter((o) => Number.isFinite(o.fromLevel) && Number.isFinite(o.toLevel) && o.fromLevel >= 1 && o.toLevel > o.fromLevel && o.toLevel <= MAX_VIRTUAL_LEVEL && typeof o.methodId === 'string' && o.methodId && (o.methodId !== CUSTOM_ID || o.own))
    .sort((a, b) => a.fromLevel - b.fromLevel)
    .map(({ own, ...o }) => (own ? { ...o, ...own } : o))
}

/**
 * Sets (or, with a null methodId, clears) the manual method for the levels from..to. Whatever was chosen before for any of those
 * levels is replaced, and a choice that only partly overlaps is trimmed to the levels left over. Neighbours with the same method join up.
 * For methodId 'custom', `custom` is the player's own { name, xpPerHour, gpPerHour }.
 */
export function setOverrideRange(list, fromLevel, toLevel, methodId, custom = null) {
  const kept = []
  for (const o of cleanOverrides(list)) {
    if (o.toLevel <= fromLevel || o.fromLevel >= toLevel) kept.push(o)
    else {
      if (o.fromLevel < fromLevel) kept.push({ ...o, toLevel: fromLevel })
      if (o.toLevel > toLevel) kept.push({ ...o, fromLevel: toLevel })
    }
  }
  if (methodId === CUSTOM_ID) {
    const own = cleanCustomMethod(custom)
    if (own) kept.push({ fromLevel, toLevel, methodId, ...own })
  } else if (methodId) kept.push({ fromLevel, toLevel, methodId })
  kept.sort((a, b) => a.fromLevel - b.fromLevel)
  const merged = []
  for (const o of kept) {
    const last = merged[merged.length - 1]
    if (last && last.methodId === o.methodId && last.toLevel === o.fromLevel && sameCustom(last, o)) last.toLevel = o.toLevel
    else merged.push({ ...o })
  }
  return merged
}

// Lays the manual choices over a route: wherever one covers part of a piece, that part uses the chosen method.
function applyOverrides(segments, overrides, startXp, targetXp) {
  const ranges = cleanOverrides(overrides)
    .map((o) => {
      const method = o.methodId === CUSTOM_ID ? customMethod(o) : catalogMethod(o.methodId)
      // A method of your own that needs a level is only used from that level on.
      const first = Math.max(xpAtLevel(o.fromLevel), method?.custom && method.minLevel ? xpAtLevel(method.minLevel) : 0)
      return { method, from: Math.max(first, startXp), to: Math.min(xpAtLevel(o.toLevel), targetXp) }
    })
    .filter((r) => r.method && r.to > r.from)
  if (!ranges.length) return segments
  const out = []
  const push = (piece) => {
    const last = out[out.length - 1]
    // Neighbouring pieces with the same method are one step, even when one was picked by hand and the other by the planner.
    if (last && last.toXp === piece.fromXp && last.method === piece.method && (last.kind === piece.kind || last.kind === 'manual' || piece.kind === 'manual')) {
      last.toXp = piece.toXp
      if (piece.kind === 'manual') last.kind = 'manual'
    } else out.push(piece)
  }
  for (const seg of segments) {
    const cuts = new Set([seg.fromXp, seg.toXp])
    for (const r of ranges) {
      if (r.from > seg.fromXp && r.from < seg.toXp) cuts.add(r.from)
      if (r.to > seg.fromXp && r.to < seg.toXp) cuts.add(r.to)
    }
    const points = [...cuts].sort((a, b) => a - b)
    for (let i = 0; i < points.length - 1; i++) {
      const [from, to] = [points[i], points[i + 1]]
      const r = ranges.find((x) => from >= x.from && to <= x.to)
      push(r ? { method: r.method, fromXp: from, toXp: to, kind: 'manual' } : { ...seg, fromXp: from, toXp: to })
    }
  }
  return out
}

export const AUTO_FAST = 'auto-fast'
export const AUTO_CHEAP = 'auto-cheap'
export const AUTO_PROFIT = 'auto-profit'
export const AUTO_BALANCED = 'auto-balanced'
// Low effort: the methods you can do while doing something else (AFK, or little clicking), the fastest of those at each level.
export const AUTO_AFK = 'auto-afk'
export const GLOBAL_STRATEGY = 'global'
export const DEFAULT_GP_VALUE = 2_000_000
export const isAuto = (id) => id === AUTO_FAST || id === AUTO_CHEAP || id === AUTO_PROFIT || id === AUTO_BALANCED || id === AUTO_AFK
export const GLOBAL_STRATEGIES = [AUTO_FAST, AUTO_CHEAP, AUTO_BALANCED, AUTO_AFK]

/**
 * Plans one skill goal as a route of milestones. goal: { skill, currentXp,
 * targetXp, methodId, customXpPerHour?, quests? }. methodId is one of:
 *  - 'auto-fast' / 'auto-cheap': the fastest (or cheapest per xp) usable
 *    method at every level on the way, the "best route" strategies;
 *  - a catalog method id: the method you want to end up training with. If it
 *    unlocks above your current level the route first climbs to it with the
 *    fastest available methods ('prep'), runs it ('main') while valid, then
 *    continues with the fastest available ('post') if it caps out first;
 *  - 'custom': a single segment at your own xp/hr.
 * goal.quests are quest ids whose flat xp rewards are counted as already done. goal.doneQuestIds are quests the player has
 * finished, which are never counted.
 */
export function planGoal(goal) {
  const outer = scopedBoosts
  const outerRuns = scopedRuns
  if (Array.isArray(goal?.boosts)) scopedBoosts = [...goal.boosts].sort()
  scopedRuns = goal?.farmRuns || null
  try {
    return planGoalWith(goal)
  } finally {
    scopedBoosts = outer
    scopedRuns = outerRuns
  }
}

function planGoalWith(goal) {
  const currentXp = Math.max(Math.floor(goal.currentXp || 0), 0)
  const targetXp = Math.min(Math.floor(goal.targetXp || 0), MAX_XP)
  // Quests the player has already finished cannot give their reward again.
  const doneQuests = Array.isArray(goal.doneQuestIds) && goal.doneQuestIds.length ? new Set(goal.doneQuestIds) : null
  // The quests still to do, with what each one needs in front of it. They take a little time of their own.
  // In the order that skips the early levels soonest (see questOrder): what a quest needs first, then each one's level requirement met by the ones before it.
  // A goal already reached has nothing left to skip, so its quests are not done (and their time is not counted as still to do).
  const ordered = currentXp >= targetXp ? [] : questOrder(goal.quests, { skill: goal.skill, startXp: currentXp, done: doneQuests })
  const todo = ordered.map((o) => o.id)
  const questList = ordered.map((o) => ({ o, q: getQuest(o.id) })).filter(({ q }) => q.rewards[goal.skill]).map(({ o, q }) => ({ id: q.id, name: q.name, xp: q.rewards[goal.skill], minutes: q.minutes || 0, why: o.why }))
  const questHours = questList.reduce((sum, x) => sum + x.minutes, 0) / 60
  const questXp = Math.min(questXpFor(todo, goal.skill), Math.max(targetXp - currentXp, 0))
  const startXp = currentXp + questXp
  const remainingXp = Math.max(targetXp - startXp, 0)
  const auto = isAuto(goal.methodId) ? goal.methodId : null
  const chosen = goal.methodId === 'custom' || auto ? null : catalogMethod(goal.methodId)
  // Optional: only route through these methods (a list of method ids). Empty or missing means any method.
  const allowedSet = Array.isArray(goal.allowedMethodIds) && goal.allowedMethodIds.length ? new Set(goal.allowedMethodIds) : null
  // Optional: method ids with a confirmed unmet requirement, skipped when the planner picks methods itself.
  const blockedSet = Array.isArray(goal.blockedMethodIds) && goal.blockedMethodIds.length ? new Set(goal.blockedMethodIds) : null

  const result = { skill: goal.skill, currentXp, startXp, questXp, questList, questHours, targetXp, remainingXp, method: chosen, segments: [], hours: null, netGp: null, gpPartial: false, warning: null, complete: true }
  if (remainingXp === 0) return { ...result, hours: questHours, netGp: 0 }

  let segments = []
  if (auto) {
    const mode = auto === AUTO_CHEAP ? 'cheap' : auto === AUTO_PROFIT ? 'profit' : auto === AUTO_BALANCED ? 'balanced' : auto === AUTO_AFK ? 'afk' : 'fast'
    segments = fillRoute(goal.skill, startXp, targetXp, mode, goal.gpValuePerHour ?? DEFAULT_GP_VALUE, allowedSet, blockedSet).map((x) => ({ ...x, kind: 'auto' }))
  } else if (!chosen) {
    const rate = Math.floor(goal.customXpPerHour || 0)
    if (!rate) return { ...result, complete: false, warning: 'Pick a training method or enter an XP/hour rate.' }
    const own = customMethod({ name: goal.customName, xpPerHour: rate, gpPerHour: goal.customGpPerHour, intensity: goal.customIntensity, minLevel: goal.customMinLevel, note: goal.customNote })
    // A method of your own that needs a level starts there, like a catalog method does: the planner fills in the levels before it.
    const prepEnd = Math.min(targetXp, own.minLevel ? xpAtLevel(own.minLevel) : 0)
    if (prepEnd > startXp) segments.push(...fillRoute(goal.skill, startXp, prepEnd, 'fast', goal.gpValuePerHour ?? DEFAULT_GP_VALUE, allowedSet, blockedSet).map((x) => ({ ...x, kind: 'prep' })))
    if (targetXp > Math.max(startXp, prepEnd)) segments.push({ method: own, fromXp: Math.max(startXp, prepEnd), toXp: targetXp, kind: 'main' })
  } else {
    const mainStart = xpAtLevel(chosen.minLevel)
    const mainEnd = chosen.maxLevel == null ? Infinity : xpAtLevel(chosen.maxLevel + 1)
    const prepEnd = Math.min(targetXp, mainStart)
    segments.push(...fillRoute(chosen.skill, startXp, prepEnd, 'fast', goal.gpValuePerHour ?? DEFAULT_GP_VALUE, allowedSet, blockedSet).map((x) => ({ ...x, kind: 'prep' })))
    const mainFrom = Math.max(startXp, mainStart)
    const mainTo = Math.min(targetXp, mainEnd)
    if (mainTo > mainFrom) segments.push({ method: chosen, fromXp: mainFrom, toXp: mainTo, kind: 'main' })
    if (targetXp > mainEnd) {
      segments.push(...fillRoute(chosen.skill, Math.max(mainEnd, startXp), targetXp, 'fast', goal.gpValuePerHour ?? DEFAULT_GP_VALUE, allowedSet, blockedSet).map((x) => ({ ...x, kind: 'post' })))
    }
  }

  segments = applyOverrides(segments, goal.overrides, startXp, targetXp)
  const finished = segments.map((seg) => finishSegment(seg, seg.kind))
  const gaps = finished.filter((seg) => !seg.method)
  const timed = finished.filter((seg) => seg.hours != null)
  const gpKnown = finished.filter((seg) => seg.netGp != null)

  result.segments = finished
  result.hours = timed.reduce((sum, seg) => sum + seg.hours, 0) + questHours
  result.netGp = gpKnown.length ? gpKnown.reduce((sum, seg) => sum + seg.netGp, 0) : null
  result.gpPartial = gpKnown.length > 0 && gpKnown.length < timed.length
  if (gaps.length) {
    const xp = gaps.reduce((sum, seg) => sum + seg.xp, 0)
    result.complete = false
    result.warning = `No catalog method covers levels ${gaps[0].startLevel}–${gaps[gaps.length - 1].endLevel} (${formatNum(xp)} xp), that part isn't counted. Use a custom rate for it.`
  }
  return result
}

/** Catalog methods that actually matter between two levels (usable at some point on the way). */
export function relevantMethods(skill, fromLevel, toLevel) {
  return catalog(skill).filter((meth) => meth.minLevel <= toLevel && (meth.maxLevel == null || meth.maxLevel >= fromLevel))
}

/** Fastest-route vs cheapest-route plans for the same goal. */
export function compareStrategies(goal) {
  return {
    fast: planGoal({ ...goal, methodId: AUTO_FAST }),
    cheap: planGoal({ ...goal, methodId: AUTO_CHEAP }),
    profit: planGoal({ ...goal, methodId: AUTO_PROFIT }),
    balanced: planGoal({ ...goal, methodId: AUTO_BALANCED }),
    afk: planGoal({ ...goal, methodId: AUTO_AFK }),
  }
}

/** Methods between two levels that make gp, best first. Empty when the skill has no way to profit there. */
export function profitableMethods(skill, fromLevel, toLevel) {
  return relevantMethods(skill, fromLevel, toLevel)
    .filter((meth) => meth.gpPerHour != null && meth.gpPerHour > 0)
    .sort((a, b) => b.gpPerHour - a.gpPerHour)
}

/**
 * What choosing `other` costs or saves against `base` (usually the fastest
 * plan): extra hours, gp saved (positive = better off), and gp saved per
 * extra hour, the number that answers "is saving 5M worth 15 more hours?".
 */
export function tradeoff(base, other) {
  if (base.hours == null || other.hours == null || base.netGp == null || other.netGp == null) return null
  const extraHours = other.hours - base.hours
  const gpSaved = other.netGp - base.netGp
  return { extraHours, gpSaved, gpPerHour: extraHours > 0.05 ? gpSaved / extraHours : null }
}

export function tradeoffText(t) {
  if (!t) return ''
  const hrs = formatHours(Math.abs(t.extraHours))
  const gp = formatGp(Math.abs(t.gpSaved)).replace(/^[+-]/, '')
  if (Math.abs(t.extraHours) < 0.05 && Math.abs(t.gpSaved) < 1000) return 'About the same time and cost.'
  if (t.extraHours <= 0.05 && t.gpSaved >= 0) return `Faster${t.gpSaved >= 1000 ? ` and ${gp} better off` : ''}.`
  if (t.gpSaved <= 0) return `${hrs} slower${t.gpSaved < -1000 ? ` and ${gp} more expensive` : ' with no savings'}.`
  return `Saves ${gp} for ${hrs} extra, about ${formatGp(t.gpPerHour).replace(/^\+/, '')} per extra hour.`
}

/** One row per catalog method relevant to the goal, each planned on its own (with climb-up routes). */
export function compareMethods(rawGoal) {
  // Each row is the whole goal on one method, so any manual choices for sets of levels are left out here.
  const goal = { ...rawGoal, overrides: undefined }
  const fromLevel = levelAtXp(goal.currentXp, true)
  const toLevel = levelAtXp(goal.targetXp, true)
  const fast = planGoal({ ...goal, methodId: AUTO_FAST })
  return relevantMethods(goal.skill, fromLevel, toLevel)
    .map((method) => {
      const plan = planGoal({ ...goal, methodId: method.id })
      return { method, plan, trade: plan.complete ? tradeoff(fast, plan) : null }
    })
    .filter((row) => row.plan.hours != null)
    .sort((a, b) => a.plan.hours - b.plan.hours)
}

// Hitpoints comes with fighting: every point of damage gives the combat skill 4 xp and Hitpoints a third as much.
export const FIGHTING_SKILLS = ['Attack', 'Strength', 'Defence', 'Ranged']

/**
 * The Hitpoints XP that a plan with no Hitpoints goal of its own picks up on the way: { xp, fromXp, toXp }, or null. It counts towards
 * the XP to gain but takes no time of its own, and stops at the highest combat goal in the plan (99 in a maxing plan).
 * `currentXp` is the player's Hitpoints XP when known; otherwise it is worked out from their combat XP. A plan for one skill shows only that skill.
 */
export function combatHitpoints(plans, currentXp = null) {
  if (plans.length < 2 || plans.some((p) => p.skill === 'Hitpoints')) return null
  const fighting = plans.filter((p) => FIGHTING_SKILLS.includes(p.skill))
  if (!fighting.length) return null
  const sum = (field) => fighting.reduce((n, p) => n + p[field], 0)
  const fromXp = Number(currentXp) > 0 ? Math.round(Number(currentXp)) : Math.round(xpAtLevel(10) + sum('currentXp') / 3)
  const xp = Math.round(Math.max(0, Math.min(Math.max(...fighting.map((p) => p.targetXp)) - fromXp, sum('remainingXp') / 3)))
  return xp > 0 ? { xp, fromXp, toXp: fromXp + xp } : null
}

export function planTotals(plans, hoursPerDay, hitpointsXp = null) {
  const hitpoints = combatHitpoints(plans, hitpointsXp)
  const totalXp = plans.reduce((s, p) => s + p.remainingXp, 0) + (hitpoints?.xp || 0)
  const totalHours = plans.reduce((s, p) => s + (p.hours || 0), 0)
  const gpPlans = plans.filter((p) => p.netGp != null)
  const netGp = gpPlans.length ? gpPlans.reduce((s, p) => s + p.netGp, 0) : null
  const hpd = Number(hoursPerDay) > 0 ? Number(hoursPerDay) : null
  // Crops growing is waiting, not training, and other skills carry on meanwhile, so it only matters when it outlasts everything else.
  const days = hpd ? Math.ceil(Math.max(totalHours / hpd, ...plans.map((p) => (p.hours || 0) / hpd + planIdleDays(p, hpd)))) : null
  let completionDate = null
  if (days != null && totalHours > 0) {
    completionDate = new Date(Date.now() + days * 86_400_000)
  }
  return { totalXp, hitpoints, totalHours, netGp, days, completionDate, gpIncomplete: gpPlans.length < plans.length || plans.some((p) => p.gpPartial) }
}

export function formatNum(n) {
  return Math.round(n).toLocaleString('en-US')
}

export function formatHours(h) {
  if (h == null) return '-'
  if (h < 1) return `${Math.max(Math.round(h * 60), 1)} min`
  return `${h >= 100 ? Math.round(h).toLocaleString('en-US') : Math.round(h * 10) / 10} h`
}

/** A gp range from worst case to best case: "-21.5M to -8.2M gp". */
export function formatGpRange(range) {
  return `${formatGp(range[0]).replace(' gp', '')} to ${formatGp(range[1])}`
}

export function formatGp(gp) {
  if (gp == null) return 'No GP data'
  const abs = Math.abs(gp)
  const sign = gp < 0 ? '-' : '+'
  if (abs >= 1e9) return `${sign}${(abs / 1e9).toFixed(2)}B gp`
  if (abs >= 1e6 - 500) {
    const m = (abs / 1e6).toFixed(1)
    // 999,950K and up round to a million, so it is written as one
    return Number(m) >= 1000 ? `${sign}${(abs / 1e9).toFixed(2)}B gp` : `${sign}${m}M gp`
  }
  if (abs >= 1e3) {
    const k = Math.round(abs / 1e3)
    return k >= 1000 ? `${sign}${(abs / 1e6).toFixed(1)}M gp` : `${sign}${k}K gp`
  }
  return `${sign}${abs} gp`
}

/** "1 day", "12 days". */
export const formatDays = (n) => `${Number(n).toLocaleString('en-US')} ${Number(n) === 1 ? 'day' : 'days'}`

// A goal's fields joined with ~, without the empty ones at the end (the reader treats a missing field as empty, so old and new links both open).
const goalChunk = (fields) => {
  const parts = fields.map(String)
  while (parts.length > 4 && parts[parts.length - 1] === '') parts.pop()
  return parts.join('~')
}

/** A plan's query as it goes in a link: ~ , and : are valid in a query as they are, so they are not written as %7E %2C %3A (a much shorter link). */
export const planQuery = (params) => params.toString().replace(/%7E/gi, '~').replace(/%2C/gi, ',').replace(/%3A/gi, ':')

// --- Shareable-URL encoding: ?u=name&h=3&g=Agility~6400000~13034431~agility-ardougne,... ---
// Optional extras (older links simply lack them): s = global strategy, v = gp value per hour, b = gp budget.
export function encodePlan({ username, hoursPerDay, goals, strategy, gpValue, budget, statsAt, members = true, iron = false, build = 'main', ironKind = 'standard', world = 'normal', summary = null, picks = null }) {
  const params = new URLSearchParams()
  if (username) params.set('u', username)
  params.set('h', String(hoursPerDay))
  params.set(
    'g',
    goals
      .map((g) => goalChunk([g.skill, g.currentXp, g.targetXp, g.methodId, g.methodId === 'custom' ? g.customXpPerHour || 0 : '', (g.quests || []).join('.'), cleanOverrides(g.overrides).map(overrideToken).join('.'), g.methodId === 'custom' && Number.isFinite(g.customGpPerHour) ? Math.round(g.customGpPerHour) : '', g.methodId === 'custom' ? spaced(cleanCustomName(g.customName)) : '', g.methodId === 'custom' ? cleanCustomIntensity(g.customIntensity) : '', g.methodId === 'custom' ? cleanCustomLevel(g.customMinLevel) || '' : '', g.methodId === 'custom' ? spaced(cleanCustomNote(g.customNote)) : '']))
      .join(','),
  )
  if (strategy && strategy !== AUTO_FAST) params.set('s', strategy)
  if (gpValue && gpValue !== DEFAULT_GP_VALUE) params.set('v', String(Math.round(gpValue)))
  if (budget) params.set('b', String(Math.round(budget)))
  // m=0: a free-to-play plan (members is the default, so older links have no m).
  if (members === false) params.set('m', '0')
  // i=1: an ironman's plan.
  if (iron === true) params.set('i', '1')
  // bd: the build (a level 3 skiller, a pure...), ik: the kind of ironman. Left out for a plain account.
  if (build && build !== 'main') params.set('bd', build)
  if (iron === true && ironKind && ironKind !== 'standard') params.set('ik', ironKind)
  // sh / sd / sg: the plan's hours, days and net gp, so a link pasted into a chat can say what the plan is (the server has no planner engine to work it out).
  // Nothing reads them back: the plan is worked out again when the link is opened.
  if (summary && Number.isFinite(summary.totalHours)) {
    params.set('sh', String(Math.round(summary.totalHours * 10) / 10))
    if (Number.isFinite(summary.days)) params.set('sd', String(Math.round(summary.days)))
    if (Number.isFinite(summary.netGp)) params.set('sg', String(Math.round(summary.netGp)))
  }
  // hw=1: a Hardcore Worlds character's plan.
  if (iron !== true && world === 'hardcore') params.set('hw', '1')
  // When the goals' starting stats were captured: the baseline live progress is measured from.
  const at = statsAt ? new Date(statsAt).getTime() : NaN
  if (Number.isFinite(at)) params.set('t', String(at))
  // What the plan was made from (utils/planPicks.js).
  return addPickParams(params, picks)
}

export function decodePlan(query, validSkills) {
  const goals = String(query.g || '')
    .split(',')
    .map((chunk) => chunk.split('~'))
    .filter((p) => validSkills.includes(p[0]))
    .map(([skill, cur, tgt, methodId, custom, quests, ranges, customGp, customName, customIntensity, customLevel, customNote]) => ({
      skill,
      currentXp: Math.min(Math.max(parseInt(cur, 10) || 0, 0), MAX_XP),
      targetXp: Math.min(Math.max(parseInt(tgt, 10) || 0, 0), MAX_XP),
      // Links made before global strategies pinned every goal to a method; the old default (fastest) now means "follow the global strategy".
      methodId: methodId === GLOBAL_STRATEGY || methodId === AUTO_FAST ? GLOBAL_STRATEGY : methodId === 'custom' || isAuto(methodId) || getMethod(methodId) ? methodId : GLOBAL_STRATEGY,
      customXpPerHour: parseInt(custom, 10) || 0,
      ...(methodId === 'custom' ? goalCustomFields({ methodId, customGpPerHour: Number.isFinite(parseInt(customGp, 10)) ? parseInt(customGp, 10) : null, customName: unspaced(customName), customIntensity, customMinLevel: customLevel, customNote: unspaced(customNote), customXpPerHour: 1 }) : {}),
      quests: String(quests || '').split('.').filter((id) => getQuest(id)),
      overrides: cleanOverrides(String(ranges || '').split('.').filter(Boolean).map(parseOverrideToken)).filter((o) => o.methodId === 'custom' || getMethod(o.methodId)?.skill === skill),
    }))
    .slice(0, 24)
  const hours = Math.min(Math.max(parseFloat(query.h) || 2, 0.25), 24)
  const strategy = GLOBAL_STRATEGIES.includes(query.s) ? query.s : AUTO_FAST
  const gpValue = Math.min(Math.max(parseInt(query.v, 10) || DEFAULT_GP_VALUE, 0), 1_000_000_000)
  const budget = Math.min(Math.max(parseInt(query.b, 10) || 0, 0), 100_000_000_000)
  const t = parseInt(query.t, 10)
  const statsAt = Number.isFinite(t) && t > 0 && t <= Date.now() + 86_400_000 ? new Date(t).toISOString() : null
  return { username: typeof query.u === 'string' ? query.u.slice(0, 12) : '', hoursPerDay: hours, goals, strategy, gpValue, budget: budget || null, statsAt, members: query.m !== '0', iron: query.i === '1', build: cleanBuild(query.bd), ironKind: cleanIronKind(query.ik), world: query.i !== '1' && query.hw === '1' ? 'hardcore' : 'normal', picks: picksFromQuery(query) }
}

/**
 * The quests to turn on for a skill goal without being asked, prerequisites first, from the short XP quests (`suggest` in
 * data/quests.js). Two reasons to pick one: the route uses a method that needs the quest anyway (Guardians of the Rift needs
 * Temple of the Eye, so its quests are done first and their XP skips the early levels), or the XP they give saves more time
 * and gp than the quests take. Quests already finished are left out.
 */
export function suggestedQuests(goal, allowed = () => true) {
  const done = new Set(goal.doneQuestIds || [])
  const remaining = (goal.targetXp || 0) - (goal.currentXp || 0)
  if (remaining <= 0) return []
  const candidates = QUESTS.filter((x) => x.suggest && x.rewards[goal.skill] && allowed(x))
  if (!candidates.length) return []
  const baseGoal = planGoal({ ...goal, quests: [] })

  // Choose the quests in order, as long as their XP still fits inside the goal and each one's level requirement is met by then.
  const choose = (wanted) => {
    const picked = []
    let xp = goal.currentXp || 0
    for (const quest of wanted) {
      const extra = questChain(quest.id).filter((id) => !done.has(id) && !picked.includes(id))
      if (!extra.length) continue
      const gain = extra.reduce((sum, id) => sum + (getQuest(id).rewards[goal.skill] || 0), 0)
      const need = quest.reqs[goal.skill]
      if (xp + gain > goal.targetXp) continue
      if (need != null && levelAtXp(xp + gain - (quest.rewards[goal.skill] || 0), true) < need) continue
      picked.push(...extra)
      xp += gain
    }
    return picked
  }

  // Needed by a method the route uses: worth doing whatever it costs.
  const needed = new Set(baseGoal.segments.flatMap((seg) => (seg.method ? requirementsFor(seg.method) : [])).filter((r) => r.kind === 'quest' && !r.partial).map((r) => r.id))
  const required = choose(candidates.filter((x) => needed.has(questId(x.name))))
  if (required.length) return required

  // Otherwise only when it pays: time saved is worth `value` gp an hour, and any gp saved comes on top.
  const picked = choose(candidates)
  if (!picked.length) return []
  const withQuests = planGoal({ ...goal, quests: picked })
  if (baseGoal.hours == null || withQuests.hours == null) return []
  const gpGain = baseGoal.netGp != null && withQuests.netGp != null ? withQuests.netGp - baseGoal.netGp : 0
  return (baseGoal.hours - withQuests.hours) * (goal.gpValuePerHour ?? DEFAULT_GP_VALUE) + gpGain > 0 ? picked : []
}
