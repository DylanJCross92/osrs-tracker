import { ECONOMY, recipeFor } from '@/data/methodEconomy'
import { buyOf, priceOf, priceVersion, sellOf } from '@/utils/priceBook'
import { afterTax } from '@/utils/geTax'
import { gpRateAt, hasTiers, rateAt } from '@/utils/methodRates'
import { levelAtXp, xpAtLevel } from '@/utils/xpLevels'

// A method's gp an hour from live Grand Exchange prices (see data/methodEconomy.js): what it makes sold after tax, minus what it uses up,
// for every action in an hour, plus any fixed cost per hour. Prices are the middle price, or instant buy and sell (see priceBook.js). null when the method has no recipe or an item has no price,
// so the figure typed in trainingMethods.js is used instead.

/**
 * { gpPerHour, actionsPerHour, lines: [{ name, qty, each, total, kind: 'in' | 'out' }] } for a method id and its xp an hour, or null.
 * `qty` and `total` are per hour. Outputs are counted after the tax, so `each` for an output is what the seller keeps.
 * A method whose recipe changes with level (a better bolt at a higher Magic level) is worked out for the level given (the first tier's when there is none).
 */
export function economyFor(id, xpPerHour, level) {
  const e = recipeFor(id, level)
  if (!e || !(xpPerHour > 0)) return null
  const actions = e.xpPerAction > 0 ? xpPerHour / e.xpPerAction : 0
  const lines = []
  let gp = 0
  for (const [name, qty] of e.outputs || []) {
    const sell = sellOf(name)
    if (sell == null) return null
    const each = afterTax(sell, name)
    lines.push({ name, qty: qty * actions, each, total: Math.round(qty * actions * each), kind: 'out', ...marketOf(name) })
    gp += qty * actions * each
  }
  // Made every hour whatever the xp (marks of grace turned into amylase crystals), sold after tax.
  for (const [name, qty, detail] of e.perHour || []) {
    const sell = sellOf(name)
    if (sell == null) return null
    const each = afterTax(sell, name)
    lines.push({ name, qty, each, total: Math.round(qty * each), kind: 'out', ...(detail ? { detail } : {}) })
    gp += qty * each
  }
  for (const [name, qty] of e.inputs || []) {
    const buy = buyOf(name)
    if (buy == null) return null
    lines.push({ name, qty: qty * actions, each: buy, total: -Math.round(qty * actions * buy), kind: 'in', ...marketOf(name) })
    gp -= qty * actions * buy
  }
  // A fixed cost for every hour (a fee the method always pays), not tied to an item price.
  if (e.hourlyFee) {
    lines.push({ name: e.hourlyFee.label, qty: 1, each: e.hourlyFee.gp, total: -e.hourlyFee.gp, kind: 'fee' })
    gp -= e.hourlyFee.gp
  }
  // What a stretch of xp costs for each xp, and how much of this pace the buy limits allow: a limit is for four hours, so a quarter of it can be bought in an hour.
  const limited = lines.filter((l) => l.kind === 'in' && l.limit > 0 && l.qty > 0)
  const sustain = limited.length ? Math.min(1, ...limited.map((l) => l.limit / 4 / l.qty)) : 1
  return { gpPerHour: Math.round(gp), gpPerXp: Math.round((gp / xpPerHour) * 10) / 10, actionsPerHour: actions, lines, note: e.note || '', sustain }
}

// The buy limit (for four hours) and the items traded a day of an item, when the price list has them.
function marketOf(name) {
  const p = priceOf(name)
  return { ...(p?.limit ? { limit: p.limit } : {}), ...(p?.volume != null ? { volume: p.volume } : {}) }
}

// A method's figure is asked for many times while a plan is worked out, so it is kept until the prices change.
const cache = new Map()

// The live gp an hour of a method with a recipe at an xp rate, or null when it has none or a price is missing.
function liveGp(id, xpPerHour, level) {
  const v = priceVersion.value
  // A tiered method has a different rate (so different gp) at each level, so the rate is part of the key. So is the recipe in force when the recipe has tiers.
  const key = `${id}@${xpPerHour}@${ECONOMY[id]?.tiers ? ECONOMY[id].tiers.filter(([from]) => level >= from).length : 0}`
  const hit = cache.get(key)
  if (hit && hit.v === v) return hit.value
  const live = economyFor(id, xpPerHour, level)
  const value = live ? live.gpPerHour : null
  cache.set(key, { v, value })
  return value
}

// The average gp an hour of a method whose recipe changes with level, over the levels it is used for: the gp earned divided by the hours it takes, piece
// by piece where the xp rate or the recipe steps. null when a price is missing.
function liveTierAverage(id, xpPerHour, span) {
  const v = priceVersion.value
  const key = `${id}@average@${xpPerHour}`
  const hit = cache.get(key)
  if (hit && hit.v === v) return hit.value
  const from = xpAtLevel(span.minLevel)
  const to = span.maxLevel == null ? xpAtLevel(99) : xpAtLevel(span.maxLevel + 1)
  const steps = [...(span.rates || []).map(([l]) => l), ...ECONOMY[id].tiers.map(([l]) => l)]
  const cuts = [...new Set([from, to, ...steps.map(xpAtLevel).filter((x) => x > from && x < to)])].sort((a, b) => a - b)
  let hours = 0
  let gp = 0
  let value = null
  for (let i = 0; i < cuts.length - 1; i++) {
    const level = levelAtXp(cuts[i], true)
    const rate = rateAt({ xpPerHour, rates: span.rates }, level)
    const live = economyFor(id, rate, level)
    if (!live) {
      hours = 0
      break
    }
    const h = (cuts[i + 1] - cuts[i]) / rate
    hours += h
    gp += live.gpPerHour * h
  }
  if (hours > 0) value = Math.round(gp / hours)
  cache.set(key, { v, value })
  return value
}

/**
 * The gp an hour for a method: the live figure when there is one, otherwise `saved` (the figure typed in trainingMethods.js).
 * `span` ({ minLevel, maxLevel, rates }) is for a method whose recipe changes with level: its figure is the average over those levels.
 */
export function gpPerHourFor(id, xpPerHour, saved, span = null) {
  if (!ECONOMY[id]) return saved
  if (ECONOMY[id].tiers) return (span ? liveTierAverage(id, xpPerHour, span) : liveGp(id, xpPerHour, span?.minLevel)) ?? saved
  return liveGp(id, xpPerHour) ?? saved
}

/** True when a method's figure is worked out from live prices right now. */
export const isLive = (id, xpPerHour) => !!ECONOMY[id] && economyFor(id, xpPerHour) != null

/** The price details of one item, for tooltips. */
export const priceInfoOf = (name) => priceOf(name)

/**
 * A method's gp an hour at a level: the same as gpPerHour, except a tiered method is priced at the rate it has at that level. A method with
 * a recipe is worked out from live prices at that rate. For one with a typed-in figure (which is for the method's average pace), gp follows
 * the xp rate: loot and supplies are used per action, so a faster level means proportionally more of both.
 */
export function gpPerHourAt(method, level) {
  // A method with XP boosts applied (data/xpBoosts.js): its gp an hour is the base method's at this level, changed only by what the boosts do to the loot
  // (an outfit makes more XP from the same actions and the same loot; a felling axe loses logs; a second ore is more ore).
  if (method.boost) {
    const base = gpPerHourAt(method.boost.base, level)
    return base == null ? base : Math.round(base * method.boost.gpMult)
  }
  // A method whose recipe changes with level is worked out for the recipe in force at this level, at the rate it has there.
  if (ECONOMY[method.id]?.tiers) return liveGp(method.id, rateAt(method, level), level) ?? gpRateAt(method, level) ?? method.savedGpPerHour
  if (!hasTiers(method)) return method.gpPerHour
  // A method with its own gp by level (data/trainingMethods.js `gpRates`) uses that, not the xp rate.
  const own = gpRateAt(method, level)
  if (own != null) return own
  const rate = rateAt(method, level)
  const live = ECONOMY[method.id] ? liveGp(method.id, rate) : null
  if (live != null) return live
  const saved = method.savedGpPerHour
  return saved == null || !(method.xpPerHour > 0) ? saved : Math.round((saved * rate) / method.xpPerHour)
}
