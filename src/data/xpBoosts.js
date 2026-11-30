// Gear and perks that raise the XP a skill gives, and what they do to a training method's rate. Every figure was read off the OSRS Wiki
// (Skilling equipment, each outfit's page, Felling axe, Forester's ration, the Achievement Diary rewards; checked 30 Nov 2026).
//
// What the planner does with them: a method's XP an hour is multiplied by the boosts that apply to it (see boostMethod). The player says what
// they have in the planner (an "XP boosts" sheet on each skill); the answers are kept with the quest and gear answers, as `boost:<name>`
// ("I have this"), so they are saved in the browser and the account like those. Diary perks are not asked again: they follow the diary tiers
// ticked in the quest and diary tracker.
//
// Not counted (so nothing is overstated): XP from a round of Wintertodt is not boosted by the Pyromancer outfit, and the share of Wintertodt's XP
// that is is not documented, so the outfit is left out of Wintertodt. Passive XP in another skill (the infernal axe, harpoon and pickaxe), gear
// that only helps catch rates or yields (Guild hunter outfit, magic secateurs, Horn of Plenty) and XP from loot or special events are left out.
import { diaryAnswer, diaryId } from '@/data/diaryIds'

// --- outfits: four pieces and a set bonus, 2.5% in all --------------------------------------------------------------------------------
const PIECES = [
  { slot: 'head', pct: 0.4 },
  { slot: 'body', pct: 0.8 },
  { slot: 'legs', pct: 0.6 },
  { slot: 'boots', pct: 0.2 },
]
export const SET_BONUS_PCT = 0.5
export const FULL_SET_PCT = 2.5

export const OUTFITS = [
  { key: 'lumberjack', skill: 'Woodcutting', name: 'Lumberjack outfit', pieces: ['Lumberjack hat', 'Lumberjack top', 'Lumberjack legs', 'Lumberjack boots'], note: 'The Forestry outfit counts the same. Needs 44 Woodcutting to wear.' },
  { key: 'prospector', skill: 'Mining', name: 'Prospector kit', pieces: ['Prospector helmet', 'Prospector jacket', 'Prospector legs', 'Prospector boots'], note: 'The golden prospector kit counts the same.' },
  { key: 'farmer', skill: 'Farming', name: "Farmer's outfit", pieces: ["Farmer's strawhat", "Farmer's jacket", "Farmer's boro trousers", "Farmer's boots"], note: 'From the Tithe Farm.' },
  { key: 'pyromancer', skill: 'Firemaking', name: 'Pyromancer outfit', pieces: ['Pyromancer hood', 'Pyromancer garb', 'Pyromancer robe', 'Pyromancer boots'], note: 'Not counted at Wintertodt: the XP for finishing a round is not boosted, and the rest is not documented.' },
  { key: 'angler', skill: 'Fishing', name: "Angler's outfit", pieces: ['Angler hat', 'Angler top', 'Angler waders', 'Angler boots'], note: "The spirit angler's outfit counts the same." },
  { key: 'carpenter', skill: 'Construction', name: "Carpenter's outfit", pieces: ["Carpenter's helmet", "Carpenter's shirt", "Carpenter's trousers", "Carpenter's boots"], note: 'From the Mahogany Homes reward shop.' },
]

/** The saved-answer id of one outfit piece ("boost:lumberjack-head"). */
export const pieceId = (key, slot) => `boost:${key}-${slot}`
/** The pieces of an outfit as [{ id, slot, name, pct }]. */
export const piecesOf = (outfit) => PIECES.map((p, i) => ({ id: pieceId(outfit.key, p.slot), slot: p.slot, name: outfit.pieces[i], pct: p.pct }))
export const outfitFor = (skill) => OUTFITS.find((o) => o.skill === skill) || null

/** The XP boost an outfit gives for the pieces worn (ids is the list of answered "I have this" boost ids): pieces added, plus the set bonus for all four. */
export function outfitPct(outfit, ids) {
  const owned = piecesOf(outfit).filter((p) => ids.includes(p.id))
  const sum = owned.reduce((s, p) => s + p.pct, 0)
  return Math.round((sum + (owned.length === PIECES.length ? SET_BONUS_PCT : 0)) * 10) / 10
}

// --- single items ---------------------------------------------------------------------------------------------------------------------

export const FELLING_AXE_ID = 'boost:felling-axe'
export const VARROCK_ARMOUR_ID = 'boost:varrock-armour'
export const MINING_CAPE_ID = 'boost:mining-cape'
export const CELESTIAL_RING_ID = 'boost:celestial-ring'

// Felling axe: 10% more Woodcutting XP with Forester's rations (one ration used per chop), and a 20% chance not to get a log. It stacks
// multiplicatively with the Lumberjack outfit. Works on trees and sulliusceps, so on every Woodcutting method here.
export const FELLING = { xpPct: 10, logChance: 0.2 }

// Extra ore: gear that gives a chance of a second ore with XP for both, so XP (and the ore) rise by that chance. The chances add. Each only works
// on rocks up to a tier: 1 = up to gold (and clay, limestone), 2 = mithril, 3 = adamantite, 4 = anything. The methods below are rock mining
// where a second ore of the same kind comes with the chance (not pay-dirt, gems, or minigame mining).
export const ORE_TIER = { 'mining-early': 1, 'mining-iron': 1, 'mining-guild-iron': 1 }
export const VARROCK_CHANCE = 10
export const CAPE_CHANCE = { pct: 5, maxTier: 3 }
export const RING_CHANCE = { pct: 10, maxTier: 3 }
export const VARROCK_TIERS = ['easy', 'medium', 'hard', 'elite']

/** The Varrock armour tier (1 to 4) someone can wear: the highest Varrock diary tier ticked (ids holds `diary:` ids), at least 1 when they have it. */
export function varrockTier(ids) {
  let tier = 1
  VARROCK_TIERS.forEach((t, i) => {
    if (ids.includes(diaryId('varrock', t))) tier = i + 1
  })
  return tier
}

// --- diary perks: more XP on one method, once the diary tier is done -----------------------------------------------------------------------
export const DIARY_PERKS = [
  { id: diaryId('kandarin', 'medium'), skill: 'Woodcutting', methodIds: ['woodcutting-maple'], pct: 10, label: 'Kandarin Diary (medium)', detail: "10% more XP from maple trees in Seers' Village, on top of the outfit." },
  { id: diaryId('karamja', 'medium'), skill: 'Agility', methodIds: ['agility-brimhaven'], pct: 10, label: 'Karamja Diary (medium)', detail: 'Wear the Karamja gloves 2 for 10% more Agility XP in the Brimhaven Agility Arena.' },
  { id: diaryId('fremennik', 'hard'), skill: 'Agility', methodIds: ['agility-rellekka'], pct: 18, label: 'Fremennik Diary (hard)', detail: 'About 18% more XP from the Rellekka Rooftop Course (and 25% more marks of grace).' },
  { id: diaryId('desert', 'hard'), skill: 'Agility', methodIds: ['agility-pollnivneach'], pct: 14, label: 'Desert Diary (hard)', detail: 'About 14% more XP from the Pollnivneach Rooftop Course (and 25% more marks of grace).' },
]

/** The `diary:` ids the boosts read, so the saved answers can be reduced to the ones that matter. */
const DIARY_IDS = [...new Set([...DIARY_PERKS.map((p) => p.id), ...VARROCK_TIERS.map((t) => diaryId('varrock', t))])]

/**
 * Everything that boosts XP right now, as a sorted list of ids: every "I have this" `boost:` answer, plus the diary tiers (ticked in the tracker,
 * or implied by a higher tier of the same diary) that carry a perk or a Varrock armour tier. `answers` is the saved requirement answers.
 */
export function activeBoostIds(answers = {}) {
  const ids = []
  for (const [id, v] of Object.entries(answers || {})) if (id.startsWith('boost:') && v === 'have') ids.push(id)
  for (const d of DIARY_IDS) if (diaryAnswer(d, answers || {}) === 'have') ids.push(d)
  return ids.sort()
}

// --- what applies to a method ---------------------------------------------------------------------------------------------------------
const NO_OUTFIT = { 'firemaking-wintertodt': 'The Pyromancer outfit does not boost the XP for finishing a round' }

/**
 * The boosts that apply to a method, given the ids from activeBoostIds: { xpMult, gpMult, parts: [{ key, label, pct }] }. `xpMult` scales its XP an
 * hour, `gpMult` its gp an hour (a felling axe loses a fifth of the logs; extra ore is more ore to sell; an outfit changes XP only).
 */
export function methodBoost(method, ids) {
  const parts = []
  let xpMult = 1
  let gpMult = 1
  if (!method || !ids?.length) return { xpMult, gpMult, parts }

  const outfit = outfitFor(method.skill)
  if (outfit && !NO_OUTFIT[method.id]) {
    const pct = outfitPct(outfit, ids)
    if (pct > 0) {
      parts.push({ key: outfit.key, label: outfit.name, pct })
      xpMult *= 1 + pct / 100
    }
  }
  if (method.skill === 'Woodcutting' && ids.includes(FELLING_AXE_ID)) {
    parts.push({ key: 'felling', label: "Felling axe with Forester's rations", pct: FELLING.xpPct })
    xpMult *= 1 + FELLING.xpPct / 100
    gpMult *= 1 - FELLING.logChance
  }
  for (const perk of DIARY_PERKS) {
    if (perk.skill === method.skill && perk.methodIds.includes(method.id) && ids.includes(perk.id)) {
      parts.push({ key: perk.id, label: perk.label, pct: perk.pct })
      xpMult *= 1 + perk.pct / 100
    }
  }
  const tier = ORE_TIER[method.id]
  if (tier != null) {
    let chance = 0
    const names = []
    if (ids.includes(VARROCK_ARMOUR_ID) && tier <= varrockTier(ids)) {
      chance += VARROCK_CHANCE
      names.push('Varrock armour')
    }
    if (ids.includes(MINING_CAPE_ID) && tier <= CAPE_CHANCE.maxTier) {
      chance += CAPE_CHANCE.pct
      names.push('Mining cape')
    }
    if (ids.includes(CELESTIAL_RING_ID) && tier <= RING_CHANCE.maxTier) {
      chance += RING_CHANCE.pct
      names.push('Celestial ring')
    }
    if (chance) {
      parts.push({ key: 'extra-ore', label: `${names.join(', ')}: ${chance}% chance of a second ore`, pct: chance })
      xpMult *= 1 + chance / 100
      gpMult *= 1 + chance / 100
    }
  }
  return { xpMult, gpMult, parts }
}

// Boosted copies are kept, so the same method gives the same object each time (the route compares methods by identity).
const cache = new WeakMap()

/** The method with its XP (and gp) rates adjusted for the boosts that apply, or the method itself when none do. */
export function boostMethod(method, ids) {
  if (!method || !ids?.length) return method
  const key = ids.join('|')
  let byIds = cache.get(method)
  if (!byIds) cache.set(method, (byIds = new Map()))
  if (byIds.has(key)) return byIds.get(key)
  const { xpMult, gpMult, parts } = methodBoost(method, ids)
  let out = method
  if (parts.length) {
    const scale = (v) => Math.round(v * xpMult)
    out = {
      ...method,
      xpPerHour: scale(method.xpPerHour),
      ...(method.rates ? { rates: method.rates.map(([level, xph]) => [level, scale(xph)]) } : {}),
      ...(method.gpPerHour != null ? { gpPerHour: Math.round(method.gpPerHour * gpMult) } : {}),
      // Where gp follows from the base method (see methodPricing.gpPerHourAt), with the loot changes of the boosts.
      boost: { base: method, xpMult, gpMult, pct: Math.round((xpMult - 1) * 1000) / 10, parts },
    }
  }
  byIds.set(key, out)
  return out
}

/** What a skill has to choose from, for the sheet: its outfit, single items and diary perks (each says whether it is on right now). */
export function boostsForSkill(skill, ids = []) {
  const outfit = outfitFor(skill)
  const items = []
  if (skill === 'Woodcutting') items.push({ id: FELLING_AXE_ID, name: "Felling axe with Forester's rations", pct: FELLING.xpPct, detail: '10% more XP. A 20% chance to get no log, so a fifth less gp from logs, and one ration used for every chop.' })
  if (skill === 'Mining') {
    items.push({ id: VARROCK_ARMOUR_ID, name: 'Varrock armour', detail: `10% chance of a second ore (XP for both), on rocks up to a level set by your Varrock Diary tier (now tier ${varrockTier(ids)}). Copper, tin and iron count at every tier.` })
    items.push({ id: MINING_CAPE_ID, name: 'Mining cape', detail: '5% chance of a second ore, up to adamantite. Adds to the Varrock armour.' })
    items.push({ id: CELESTIAL_RING_ID, name: 'Celestial ring (charged)', detail: '10% chance of a second ore, up to adamantite. Adds to the others.' })
  }
  const perks = DIARY_PERKS.filter((p) => p.skill === skill).map((p) => ({ ...p, on: ids.includes(p.id) }))
  return { outfit, items, perks, any: !!outfit || items.length > 0 || perks.length > 0 }
}

/** Skills with something here, for the planner to know where to offer the sheet. */
export const BOOST_SKILLS = [...new Set([...OUTFITS.map((o) => o.skill), 'Mining', 'Woodcutting', ...DIARY_PERKS.map((p) => p.skill)])]
