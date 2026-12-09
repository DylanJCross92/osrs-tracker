// Farming by runs: xp comes from how often each kind of patch is run and which crop is grown, and a patch can only be run again once its crop
// has grown, so this is paced by the calendar and not by hours of play. Pure; the data is in data/farmingRuns.js.
import { COMPOST_BEST, COMPOST_WORST, DEFAULT_RUNS, FARM_PATCHES, HERB_YIELD, MAX_RUNS_PER_DAY } from '@/data/farmingRuns'
import { averageRate, ratePieces } from '@/utils/methodRates'
import { priceOf } from '@/utils/priceBook'
import { afterTax } from '@/utils/geTax'
import { levelAtXp } from '@/utils/xpLevels'

const MIN_PER_DAY = 1440

/**
 * A runs-a-day setting with every kind of patch filled in (what is missing or not a number falls back to the default, and nothing is below zero),
 * and `pick`: the crop chosen to grow on a kind of patch (the best one open when none is chosen).
 */
export function cleanRuns(runs) {
  const out = {}
  const pick = {}
  for (const p of FARM_PATCHES) {
    const v = Number(runs?.[p.id])
    out[p.id] = Number.isFinite(v) && v >= 0 ? Math.min(v, MAX_RUNS_PER_DAY) : DEFAULT_RUNS[p.id]
    const chosen = runs?.pick?.[p.id]
    if (typeof chosen === 'string' && p.crops.some((c) => c.name === chosen)) pick[p.id] = chosen
  }
  if (Object.keys(pick).length) out.pick = pick
  return out
}

/** The crop a kind of patch grows at a level: the one chosen when its level has been reached, else the best crop the level allows. null below the first. */
export function cropAt(patch, level, runs = null) {
  const chosen = runs?.pick?.[patch.id]
  const want = chosen ? patch.crops.find((c) => c.name === chosen) : null
  if (want && level >= want.level) return want
  let crop = null
  for (const c of patch.crops) if (level >= c.level) crop = c
  return crop
}

/** How many runs a day a patch can really be run: what was asked, held back by how long its crop takes to grow. */
export function runsPerDay(patch, runs, level) {
  const crop = cropAt(patch, level, runs)
  if (!crop) return 0
  return Math.min(Math.max(Number(runs?.[patch.id]) || 0, 0), MIN_PER_DAY / crop.growth)
}

/** The xp a day from running the patches at a level. */
export function xpPerDay(runs, level) {
  let sum = 0
  for (const p of FARM_PATCHES) {
    const crop = cropAt(p, level, runs)
    if (crop) sum += runsPerDay(p, runs, level) * p.patches * crop.xp
  }
  return sum
}

/** The minutes a day the runs take at a level. */
export function minutesPerDay(runs, level) {
  let sum = 0
  for (const p of FARM_PATCHES) sum += runsPerDay(p, runs, level) * p.minutes
  return sum
}

/** The levels where a new crop opens up, ascending. */
export const FARM_LEVELS = [...new Set(FARM_PATCHES.flatMap((p) => p.crops.map((c) => c.level)))].sort((a, b) => a - b)

/** Tiers [[level, xp an hour of calendar time]] for the planner's rate table: the xp a day spread over its 24 hours. */
export function farmingRates(runs) {
  return FARM_LEVELS.map((level) => [level, Math.round(xpPerDay(runs, level) / 24)])
}

// --- What the runs cost and bring in --------------------------------------------------------------------------------------------------------
// A range, because it swings so much: the worst case buys everything at the Grand Exchange's high price (the gardener's payments too) and sells
// the crop at the low price after tax; the best case buys at the low price, grows the payments yourself and sells at the high price.

/** gp from one patch in one run: { worst, best }, or null when an item has no price. */
export function patchGp(patch, crop) {
  const hi = (p) => p.high ?? p.low
  const lo = (p) => p.low ?? p.high
  let worst = 0
  let best = 0
  const cost = (name, qty, { payment = false, compost = false } = {}) => {
    const dear = priceOf(compost ? COMPOST_WORST : name)
    const cheap = priceOf(compost ? COMPOST_BEST : name)
    if (!dear || !cheap) return false
    worst -= qty * hi(dear)
    // The best case grows a payment itself (it costs nothing) and buys the rest at the low price.
    if (!payment) best -= qty * lo(cheap)
    return true
  }
  if (!cost(crop.seed, 1)) return null
  for (const [name, qty] of crop.pay) if (!cost(name, qty, { payment: true })) return null
  if (!cost('', 1, { compost: true })) return null
  for (const [name, qty] of crop.out) {
    const p = priceOf(name)
    if (!p) return null
    // Herbs: the number picked depends on gear (8.8 to 9.5 a patch); the crop's own count is used for everything else.
    const n = patch.id === 'herb' ? HERB_YIELD : { worst: qty, best: qty }
    worst += n.worst * afterTax(lo(p), name)
    best += n.best * afterTax(hi(p), name)
  }
  return { worst, best }
}

/** gp a day from the runs at a level: { worst, best }, or null when a price is missing. */
export function gpPerDay(runs, level) {
  let worst = 0
  let best = 0
  for (const p of FARM_PATCHES) {
    const crop = cropAt(p, level, runs)
    const n = crop ? runsPerDay(p, runs, level) * p.patches : 0
    if (!n) continue
    const g = patchGp(p, crop)
    if (!g) return null
    worst += n * g.worst
    best += n * g.best
  }
  return { worst, best }
}

/** The gp from running over [fromXp, toXp) with a runs method, as { worst, best, days } (null when a price is missing). */
export function gpOverXp(method, fromXp, toXp) {
  let worst = 0
  let best = 0
  let days = 0
  for (const piece of ratePieces(method, fromXp, toXp)) {
    const d = (piece.toXp - piece.fromXp) / piece.rate / 24
    const g = gpPerDay(method.runs, levelAtXp(piece.fromXp, true))
    if (!g) return null
    worst += d * g.worst
    best += d * g.best
    days += d
  }
  return { worst, best, days }
}

/** The same method with its rate table worked out from a runs-a-day setting. Cached per setting. */
const copies = new WeakMap()
export function withRuns(method, runs) {
  if (!method?.runBased) return method
  const clean = cleanRuns(runs)
  const key = JSON.stringify(clean)
  let byKey = copies.get(method)
  if (!byKey) copies.set(method, (byKey = new Map()))
  if (!byKey.has(key)) {
    const rates = farmingRates(clean)
    byKey.set(key, { ...method, rates, runs: clean, xpPerHour: averageRate(rates, method.minLevel, method.maxLevel) })
  }
  return byKey.get(key)
}

/** The days a piece of the route waits beyond the time spent on it (the crops growing), when the player trains `hpd` hours a day. */
export const segIdleDays = (seg, hpd) => (seg?.calendar && hpd > 0 ? Math.max(seg.days - (seg.hours || 0) / hpd, 0) : 0)

/** The days a plan waits in all. */
export const planIdleDays = (plan, hpd) => (plan?.segments || []).reduce((sum, seg) => sum + segIdleDays(seg, hpd), 0)

/** How long a farming-runs piece of the route takes, as the calendar sees it: "65 days". */
export function daysLabel(seg) {
  const d = Math.max(Math.round(seg.days), seg.days > 0 ? 1 : 0)
  return `${d.toLocaleString('en-US')} ${d === 1 ? 'day' : 'days'}`
}
