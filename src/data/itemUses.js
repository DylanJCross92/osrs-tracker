// What the site knows about a Grand Exchange item beyond its price, worked out from the data the planners and guides already use: the
// materials each training method lists (data/methodMaterials.js), the recipes in data/methodEconomy.js, the farming crops and the guide
// maps. Nothing is typed in per item, so a change to a method reaches its items' pages by itself. An item the data says nothing about
// simply gets no extra modules (its page stays a market page). Item names are Grand Exchange names; matching ignores capital letters.
import { MATERIALS } from '@/data/methodMaterials'
import { ECONOMY } from '@/data/methodEconomy'
import { FARM_PATCHES } from '@/data/farmingRuns'
import { getMethod } from '@/data/trainingMethods'
import { GUIDES } from '@/data/guides'
import { SKILL_INFO } from '@/data/skillInfo'
import { hasMethodPage, methodPath } from '@/data/methodPages'

const low = (s) => String(s).trim().toLowerCase()
const SKILL_SLUG = Object.fromEntries(SKILL_INFO.map((i) => [i.name, i.slug]))

// --- category -------------------------------------------------------------------------------------------------------------------
// The wiki's item list has no category, so one is worked out from the name where the name settles it (runes, logs, ores, bones...). An item
// no rule recognises has none, and its page just says "Item". These are rules about names, not a guess about anything else.
const BAR_METALS = 'bronze|iron|steel|silver|gold|mithril|adamant|adamantite|runite|rune|blurite|lovakite|elemental|dragon|cupronickel|bronze'
const ORE_METALS = 'copper|tin|iron|coal|silver|gold|mithril|adamantite|runite|blurite|lovakite|elemental'
const HERBS = new Set(['guam leaf', 'marrentill', 'tarromin', 'harralander', 'ranarr weed', 'irit leaf', 'avantoe', 'kwuarm', 'snapdragon', 'cadantine', 'lantadyme', 'dwarf weed', 'torstol', 'toadflax'])
const COOKED = new Set(['shrimps', 'anchovies', 'sardine', 'herring', 'mackerel', 'trout', 'cod', 'pike', 'salmon', 'tuna', 'lobster', 'bass', 'swordfish', 'monkfish', 'karambwan', 'shark', 'sea turtle', 'anglerfish', 'dark crab', 'manta ray', 'cooked karambwan'])
const POTION_WORDS = /(potion|brew|restore|super (attack|strength|defence|combat)|stamina|antidote|antipoison|antifire|overload|sanfew|renewal|serum|prayer)/i
const RULES = [
  { id: 'runes', label: 'Runes', test: (n) => /^[a-z]+ rune$/i.test(n) && !/^(rune|chewed|dragon)/i.test(n) },
  { id: 'logs', label: 'Logs', test: (n) => /\blogs$/i.test(n) },
  { id: 'ores', label: 'Ores', test: (n) => new RegExp(`^(${ORE_METALS}) ore$`, 'i').test(n) },
  { id: 'bars', label: 'Bars', test: (n) => new RegExp(`^(${BAR_METALS}) bar$`, 'i').test(n) },
  { id: 'bones', label: 'Bones', test: (n) => /\bbones$/i.test(n) || low(n) === 'bones' },
  { id: 'herbs', label: 'Herbs', test: (n) => /^grimy /i.test(n) || HERBS.has(low(n)) },
  { id: 'seeds', label: 'Seeds', test: (n) => /\bseed$/i.test(n) && !/^seed /i.test(n) },
  { id: 'potions', label: 'Potions', test: (n) => (/\(\d\)$/.test(n) && POTION_WORDS.test(n)) || / potion \(unf\)$/i.test(n) },
  { id: 'food', label: 'Food', test: (n) => /^raw /i.test(n) || COOKED.has(low(n)) },
]
/** { id, label } for the kind of item this is, or null when its name does not say. */
export function itemCategory(name) {
  const hit = RULES.find((r) => r.test(String(name).trim()))
  return hit ? { id: hit.id, label: hit.label } : null
}

// --- training ------------------------------------------------------------------------------------------------------------------
/**
 * The ways the item is used up to train a skill: [{ skill, level, xp, perAction, approx, extra, methods: [method] }].
 * `xp` is what one action gives and `perAction` how many of this item one action uses (half a bone where the altar saves half). Methods
 * that give the same for the same item are one row (burning logs several ways is one Firemaking row). For a method with a recipe in
 * data/methodEconomy.js its xp is used, so the cost shown agrees with the gp an hour the planner works out.
 */
export function trainingUses(name) {
  const key = low(name)
  const rows = new Map()
  for (const [methodId, list] of Object.entries(MATERIALS)) {
    const method = getMethod(methodId)
    if (!method) continue
    for (const it of list) {
      if (low(it.name) !== key) continue
      const econ = ECONOMY[methodId]
      const xp = econ?.xpPerAction && (econ.inputs || []).some(([n]) => low(n) === key) ? econ.xpPerAction : it.xp
      const sig = [method.skill, it.level, xp, it.qty ?? 1, (it.extra || []).map((e) => `${low(e.name)}x${e.qty}`).join('+')].join('|')
      if (!rows.has(sig)) rows.set(sig, { skill: method.skill, level: it.level, xp, perAction: it.qty ?? 1, approx: !!it.approx, extra: it.extra || [], methods: [] })
      rows.get(sig).methods.push(method)
    }
  }
  return [...rows.values()].sort((a, b) => a.skill.localeCompare(b.skill) || a.level - b.level)
}

// --- recipes ---------------------------------------------------------------------------------------------------------------------
/** Recipes (from data/methodEconomy.js) that make this item: [{ method, xp, inputs: [[name, qty]], outputs: [[name, qty]] }]. */
export function recipesMaking(name) {
  const key = low(name)
  const out = []
  for (const [methodId, e] of Object.entries(ECONOMY)) {
    if (!(e.inputs || []).length || !(e.outputs || []).some(([n]) => low(n) === key)) continue
    const method = getMethod(methodId)
    if (method) out.push({ method, xp: e.xpPerAction || 0, inputs: e.inputs, outputs: e.outputs, note: e.note || '' })
  }
  return out
}

/** Methods that gather this item (it is an output with nothing bought first): [{ method, xp }]. */
export function gatheredBy(name) {
  const key = low(name)
  const out = []
  for (const [methodId, e] of Object.entries(ECONOMY)) {
    if ((e.inputs || []).length || !(e.outputs || []).some(([n]) => low(n) === key)) continue
    const method = getMethod(methodId)
    if (method) out.push({ method, xp: e.xpPerAction || 0 })
  }
  return out
}

/** Recipes that use this item up: [{ method, xp, inputs, outputs }]. */
export function recipesUsing(name) {
  const key = low(name)
  const out = []
  for (const [methodId, e] of Object.entries(ECONOMY)) {
    if (!(e.inputs || []).some(([n]) => low(n) === key)) continue
    const method = getMethod(methodId)
    if (method) out.push({ method, xp: e.xpPerAction || 0, inputs: e.inputs, outputs: e.outputs || [] })
  }
  return out
}

// --- farming -------------------------------------------------------------------------------------------------------------------
/** The farming crop this item is the seed of, or the one it is the harvest of: { crop, role, patch } or null. */
export function farmingCrop(name) {
  const key = low(name)
  for (const patch of FARM_PATCHES) {
    for (const crop of patch.crops) {
      if (low(crop.seed) === key) return { crop, role: 'seed', patch }
      if ((crop.out || []).some(([n]) => low(n) === key)) return { crop, role: 'harvest', patch }
    }
  }
  return null
}

// --- links to methods and maps ---------------------------------------------------------------------------------------------
const methodLink = (m) => ({ id: m.id, name: m.name, skill: m.skill, path: hasMethodPage(m) ? methodPath(m) : `/calculators/${SKILL_SLUG[m.skill] || m.skill.toLowerCase()}` })

/** Skill guide map places where a method is trained: [{ guide, spot, path }], at most `limit`. */
export function mapPlacesFor(methodIds, limit = 4) {
  const ids = new Set(methodIds)
  const out = []
  for (const guide of GUIDES) {
    for (const spot of guide.spots) {
      if ((spot.methodIds || []).some((id) => ids.has(id))) out.push({ guide: guide.title, skill: guide.skill, spot: spot.name, path: `/guides/${guide.slug}?spot=${spot.id}` })
    }
  }
  return out.slice(0, limit)
}

// --- related items ----------------------------------------------------------------------------------------------------------------
/**
 * Items worth looking at next, from the same data (never a guess): the others in the same training ladder (the other logs, bones or
 * potions a skill is trained with, nearest in level first), what a recipe is made from or into, and a seed's harvest (and back).
 * Returns item names, at most `limit`, never the item itself.
 */
export function relatedNames(name, limit = 8) {
  const key = low(name)
  const scored = new Map() // lower name -> { name, score }
  const add = (n, score) => {
    if (!n || low(n) === key) return
    const k = low(n)
    const cur = scored.get(k)
    if (!cur || score < cur.score) scored.set(k, { name: n, score })
  }
  for (const [methodId, list] of Object.entries(MATERIALS)) {
    const mine = list.find((it) => low(it.name) === key)
    if (!mine || !getMethod(methodId)) continue
    for (const it of list) add(it.name, 1 + Math.abs(it.level - mine.level) / 100)
    for (const e of mine.extra || []) add(e.name, 3)
  }
  // Other items of the same kind trained in the same skill (the other bones for Prayer), where no single method lists them together.
  const cat = itemCategory(name)
  if (cat) {
    const skills = new Set(trainingUses(name).map((t) => t.skill))
    for (const [methodId, list] of Object.entries(MATERIALS)) {
      const m = getMethod(methodId)
      if (!m || !skills.has(m.skill)) continue
      for (const it of list) if (itemCategory(it.name)?.id === cat.id) add(it.name, 1.5 + it.level / 1000)
    }
  }
  for (const r of [...recipesMaking(name), ...recipesUsing(name)]) {
    for (const [n] of [...r.inputs, ...r.outputs]) add(n, 2)
  }
  const farm = farmingCrop(name)
  if (farm) {
    add(farm.role === 'seed' ? farm.crop.out?.[0]?.[0] : farm.crop.seed, 1)
    const siblings = farm.patch.crops.filter((c) => c !== farm.crop).sort((a, b) => Math.abs(a.level - farm.crop.level) - Math.abs(b.level - farm.crop.level)).slice(0, 4)
    for (const c of siblings) add(farm.role === 'seed' ? c.seed : c.out?.[0]?.[0], 2 + Math.abs(c.level - farm.crop.level) / 100)
  }
  return [...scored.values()].sort((a, b) => a.score - b.score || a.name.localeCompare(b.name)).slice(0, limit).map((x) => x.name)
}

// --- everything about one item ---------------------------------------------------------------------------------------------------
/**
 * What the data says about an item, for its page: { category, training, makes, gathered, usedIn, farm, methods, places, related }.
 * Every list can be empty; `has` is true when there is anything beyond the price to show.
 */
export function itemFacts(name) {
  const training = trainingUses(name)
  const makes = recipesMaking(name)
  const gathered = gatheredBy(name)
  const usedIn = recipesUsing(name).filter((r) => !training.some((t) => t.methods.some((m) => m.id === r.method.id)))
  const farm = farmingCrop(name)
  const methodSet = new Map()
  for (const m of [...training.flatMap((t) => t.methods), ...makes.map((r) => r.method), ...gathered.map((g) => g.method), ...usedIn.map((r) => r.method)]) methodSet.set(m.id, m)
  const methods = [...methodSet.values()].map(methodLink).sort((a, b) => a.skill.localeCompare(b.skill) || a.name.localeCompare(b.name))
  const places = mapPlacesFor(gathered.map((g) => g.method.id).concat(makes.map((r) => r.method.id)))
  const related = relatedNames(name)
  return { category: itemCategory(name), training, makes, gathered, usedIn, farm, methods, places, related, has: methods.length > 0 || !!farm || related.length > 0 }
}

/** The skill the item's first training use is for (for the player box and the page's main tool), or ''. */
export const mainSkill = (name) => trainingUses(name)[0]?.skill || recipesMaking(name)[0]?.method.skill || ''

/** Every item name the data knows something about (what the build writes pages' extra text for). */
export function knownItemNames() {
  const names = new Map()
  const add = (n) => names.set(low(n), n)
  for (const list of Object.values(MATERIALS)) for (const it of list) { add(it.name); for (const e of it.extra || []) add(e.name) }
  for (const e of Object.values(ECONOMY)) for (const [n] of [...(e.inputs || []), ...(e.outputs || [])]) add(n)
  for (const patch of FARM_PATCHES) for (const c of patch.crops) { add(c.seed); for (const [n] of c.out || []) add(n) }
  return [...names.values()]
}

// --- the page's words ----------------------------------------------------------------------------------------------------------
/** The page title for an item, promising only the tools that page has: the flip calculator when there is a price, the uses when there are any. */
export const itemTitle = (name, hasUses, hasFlip = true) => `${name} OSRS GE Price${hasUses ? ', Uses' : ''}${hasFlip ? ' & Flip Calculator' : ' & History'}`

const xpWords = (n) => (Number.isInteger(n) ? n.toLocaleString('en-US') : String(Math.round(n * 10) / 10))

/**
 * Plain facts about an item for crawlers and the page: { name, category, uses, lines: [text], links: [{ text, path }], related: [name] }.
 * Every line comes from the data above, so it can only say what the site really tracks.
 */
export function itemPage(name) {
  const f = itemFacts(name)
  const lines = []
  for (const t of f.training) {
    lines.push(`${name} is used to train ${t.skill} from level ${t.level}: ${xpWords(t.xp)} XP ${t.perAction === 1 ? 'each' : `an action using ${t.perAction} of them`}${t.extra.length ? `, with ${t.extra.map((e) => e.name).join(', ')}` : ''}.`)
  }
  for (const r of f.makes) lines.push(`It is made with ${r.inputs.map(([n, q]) => `${q > 1 ? `${q} ` : ''}${n}`).join(' and ')} (${r.method.skill} level ${r.method.minLevel}).`)
  for (const g of f.gathered) lines.push(`It is gathered by ${g.method.name} (${g.method.skill} level ${g.method.minLevel}).`)
  if (f.farm?.role === 'seed') lines.push(`It is a farming seed: plant it at Farming level ${f.farm.crop.level}.`)
  if (f.farm?.role === 'harvest') lines.push(`It is grown from ${f.farm.crop.seed} at Farming level ${f.farm.crop.level}.`)
  const links = [...f.methods.map((m) => ({ text: m.name, path: m.path })), ...f.places.map((p) => ({ text: `${p.spot} (${p.skill} map)`, path: p.path }))]
  return { name, category: f.category?.label || null, uses: f.has && (f.methods.length > 0 || !!f.farm), lines, links, related: f.related }
}

/** Every item the data knows something about, keyed by lower case name (written at build time for the server's crawler pages). */
export function allItemPages() {
  const out = {}
  for (const name of knownItemNames()) {
    const p = itemPage(name)
    if (p.lines.length || p.links.length || p.related.length || p.category) out[name.toLowerCase()] = p
  }
  // Items that only have a category (no data) still get their category in the breadcrumb.
  return out
}
