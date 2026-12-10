// The sums on a Grand Exchange item page: a flip, making an item against buying it, and training a skill with it. Pure, so the page and the
// tests use the same code. Money is whole coins; the tax is the Grand Exchange's (utils/geTax.js: 2% of a sale per item, rounded down,
// capped, with a list of items that pay none).
import { geTax } from '@/utils/geTax'

const isCount = (v) => Number.isInteger(v) && v >= 0

/**
 * A flip: buy `qty` at `buy` each, sell them at `sell` each.
 * { ok, errors, investment, gross, taxEach, tax, profit, roi, margin, windows, overLimit }
 *   gross   what the spread comes to before tax (qty x (sell - buy))
 *   profit  qty x (sell - buy - tax on one sale): what is left after the Grand Exchange tax
 *   roi     profit as a percent of the investment (null when nothing is invested)
 *   windows how many 4 hour buy-limit windows the quantity needs (1 when it is inside the limit)
 * `errors` names the inputs that are not whole, non-negative numbers; nothing else is worked out until they are fixed.
 */
export function flipResult({ qty, buy, sell, name = '', limit = null } = {}) {
  const errors = {}
  if (!isCount(qty) || qty < 1) errors.qty = 'Use a whole number of at least 1.'
  if (!isCount(buy)) errors.buy = 'Use a whole number of coins.'
  if (!isCount(sell)) errors.sell = 'Use a whole number of coins.'
  if (Object.keys(errors).length) return { ok: false, errors }
  const taxEach = geTax(sell, name)
  const margin = sell - buy - taxEach
  const investment = qty * buy
  const profit = qty * margin
  const lim = Number(limit) > 0 ? Number(limit) : null
  return {
    ok: true,
    errors,
    qty,
    investment,
    gross: qty * (sell - buy),
    taxEach,
    tax: qty * taxEach,
    margin,
    profit,
    roi: investment > 0 ? (profit / investment) * 100 : null,
    // The most the buy limit lets through in one 4 hour window, and how many windows this takes.
    limit: lim,
    windows: lim ? Math.ceil(qty / lim) : 1,
    overLimit: lim ? qty > lim : false,
  }
}

/**
 * Making an item against buying it. `recipe` is { inputs: [[name, qty]], outputs: [[name, qty]] } and `price(name)` gives
 * { buy, sell } (coins, or null for no price). `item` is the output being priced. A recipe with no price for an input has no answer
 * (null), never a guess. Where a recipe makes more than one of the item (two runes for an essence), the cost is shared between them.
 * { cost, made, costEach, buyEach, saving, sellEach, taxEach, profitEach, inputs: [{ name, qty, each, total }] }
 */
export function makeVsBuy(recipe, item, price) {
  const made = (recipe.outputs.find(([n]) => n.toLowerCase() === item.toLowerCase()) || [])[1]
  if (!(made > 0)) return null
  const inputs = []
  for (const [name, qty] of recipe.inputs) {
    const p = price(name)
    if (p?.buy == null) return null
    inputs.push({ name, qty, each: p.buy, total: Math.round(qty * p.buy) })
  }
  const own = price(item)
  const cost = inputs.reduce((n, i) => n + i.total, 0)
  const costEach = cost / made
  const buyEach = own?.buy ?? null
  const sellEach = own?.sell ?? null
  const taxEach = sellEach != null ? geTax(sellEach, item) : null
  return {
    cost,
    made,
    costEach,
    buyEach,
    saving: buyEach != null ? Math.round(buyEach - costEach) : null,
    sellEach,
    taxEach,
    // What is left from selling one after the tax, against what making it cost.
    profitEach: sellEach != null ? Math.round(sellEach - taxEach - costEach) : null,
    inputs,
  }
}

/**
 * Training a skill with an item: `use` is one of data/itemUses.js trainingUses() rows ({ xp, perAction, extra }), from `currentXp` to
 * `targetXp`. `price(name)` gives { buy } or null. Quantities assume no failures, as the planner's materials lists do.
 * { xpNeeded, actions, items, cost, extras: [{ name, qty, each, total }], complete } where `complete` is false when a price was missing.
 */
export function trainingNeeded(use, currentXp, targetXp, price) {
  const xpNeeded = Math.max(0, Math.round(targetXp - currentXp))
  const actions = use.xp > 0 ? Math.ceil(xpNeeded / use.xp) : 0
  const items = Math.ceil(actions * use.perAction)
  const main = price(use.itemName)
  let complete = main?.buy != null
  let cost = complete ? Math.round(items * main.buy) : 0
  const extras = []
  for (const e of use.extra || []) {
    const p = price(e.name)
    const qty = Math.ceil(actions * (e.qty ?? 1))
    if (p?.buy == null) complete = false
    const total = p?.buy != null ? Math.round(qty * p.buy) : 0
    extras.push({ name: e.name, qty, each: p?.buy ?? null, total })
    cost += total
  }
  return { xpNeeded, actions, items, cost, extras, complete }
}
