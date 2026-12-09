// What a skill guide says about the player: which spots they can use, what a farming stop grows at their level, which course gives the most XP now.
// Pure. The rules for "can this be used" are the planner's own (data/methodRequirements.js and utils/requirements.js), and the rates come from the
// same catalog, so a guide never disagrees with a plan.
//
// ctx is the planner's: { levels: { Skill: level } | null, confirmations: { requirementId: 'have' | 'missing' } }
import { parseRequirementText } from '@/data/methodRequirements'
import { getMethod } from '@/data/trainingMethods'
import { FARM_PATCHES } from '@/data/farmingRuns'
import { UNKNOWN, UNMET, requirementStatus } from '@/utils/requirements'
import { cropAt, patchGp } from '@/utils/farmingRuns'
import { rateAt } from '@/utils/methodRates'
import { formatNum } from '@/utils/planner'

export const OPEN = 'open'
export const UNCONFIRMED = 'unconfirmed'
export const LOCKED = 'locked'

/** One requirement text as items with their status for this player. A level in the guide's own skill is kept (the spot needs it). */
export function itemsFor(text, ctx = {}) {
  return parseRequirementText(text).map((req) => ({ req, status: requirementStatus(req, ctx) }))
}

/** 'locked' when something is confirmed missing, 'unconfirmed' when nothing is missing but something is not known, else 'open'. */
export function stateOf(items) {
  if (items.some((i) => i.status === UNMET)) return LOCKED
  if (items.some((i) => i.status === UNKNOWN)) return UNCONFIRMED
  return OPEN
}
const ORDER = { [OPEN]: 0, [UNCONFIRMED]: 1, [LOCKED]: 2 }

/** The Farming level a patch place needs before anything can be planted on any of its patches (0 for a place with no patches). */
function plantFrom(spot) {
  const levels = Object.keys(spot.patches || {}).map((kind) => FARM_PATCHES.find((p) => p.id === kind)?.crops[0]?.level).filter(Number.isFinite)
  return levels.length ? Math.min(...levels) : 0
}

// The text a method needs, with its own minimum level first.
const methodText = (m) => [m.minLevel > 1 ? `${m.minLevel} ${m.skill}` : '', m.requirements || ''].filter(Boolean).join(', ')

/** What can be trained at a spot: the catalog methods it names (an Agility course), each with what it needs; or the spot's own requirements (a farming place). */
export function spotMethods(spot, ctx = {}) {
  if (spot.methodIds) {
    return spot.methodIds
      .map((id) => getMethod(id))
      .filter(Boolean)
      .map((method) => {
        // A place with its own entry requirement (a guild) adds it to what each way trained there needs.
        const items = itemsFor([methodText(method), spot.requirements || ''].filter(Boolean).join(', '), ctx)
        return { method, items, state: stateOf(items) }
      })
  }
  // A farming place is only usable once the first thing that grows on its patches can be planted, so that level counts as one of its requirements.
  const from = plantFrom(spot)
  const items = itemsFor([spot.requirements || '', from > 1 ? `${from} Farming` : ''].filter(Boolean).join(', '), ctx)
  return [{ method: null, items, state: stateOf(items) }]
}

/**
 * A spot as the page needs it: its state (the easiest thing trained there), the requirements of that easiest way (what to show when the
 * spot is locked: what is missing), and each way with its state.
 */
export function spotView(spot, ctx = {}) {
  const ways = spotMethods(spot, ctx)
  const easiest = [...ways].sort((a, b) => ORDER[a.state] - ORDER[b.state])[0] || { items: [], state: OPEN }
  return { spot, state: easiest.state, items: easiest.items, ways }
}

/** The spots of a guide with their state for this player. */
export const spotViews = (guide, ctx = {}) => guide.spots.map((spot) => spotView(spot, ctx))

/** The level the player has in the guide's skill (the slider's value, or their tracked level), or null. */
export const levelOf = (guide, ctx = {}) => (Number.isFinite(ctx.levels?.[guide.skill]) ? ctx.levels[guide.skill] : null)

// --- Farming ---------------------------------------------------------------------------------------------------------------------------------

/** What each kind of patch at a spot grows at a level: [{ kind, name, count, crop (null below the first crop), from (level of the first crop) }]. */
export function patchesAt(spot, level) {
  return Object.entries(spot.patches || {}).map(([kind, count]) => {
    const patch = FARM_PATCHES.find((p) => p.id === kind)
    const crop = patch ? cropAt(patch, level) : null
    return { kind, count, name: patch?.short || kind, patch, crop, from: patch?.crops[0]?.level ?? null }
  })
}

/** The patches of the stops, and the XP and gp one pass over them gives at a level (gp is { worst, best }, or null when a price is missing). */
export function runSummary(spots, level) {
  let patches = 0
  let xp = 0
  let worst = 0
  let best = 0
  let priced = true
  for (const spot of spots) {
    for (const p of patchesAt(spot, level)) {
      if (!p.crop) continue
      patches += p.count
      xp += p.crop.xp * p.count
      const g = patchGp(p.patch, p.crop)
      if (!g) priced = false
      else {
        worst += g.worst * p.count
        best += g.best * p.count
      }
    }
  }
  return { patches, xp, gp: priced && patches ? { worst, best } : null }
}

/**
 * A route as the page draws it: its stops in order, the ones the player cannot use left out (with why), and the ones they have not confirmed marked.
 * Returns { stops: [{ spot, state, number }], skipped: [{ spot, items }] }.
 */
export function routeFor(guide, route, ctx = {}) {
  const stops = []
  const skipped = []
  for (const id of route.stops) {
    const spot = guide.spots.find((s) => s.id === id)
    if (!spot) continue
    const view = spotView(spot, ctx)
    if (view.state === LOCKED) {
      const items = view.items.filter((i) => i.status === UNMET)
      skipped.push({ spot, items, why: items.length ? `Needs ${items.map((i) => i.req.label).join(', ')}` : undefined })
    }
    else stops.push({ spot, state: view.state, number: stops.length + 1 })
  }
  return { stops, skipped }
}

// --- Agility (any guide whose spots name catalog methods) ------------------------------------------------------------------------------------

/**
 * The way to train at a level that gives the most XP an hour among the ones the player can use now: { spot, method, xpPerHour, better }.
 * `better` is a faster one that needs something the player has not said they have (with what), or null. When nothing is sure, the fastest unconfirmed
 * one is returned with `unconfirmed: true`. null when nothing suits the level.
 */
export function bestNow(guide, level, ctx = {}) {
  if (!Number.isFinite(level)) return null
  let open = null
  let maybe = null
  for (const spot of guide.spots) {
    for (const way of spotMethods(spot, ctx)) {
      const m = way.method
      if (!m || way.state === LOCKED) continue
      if (level < m.minLevel || (m.maxLevel != null && level > m.maxLevel)) continue
      const found = { spot, method: m, xpPerHour: rateAt(m, level), needs: way.items.filter((i) => i.status === UNKNOWN).map((i) => i.req.label) }
      if (way.state === OPEN) {
        if (!open || found.xpPerHour > open.xpPerHour) open = found
      } else if (!maybe || found.xpPerHour > maybe.xpPerHour) maybe = found
    }
  }
  if (open) return { ...open, better: maybe && maybe.xpPerHour > open.xpPerHour ? maybe : null }
  return maybe ? { ...maybe, better: null, unconfirmed: true } : null
}

/** A spot's methods that suit a level (the ones a player at that level would train there now). */
export const waysAt = (spot, level, ctx = {}) => spotMethods(spot, ctx).filter(({ method: m }) => m && level >= m.minLevel && (m.maxLevel == null || level <= m.maxLevel))

// --- The plan: what to do, in order ----------------------------------------------------------------------------------------------------------

/**
 * Every guide as the same thing: an ordered list of steps. A step is { id, number, spot, state, items, title, when, doing, reach, note, extra }:
 *   title  the place            when  what level it is for ('' for a farming stop)
 *   doing  [{ label, text, xp, locked }]: what to do there, in plain words
 *   items  its requirements with their status for this player     reach  the ways to get there, quickest first
 * A guide with routes (Farming) is the chosen run's stops; a guide with none (Agility) is the path through the levels, the way to train at each.
 */
export function planFor(guide, { ctx = {}, level = 1, routeId = '' } = {}) {
  return guide.routes?.length ? runPlan(guide, ctx, level, routeId) : pathPlan(guide, ctx, level)
}

function runPlan(guide, ctx, level, routeId) {
  const route = guide.routes.find((r) => r.id === routeId) || guide.routes[0]
  const { stops, skipped } = routeFor(guide, route, ctx)
  const steps = []
  for (const { spot, state } of stops) {
    const grown = patchesAt(spot, level)
    // A stop where nothing can be planted yet is not worth the trip: it waits under "not on your run yet" with the level it needs.
    if (grown.length && grown.every((p) => !p.crop)) {
      const from = Math.min(...grown.map((p) => p.from))
      skipped.push({ spot, items: [], why: `Needs ${from} Farming` })
      continue
    }
    const view = spotView(spot, ctx)
    const doing = grown.map((p) =>
      p.crop
        ? { label: `${p.count > 1 ? `${p.count} ` : ''}${p.name}`, text: `Plant ${p.crop.name}`, xp: Math.round(p.crop.xp * p.count) }
        : { label: p.name, text: `Not until ${p.from} Farming`, locked: true },
    )
    steps.push({ id: spot.id, number: steps.length + 1, spot, state, items: view.items, title: spot.name, when: '', doing, reach: spot.reach || [], note: spot.note || '' })
  }
  // Every stop of the route in its own order: the steps, and between them the stops that are not open yet (so the whole run is still visible).
  const stepOf = new Map(steps.map((s) => [s.id, s]))
  const waiting = new Map(skipped.map((x) => [x.spot.id, x]))
  const list = route.stops.map((id) => stepOf.get(id) || (waiting.has(id) ? { later: true, id, spot: waiting.get(id).spot, why: waiting.get(id).why || `Needs ${waiting.get(id).items.map((i) => i.req.label).join(', ')}` } : null)).filter(Boolean)
  return { kind: 'run', route, steps, skipped, list, summary: runSummary(steps.map((s) => s.spot), level) }
}

function pathPlan(guide, ctx, level) {
  const raw = []
  for (let lvl = Math.max(1, Math.min(99, level)); lvl <= 99; lvl++) {
    // At each level the player is that level, so a spot that needs a level they will have by then is open.
    const best = bestNow(guide, lvl, { ...ctx, levels: { ...(ctx.levels || {}), [guide.skill]: lvl } })
    if (!best) continue
    const last = raw[raw.length - 1]
    if (last && last.method.id === best.method.id) last.to = lvl
    else raw.push({ spot: best.spot, method: best.method, from: lvl, to: lvl, unconfirmed: !!best.unconfirmed, better: best.better || null })
  }
  const steps = raw.map((r, i) => {
    const way = spotMethods(r.spot, { ...ctx, levels: { ...(ctx.levels || {}), [guide.skill]: r.from } }).find((w) => w.method?.id === r.method.id)
    const rate = rateAt(r.method, r.from)
    return {
      id: r.spot.id,
      number: i + 1,
      spot: r.spot,
      state: way?.state || OPEN,
      items: way?.items || [],
      title: r.spot.name,
      when: r.from === r.to ? `Level ${r.from}` : `Levels ${r.from} to ${r.to}`,
      doing: [
        { label: 'Train', text: r.method.name },
        { label: 'Rate', text: `${formatNum(rate)} XP an hour at level ${r.from}` },
        ...(r.better ? [{ label: 'Faster', text: `${r.better.method.name} at ${r.better.spot.name}, if you have ${r.better.needs.join(', ')}` }] : []),
      ],
      reach: r.spot.reach || [],
      note: r.spot.note || '',
    }
  })
  return { kind: 'path', route: null, steps, skipped: [], list: steps, summary: null }
}
