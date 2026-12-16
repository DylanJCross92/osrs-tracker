import { SKILL_NAMES } from '../services/osrsHiscores.service.js'
import { SyncPayloadError, hashValue } from './runeliteSync.js'

// What the RuneLite plugin does besides syncing quests: saying the player logged out, saying a crop or bird house was started, and proving a
// character is theirs so they can claim its profile. Pure: the database side is services/runelitePlugin.service.js.

/** Who an event from the plugin is about. Throws SyncPayloadError with a message fit to show in the game chat. */
export function accountKeyOf(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new SyncPayloadError('That could not be read.')
  if (body.v !== 1) throw new SyncPayloadError('This version of the TickGains plugin is not supported. Update it and try again.')
  const hash = String(body.accountHash ?? '')
  if (!/^-?\d{1,20}$/.test(hash) || hash === '-1' || hash === '0') throw new SyncPayloadError('That did not say which character it is for.')
  return hashValue(hash)
}

// --- timers -------------------------------------------------------------------------------------------------------------

const MIN = 60
// The Quick tools presets the plugin can start: the same ids, names and lengths as TIMER_PRESETS in src/utils/quickTools.js (a test keeps the two alike).
export const PLUGIN_TIMERS = {
  herbs: { label: 'Herb patch', seconds: 80 * MIN },
  allotment: { label: 'Allotment', seconds: 40 * MIN },
  'allotment-60': { label: 'Allotment (1 hour)', seconds: 60 * MIN },
  'snape-grass': { label: 'Snape grass', seconds: 70 * MIN },
  watermelon: { label: 'Watermelon', seconds: 80 * MIN },
  flowers: { label: 'Flower patch', seconds: 20 * MIN },
  'hops-40': { label: 'Hops (40 min)', seconds: 40 * MIN },
  'hops-50': { label: 'Hops (50 min)', seconds: 50 * MIN },
  'hops-60': { label: 'Hops (1 hour)', seconds: 60 * MIN },
  'hops-70': { label: 'Hops (1 h 10)', seconds: 70 * MIN },
  'hops-80': { label: 'Hops (1 h 20)', seconds: 80 * MIN },
  redberry: { label: 'Redberry bush', seconds: 100 * MIN },
  cadavaberry: { label: 'Cadavaberry bush', seconds: 120 * MIN },
  dwellberry: { label: 'Dwellberry bush', seconds: 140 * MIN },
  jangerberry: { label: 'Jangerberry bush', seconds: 160 * MIN },
  seaweed: { label: 'Giant seaweed', seconds: 40 * MIN },
  cactus: { label: 'Cactus', seconds: 560 * MIN },
  mushroom: { label: 'Bittercap mushroom', seconds: 240 * MIN },
  belladonna: { label: 'Belladonna', seconds: 320 * MIN },
  birdhouses: { label: 'Bird houses', seconds: 50 * MIN },
  oak: { label: 'Oak tree', seconds: 160 * MIN },
  willow: { label: 'Willow tree', seconds: 240 * MIN },
  maple: { label: 'Maple tree', seconds: 320 * MIN },
  yew: { label: 'Yew tree', seconds: 400 * MIN },
  magic: { label: 'Magic tree', seconds: 480 * MIN },
  'fruit-tree': { label: 'Fruit tree', seconds: 960 * MIN },
  calquat: { label: 'Calquat tree', seconds: 1280 * MIN },
  celastrus: { label: 'Celastrus tree', seconds: 800 * MIN },
  hespori: { label: 'Hespori', seconds: 1920 * MIN },
  teak: { label: 'Teak tree', seconds: 4480 * MIN },
  mahogany: { label: 'Mahogany tree', seconds: 5120 * MIN },
  rosewood: { label: 'Rosewood tree', seconds: 5760 * MIN },
  redwood: { label: 'Redwood tree', seconds: 6400 * MIN },
}

// Which timer each seed, sapling or spore starts, by the item's name in game. Kept here and not in the plugin, so a new crop is a site deploy and not a plugin release.
const named = (id, suffix, names) => Object.fromEntries(names.map((n) => [`${n} ${suffix}`, id]))
const ITEM_TIMERS = {
  ...named('herbs', 'seed', ['guam', 'marrentill', 'tarromin', 'harralander', 'ranarr', 'toadflax', 'irit', 'avantoe', 'kwuarm', 'snapdragon', 'huasca', 'cadantine', 'lantadyme', 'dwarf weed', 'torstol']),
  ...named('allotment', 'seed', ['potato', 'onion', 'cabbage', 'tomato']),
  ...named('allotment-60', 'seed', ['sweetcorn', 'strawberry']),
  ...named('snape-grass', 'seed', ['snape grass']),
  ...named('watermelon', 'seed', ['watermelon']),
  ...named('flowers', 'seed', ['marigold', 'rosemary', 'nasturtium', 'woad', 'limpwurt', 'white lily']),
  ...named('hops-40', 'seed', ['barley', 'hammerstone']),
  ...named('hops-50', 'seed', ['asgarnian', 'jute']),
  ...named('hops-60', 'seed', ['yanillian']),
  ...named('hops-70', 'seed', ['krandorian']),
  ...named('hops-80', 'seed', ['wildblood']),
  ...named('redberry', 'seed', ['redberry']),
  ...named('cadavaberry', 'seed', ['cadavaberry']),
  ...named('dwellberry', 'seed', ['dwellberry']),
  ...named('jangerberry', 'seed', ['jangerberry', 'whiteberry', 'poison ivy']),
  ...named('seaweed', 'spore', ['seaweed']),
  ...named('cactus', 'seed', ['cactus']),
  ...named('mushroom', 'spore', ['mushroom']),
  ...named('belladonna', 'seed', ['belladonna']),
  ...named('oak', 'sapling', ['oak']),
  ...named('willow', 'sapling', ['willow']),
  ...named('maple', 'sapling', ['maple']),
  ...named('yew', 'sapling', ['yew']),
  ...named('magic', 'sapling', ['magic']),
  ...named('fruit-tree', 'sapling', ['apple', 'banana', 'orange', 'curry', 'pineapple', 'papaya', 'palm', 'dragonfruit']),
  ...named('calquat', 'sapling', ['calquat']),
  ...named('celastrus', 'sapling', ['celastrus']),
  ...named('hespori', 'seed', ['hespori']),
  ...named('teak', 'sapling', ['teak']),
  ...named('mahogany', 'sapling', ['mahogany', 'camphor', 'ironwood']),
  ...named('rosewood', 'sapling', ['rosewood']),
  ...named('redwood', 'sapling', ['redwood']),
}

/** The timer an event starts, as { id, label, seconds }, or null when it is something we have no timer for. */
export function timerFor(body) {
  const id = body?.type === 'birdhouse' ? 'birdhouses' : body?.type === 'plant' ? ITEM_TIMERS[String(body.item ?? '').toLowerCase().trim()] : null
  return id && Object.hasOwn(PLUGIN_TIMERS, id) ? { id, ...PLUGIN_TIMERS[id] } : null
}

// --- claiming -------------------------------------------------------------------------------------------------------------
// How the proof works. The official hiscores only learn a character's new xp when they log out, so for a while the real player is the only
// one who knows it. The plugin sends that unpublished xp; we check the hiscores do not show it yet, check again two minutes later, and then
// only accept it if the hiscores turn into exactly those numbers. Someone who is not playing the character would have to guess them.

export class ProofError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}

const MAX_SKILL_XP = 200_000_000

/** The xp of every skill as the plugin read it, or a ProofError. */
export function cleanXp(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new ProofError('That did not have your XP in it. Update the TickGains plugin and try again.')
  const byLower = Object.fromEntries(Object.entries(input).map(([k, v]) => [k.toLowerCase(), v]))
  const xp = {}
  for (const skill of SKILL_NAMES) {
    const v = byLower[skill.toLowerCase()]
    if (v === undefined) continue
    if (!Number.isInteger(v) || v < 0 || v > MAX_SKILL_XP) throw new ProofError('That XP could not be read. Try again.')
    xp[skill] = v
  }
  if (Object.keys(xp).length < 20) throw new ProofError('That did not have all your skills in it. Update the TickGains plugin and try again.')
  return xp
}

/** The skills that can be compared: the ones the hiscores actually rank this character in (an unranked skill reads as 0 there). */
export function rankedXp(stats) {
  return Object.fromEntries(Object.entries(stats.skills).filter(([, s]) => s.rank).map(([name, s]) => [name, s.xp]))
}

/**
 * Whether a proof can start: `xp` is what the plugin read, `published` is rankedXp() of the hiscores right now. Returns nothing when it can,
 * and throws a ProofError saying what to do when it cannot.
 */
export function checkCanStart(xp, published) {
  const skills = Object.keys(published)
  if (!skills.length) throw new ProofError('This character is not on the hiscores yet. Claim it with a code on tickgains.com instead.')
  if (skills.some((s) => !(s in xp) || xp[s] < published[s])) throw new ProofError('Your XP does not line up with the hiscores for this name. Make sure you are logged in as the character you want to claim.')
  if (!skills.some((s) => xp[s] > published[s])) throw new ProofError('Get a little XP first (chop a tree, catch a fish), then type ::tickgains claim again.')
}

const same = (skills, a, b) => skills.every((s) => a[s] === b[s])

/**
 * Where an armed proof stands against the hiscores now: 'waiting' while they still show what they showed at the start, 'proved' when they have
 * become exactly the xp that was committed, 'mismatch' when they have changed into anything else.
 */
export function judge({ xp, baseline }, published) {
  const skills = Object.keys(baseline)
  if (same(skills, baseline, published)) return 'waiting'
  return same(skills, xp, published) ? 'proved' : 'mismatch'
}

/** True when the hiscores still show exactly what they showed when the proof started. */
export const unchanged = (baseline, published) => same(Object.keys(baseline), baseline, published)
