// The maths and the saved state behind the Quick tools panel (components/tools/). Pure functions, so they are easy to test.
import { MAX_VIRTUAL_LEVEL, levelAtXp, xpAtLevel } from '@/utils/xpLevels'
import { combatLevel } from '@/utils/combat'

export const MAX_XP = 200_000_000

// The tools, in their default order. `label` is the name on the bar, `icon` the drawing for it (stroke paths, 24 x 24).
export const TOOLS = [
  { id: 'xp', label: 'XP table', icon: ['M4 20h16', 'M6 20v-8', 'M11 20V6', 'M16 20V9'] },
  { id: 'combat', label: 'Combat', icon: ['M14.5 17.5L3 6V3h3l11.5 11.5', 'M13 19l6-6', 'M16 16l4 4', 'M19 21l2-2'] },
  { id: 'prices', label: 'Prices', icon: ['M12 3a9 9 0 100 18 9 9 0 000-18z', 'M14.8 9.2C14.3 8.4 13.3 8 12 8c-1.7 0-2.8.8-2.8 2s1 1.7 2.8 2c1.8.3 2.8.8 2.8 2s-1.1 2-2.8 2c-1.4 0-2.4-.5-2.9-1.4', 'M12 6.5V8m0 8v1.5'] },
  { id: 'quests', label: 'Quests', icon: ['M5 4a2 2 0 012-2h11v16H7a2 2 0 00-2 2z', 'M5 20a2 2 0 002 2h12', 'M10 7h5'] },
  { id: 'timers', label: 'Timers', icon: ['M12 3a9 9 0 100 18 9 9 0 000-18z', 'M12 7v5l3 2'] },
  { id: 'players', label: 'Players', icon: ['M16 20v-1.5a3.5 3.5 0 00-3.5-3.5h-5A3.5 3.5 0 004 18.5V20', 'M10 12a3.2 3.2 0 100-6.4 3.2 3.2 0 000 6.4z', 'M20 20v-1.4a3.5 3.5 0 00-2.5-3.3M15.5 5.8a3.2 3.2 0 010 6'] },
  { id: 'pinned', label: 'Pinned', icon: ['M12 17v5', 'M9 3h6l-1 6 3 3v2H7v-2l3-3z'] },
]
export const TOOL_IDS = TOOLS.map((t) => t.id)

// --- reading what someone typed ---------------------------------------------------------------------------------------

/** "13,034,431", "13 034 431", "13m", "1.2M", "250k" -> a whole number, or null when it is not one. */
export function parseAmount(text) {
  const raw = String(text ?? '')
    .trim()
    .toLowerCase()
    .replace(/[,\s_]/g, '')
  const m = /^(\d+(?:\.\d+)?)([kmb]?)$/.exec(raw)
  if (!m) return null
  const mult = { '': 1, k: 1e3, m: 1e6, b: 1e9 }[m[2]]
  const n = Math.round(Number(m[1]) * mult)
  return Number.isFinite(n) ? n : null
}

/** A level typed in a box: a whole number from 1 to `max` (126 is the highest virtual level), else null. */
export function parseLevel(text, max = MAX_VIRTUAL_LEVEL) {
  const raw = String(text ?? '').trim()
  if (!/^\d{1,3}$/.test(raw)) return null
  const n = Number(raw)
  return n >= 1 && n <= max ? n : null
}

// --- the XP table ------------------------------------------------------------------------------------------------------

/** What a level takes: its XP, the next level's XP, and the gap to it (null at the top). */
export function levelInfo(level) {
  const l = Math.min(Math.max(Math.floor(level), 1), MAX_VIRTUAL_LEVEL)
  const xp = xpAtLevel(l)
  const nextXp = l < MAX_VIRTUAL_LEVEL ? xpAtLevel(l + 1) : null
  return { level: l, xp, nextXp, toNext: nextXp == null ? null : nextXp - xp }
}

/** What an amount of XP is: its level (virtual levels up to 126 count), the XP for the next one and how far through this level it is. */
export function xpInfo(xp) {
  const clamped = Math.min(Math.max(Math.floor(xp), 0), MAX_XP)
  const level = levelAtXp(clamped, true)
  const here = xpAtLevel(level)
  const nextXp = level < MAX_VIRTUAL_LEVEL ? xpAtLevel(level + 1) : null
  return {
    xp: clamped,
    level,
    nextXp,
    toNext: nextXp == null ? null : nextXp - clamped,
    progress: nextXp == null ? 1 : (clamped - here) / (nextXp - here),
  }
}

/** The XP between two levels, whichever order they are given in. */
export function xpBetween(a, b) {
  const from = Math.min(a, b)
  const to = Math.max(a, b)
  return { from, to, xp: xpAtLevel(to) - xpAtLevel(from) }
}

// Levels worth having to hand in the reference list.
export const REFERENCE_LEVELS = [50, 60, 70, 80, 85, 90, 92, 99]

// --- combat level ------------------------------------------------------------------------------------------------------

export const COMBAT_SKILLS = ['Attack', 'Strength', 'Defence', 'Hitpoints', 'Ranged', 'Prayer', 'Magic']
export const COMBAT_DEFAULTS = { Attack: 1, Strength: 1, Defence: 1, Hitpoints: 10, Ranged: 1, Prayer: 1, Magic: 1 }

/** The strongest of the three combat styles, the way the game decides which one counts: 'melee', 'ranged' or 'magic'. */
export function combatStyle(levels) {
  const l = (s, d = 1) => levels[s] ?? d
  const melee = 0.325 * (l('Attack') + l('Strength'))
  const ranged = 0.325 * Math.floor(l('Ranged') * 1.5)
  const magic = 0.325 * Math.floor(l('Magic') * 1.5)
  if (melee >= ranged && melee >= magic) return 'melee'
  return ranged >= magic ? 'ranged' : 'magic'
}

/** The skills that can raise this account's combat level: Defence, Hitpoints and Prayer always, plus the ones of its strongest style. */
export function combatSkillsFor(levels) {
  const style = combatStyle(levels)
  const styleSkills = { melee: ['Attack', 'Strength'], ranged: ['Ranged'], magic: ['Magic'] }[style]
  return COMBAT_SKILLS.filter((s) => styleSkills.includes(s) || ['Defence', 'Hitpoints', 'Prayer'].includes(s))
}

/**
 * What it takes to reach the next combat level: for each skill that matters (see combatSkillsFor), how many more levels of just that skill do
 * it, the fewest first. Prayer counts: it adds to combat in steps, one point of combat for every two Prayer levels, so it often needs more
 * levels than the others but is always an option. A skill that cannot get there on its own by level 99 is left out.
 * Returns { level, next, options: [{ skill, add }] }, or next null at the top.
 */
export function nextCombat(levels) {
  const level = combatLevel(levels)
  if (level >= 126) return { level, next: null, options: [] }
  const options = []
  for (const skill of combatSkillsFor(levels)) {
    const have = levels[skill] ?? COMBAT_DEFAULTS[skill]
    for (let add = 1; have + add <= 99; add++) {
      if (combatLevel({ ...levels, [skill]: have + add }) > level) {
        options.push({ skill, add })
        break
      }
    }
  }
  options.sort((a, b) => a.add - b.add || COMBAT_SKILLS.indexOf(a.skill) - COMBAT_SKILLS.indexOf(b.skill))
  return { level, next: level + 1, options }
}

// --- the settings list: where a dragged tool lands ---------------------------------------------------------------------

/** The place a tool dragged `offset` pixels from row `from` lands in a list of `count` rows that are each `height` pixels tall. */
export function dropIndex({ count, height, from, offset }) {
  if (!(count > 0) || !(height > 0)) return from
  return Math.min(Math.max(from + Math.round(offset / height), 0), count - 1)
}

// --- timers ------------------------------------------------------------------------------------------------------------

// Times read off the OSRS Wiki (checked 29 Nov 2026). Crops: the growth stages times their length (a herb patch about 80 minutes in all; tree patches
// 40 minutes a stage; fruit trees 160 a stage and then a fruit every 40 minutes). The sums for hops, bushes, cactus and the hardwoods are the
// wiki's stage count times its stage length. Potions and spells: the duration or cooldown the wiki states for each. The spirit tree is left out
// because the wiki gives two different times for it.
const MIN = 60
const HR = 3600
export const TIMER_GROUPS = [
  { id: 'farming', label: 'Farming patches' },
  { id: 'trees', label: 'Trees and long grows' },
  { id: 'combat', label: 'Combat' },
  { id: 'resets', label: 'Resets' },
]
export const TIMER_PRESETS = [
  { id: 'herbs', group: 'farming', label: 'Herb patch', seconds: 80 * MIN, note: 'All herbs' },
  { id: 'allotment', group: 'farming', label: 'Allotment', seconds: 40 * MIN, note: 'Potato, onion, cabbage, tomato' },
  { id: 'allotment-60', group: 'farming', label: 'Allotment (1 hour)', seconds: 60 * MIN, note: 'Sweetcorn, strawberry' },
  { id: 'snape-grass', group: 'farming', label: 'Snape grass', seconds: 70 * MIN, note: 'Allotment' },
  { id: 'watermelon', group: 'farming', label: 'Watermelon', seconds: 80 * MIN, note: 'Allotment' },
  { id: 'flowers', group: 'farming', label: 'Flower patch', seconds: 20 * MIN, note: 'Marigold, rosemary, limpwurt and the others' },
  { id: 'hops-40', group: 'farming', label: 'Hops (40 min)', seconds: 40 * MIN, note: 'Barley, hammerstone' },
  { id: 'hops-50', group: 'farming', label: 'Hops (50 min)', seconds: 50 * MIN, note: 'Asgarnian, jute' },
  { id: 'hops-60', group: 'farming', label: 'Hops (1 hour)', seconds: 60 * MIN, note: 'Yanillian' },
  { id: 'hops-70', group: 'farming', label: 'Hops (1 h 10)', seconds: 70 * MIN, note: 'Krandorian' },
  { id: 'hops-80', group: 'farming', label: 'Hops (1 h 20)', seconds: 80 * MIN, note: 'Wildblood' },
  { id: 'redberry', group: 'farming', label: 'Redberry bush', seconds: 100 * MIN },
  { id: 'cadavaberry', group: 'farming', label: 'Cadavaberry bush', seconds: 120 * MIN },
  { id: 'dwellberry', group: 'farming', label: 'Dwellberry bush', seconds: 140 * MIN },
  { id: 'jangerberry', group: 'farming', label: 'Jangerberry bush', seconds: 160 * MIN, note: 'Also whiteberry and poison ivy' },
  { id: 'seaweed', group: 'farming', label: 'Giant seaweed', seconds: 40 * MIN },
  { id: 'cactus', group: 'farming', label: 'Cactus', seconds: 560 * MIN },
  { id: 'mushroom', group: 'farming', label: 'Bittercap mushroom', seconds: 240 * MIN },
  { id: 'belladonna', group: 'farming', label: 'Belladonna', seconds: 320 * MIN },
  { id: 'birdhouses', group: 'farming', label: 'Bird houses', seconds: 50 * MIN, note: 'Filled in about 50 minutes' },

  { id: 'oak', group: 'trees', label: 'Oak tree', seconds: 160 * MIN },
  { id: 'willow', group: 'trees', label: 'Willow tree', seconds: 240 * MIN },
  { id: 'maple', group: 'trees', label: 'Maple tree', seconds: 320 * MIN },
  { id: 'yew', group: 'trees', label: 'Yew tree', seconds: 400 * MIN },
  { id: 'magic', group: 'trees', label: 'Magic tree', seconds: 480 * MIN },
  { id: 'fruit-tree', group: 'trees', label: 'Fruit tree', seconds: 960 * MIN, note: 'Apple, banana, orange, curry, pineapple, papaya, palm, dragonfruit' },
  { id: 'fruit', group: 'trees', label: 'Fruit tree fruit', seconds: 40 * MIN, note: 'A new fruit every 40 minutes' },
  { id: 'calquat', group: 'trees', label: 'Calquat tree', seconds: 1280 * MIN },
  { id: 'celastrus', group: 'trees', label: 'Celastrus tree', seconds: 800 * MIN },
  { id: 'hespori', group: 'trees', label: 'Hespori', seconds: 1920 * MIN },
  { id: 'teak', group: 'trees', label: 'Teak tree', seconds: 4480 * MIN },
  { id: 'mahogany', group: 'trees', label: 'Mahogany tree', seconds: 5120 * MIN, note: 'Camphor and ironwood too' },
  { id: 'rosewood', group: 'trees', label: 'Rosewood tree', seconds: 5760 * MIN },
  { id: 'redwood', group: 'trees', label: 'Redwood tree', seconds: 6400 * MIN },

  { id: 'antifire', group: 'combat', label: 'Antifire potion', seconds: 6 * MIN, note: 'With an anti-dragon shield' },
  { id: 'extended-antifire', group: 'combat', label: 'Extended antifire', seconds: 12 * MIN, note: 'Each dose' },
  { id: 'super-antifire', group: 'combat', label: 'Super antifire', seconds: 3 * MIN },
  { id: 'extended-super-antifire', group: 'combat', label: 'Extended super antifire', seconds: 6 * MIN, note: 'Each dose' },
  { id: 'stamina', group: 'combat', label: 'Stamina potion', seconds: 2 * MIN },
  { id: 'divine-super-combat', group: 'combat', label: 'Divine super combat', seconds: 5 * MIN },
  { id: 'saturated-heart', group: 'combat', label: 'Saturated heart', seconds: 5 * MIN, note: 'Boost and cooldown' },
  { id: 'imbued-heart', group: 'combat', label: 'Imbued heart', seconds: 7 * MIN, note: 'Cooldown' },
  { id: 'vengeance', group: 'combat', label: 'Vengeance', seconds: 30, note: 'Cooldown' },
  { id: 'charge', group: 'combat', label: 'Charge', seconds: 7 * MIN, note: 'How long it lasts' },

  // Counts down to the next 00:00 UTC (the time is worked out when it is started)
  { id: 'daily-reset', group: 'resets', label: 'Daily reset', seconds: null, until: 'daily-reset', note: '00:00 UTC' },
]
/** Seconds from `now` (ms) to the next 00:00 UTC. */
export function secondsToDailyReset(now = Date.now()) {
  const d = new Date(now)
  const next = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1)
  return Math.max(1, Math.ceil((next - now) / 1000))
}
/** How long a preset runs: its own length, or (for the daily reset) the time left today. */
export const presetSeconds = (p, now = Date.now()) => (p.until === 'daily-reset' ? secondsToDailyReset(now) : p.seconds)
export const MAX_TIMERS = 12

// The one-time "new" note beside the Tools button: shown once to a visitor (once to a whole account, since the seen mark rides with the
// account's synced data) until five days after launch, then to nobody.
export const ANNOUNCE_ID = 'announce-quick-tools'
export const ANNOUNCE_UNTIL = Date.parse('2026-12-04T00:00:00Z')
export const announceOpen = (now = Date.now()) => now < ANNOUNCE_UNTIL
export const MAX_RECENT = 6
export const MAX_TIMER_MINUTES = 7 * 24 * 60

// The time left on a timer never shows seconds until less than two minutes remain: before that, whole minutes (rounded up, so it never reads
// as nothing left while there is still time). In the last two minutes it counts the seconds.
const SECONDS_BELOW = 120
const pad2 = (n) => String(n).padStart(2, '0')

/** "1 h 20 min", "45 min", then in the last two minutes "1 min 45 s" and "30 s", or "Ready" once the time has passed. `ms` is the time left. */
export function formatLeft(ms) {
  if (!(ms > 0)) return 'Ready'
  const total = Math.ceil(ms / 1000)
  if (total < SECONDS_BELOW) return total >= 60 ? `1 min ${pad2(total - 60)} s` : `${total} s`
  const mins = Math.ceil(total / 60)
  const d = Math.floor(mins / 1440)
  const h = Math.floor((mins % 1440) / 60)
  const m = mins % 60
  if (d) return `${d} d ${h} h`
  if (h) return `${h} h ${pad2(m)} min`
  return `${m} min`
}

/** The time left on the chip beside the Tools button: "1 h 29 min", "12 min", then "1:45" and "0:45" in the last two minutes. */
export function clockLeft(ms) {
  if (!(ms > 0)) return '0:00'
  const total = Math.ceil(ms / 1000)
  if (total < SECONDS_BELOW) return `${Math.floor(total / 60)}:${pad2(total % 60)}`
  return formatLeft(ms)
}

/** The shortest way to say how long is left, for the Timers icon: "2d 3h", "1h 29m", "12m", then "1:45" and "0:45" in the last two minutes. */
export function shortLeft(ms) {
  if (!(ms > 0)) return '0:00'
  const total = Math.ceil(ms / 1000)
  if (total < SECONDS_BELOW) return `${Math.floor(total / 60)}:${pad2(total % 60)}`
  const mins = Math.ceil(total / 60)
  if (mins >= 1440) return `${Math.floor(mins / 1440)}d ${Math.floor((mins % 1440) / 60)}h`
  if (mins >= 60) return `${Math.floor(mins / 60)}h ${mins % 60}m`
  return `${mins}m`
}

/** How long a timer is, without the trailing zeros: "40 min", "1 h 20 min", "5 min 30 s", "30 s", "4 d 10 h". Seconds is the length. */
export function formatLength(seconds) {
  const total = Math.max(0, Math.round(seconds))
  const parts = [[Math.floor(total / 86400), 'd'], [Math.floor((total % 86400) / 3600), 'h'], [Math.floor((total % 3600) / 60), 'min'], [total % 60, 's']]
  return parts.filter(([n]) => n > 0).slice(0, 2).map(([n, u]) => `${n} ${u}`).join(' ') || '0 s'
}

/**
 * A custom time typed in: "90" (minutes), "45m", "5m 30s", "90s", "1h30", "1h 30m 15s", "2d", "1:30" (hours and minutes) or "1:30:15" -> seconds, or null when
 * it is not one (or is under a second or over a week).
 */
export function parseSeconds(text) {
  const raw = String(text ?? '')
    .trim()
    .toLowerCase()
  let seconds = null
  let m
  if ((m = /^(\d{1,3}):(\d{2})(?::(\d{2}))?$/.exec(raw))) seconds = Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3] || 0)
  else if (
    raw &&
    (m = /^(?:(\d+(?:\.\d+)?)(?![\d.])\s*(?:d|day|days))?\s*(?:(\d+(?:\.\d+)?)(?![\d.])\s*(?:h|hr|hrs|hour|hours))?\s*(?:(\d+(?:\.\d+)?)(?![\d.])\s*(?:m|min|mins|minute|minutes)?)?\s*(?:(\d+(?:\.\d+)?)(?![\d.])\s*(?:s|sec|secs|second|seconds))?$/.exec(raw))
  ) {
    if (m[1] == null && m[2] == null && m[3] == null && m[4] == null) return null
    seconds = Number(m[1] || 0) * 86400 + Number(m[2] || 0) * 3600 + Number(m[3] || 0) * 60 + Number(m[4] || 0)
  }
  if (seconds == null || !Number.isFinite(seconds)) return null
  seconds = Math.round(seconds)
  return seconds >= 1 && seconds <= MAX_TIMER_MINUTES * 60 ? seconds : null
}

// --- saved state -------------------------------------------------------------------------------------------------------

export const MAX_PINS = 12
const PIN_PATH = /^\/[A-Za-z0-9\-._~%/?=&+#]{0,198}$/

/**
 * Cleans the saved state of the panel: { pins: [{ path, label }], tool, timers: [{ id, label, endsAt }], order: [tool ids], hidden: [tool ids] }.
 * `order` always holds every tool once (the ones left out of what was saved go to the end), `hidden` is never all of them, and `tool` is
 * one that is shown. Anything odd is dropped.
 */
export function cleanTools(raw) {
  const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}
  const out = { pins: [], tool: 'xp', timers: [], recent: [], gone: {}, order: [...TOOL_IDS], hidden: [] }
  const ids = (list) => (Array.isArray(list) ? [...new Set(list.filter((id) => TOOL_IDS.includes(id)))] : [])
  const order = ids(obj.order)
  out.order = [...order, ...TOOL_IDS.filter((id) => !order.includes(id))]
  out.hidden = ids(obj.hidden)
  // At least one tool stays shown: if everything was hidden, the first one comes back.
  if (out.hidden.length >= TOOL_IDS.length) out.hidden = out.hidden.filter((id) => id !== out.order[0])
  const shown = out.order.filter((id) => !out.hidden.includes(id))
  out.tool = TOOL_IDS.includes(obj.tool) && shown.includes(obj.tool) ? obj.tool : shown[0]
  if (Array.isArray(obj.pins)) {
    const seen = new Set()
    for (const p of obj.pins) {
      if (!p || typeof p.path !== 'string' || !PIN_PATH.test(p.path) || p.path.startsWith('//') || seen.has(p.path)) continue
      seen.add(p.path)
      out.pins.push({ path: p.path, label: String(p.label || p.path).slice(0, 60) })
      if (out.pins.length >= MAX_PINS) break
    }
  }
  if (Array.isArray(obj.timers)) {
    for (const t of obj.timers) {
      const ends = new Date(t?.endsAt).getTime()
      if (!t || typeof t.id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(t.id) || !Number.isFinite(ends)) continue
      const started = new Date(t.startedAt).getTime()
      out.timers.push({ id: t.id, label: String(t.label || 'Timer').slice(0, 40), endsAt: new Date(ends).toISOString(), ...(Number.isFinite(started) ? { startedAt: new Date(started).toISOString() } : {}) })
      if (out.timers.length >= MAX_TIMERS) break
    }
  }
  // The timers started by hand lately, newest first, to start again in one tap: { label, seconds } (an older save held whole minutes).
  if (Array.isArray(obj.recent)) {
    const seen = new Set()
    for (const r of obj.recent) {
      const seconds = Math.round(Number(r?.seconds ?? Number(r?.minutes) * 60))
      if (!r || !Number.isFinite(seconds) || seconds < 1 || seconds > MAX_TIMER_MINUTES * 60) continue
      const label = String(r.label || 'Timer').slice(0, 40)
      const key = `${label}|${seconds}`
      if (seen.has(key)) continue
      seen.add(key)
      out.recent.push({ label, seconds })
      if (out.recent.length >= MAX_RECENT) break
    }
  }
  // Timers taken off, id -> when, so a timer removed on one device is not brought back by another that still has it.
  if (obj.gone && typeof obj.gone === 'object' && !Array.isArray(obj.gone)) {
    for (const [id, at] of Object.entries(obj.gone)) {
      const when = new Date(at).getTime()
      if (/^[a-z0-9-]{1,40}$/.test(id) && Number.isFinite(when) && Object.keys(out.gone).length < MAX_GONE) out.gone[id] = new Date(when).toISOString()
    }
  }
  return out
}

export const MAX_GONE = 40
export const GONE_KEEP_MS = 8 * 86_400_000

/**
 * Brings two copies of the tools together without losing a timer started on another device: timers are joined by id (the one started last wins),
 * a removal beats a timer started before it, and the recent timers are joined. The other settings (pins, tool, order, hidden) come from `b` when
 * `preferB`, else from `a`. The server has the same rules (mergeTools in server/src/utils/userData.js; a test keeps the two alike).
 */
export function mergeTools(a, b, { preferB = false, now = Date.now() } = {}) {
  const A = cleanTools(a)
  const B = cleanTools(b)
  const gone = {}
  for (const g of [A.gone, B.gone]) for (const [id, at] of Object.entries(g)) if (!gone[id] || at > gone[id]) gone[id] = at
  for (const [id, at] of Object.entries(gone)) if (now - Date.parse(at) > GONE_KEEP_MS) delete gone[id]
  const byId = new Map()
  for (const t of [...A.timers, ...B.timers]) {
    const have = byId.get(t.id)
    const s = t.startedAt || ''
    const hs = have?.startedAt || ''
    if (!have || s > hs || (s === hs && t.endsAt > have.endsAt)) byId.set(t.id, t)
  }
  const timers = [...byId.values()].filter((t) => !(gone[t.id] && gone[t.id] >= (t.startedAt || '')))
  const seen = new Set()
  const recent = []
  for (const r of [...(preferB ? B.recent : A.recent), ...(preferB ? A.recent : B.recent)]) {
    const key = `${r.label}|${r.seconds}`
    if (!seen.has(key)) {
      seen.add(key)
      recent.push(r)
    }
  }
  return cleanTools({ ...(preferB ? B : A), timers, recent, gone })
}

/** The id a recent timer runs under, so starting it again restarts it instead of adding a second: "r-oak-5400". */
export function recentTimerId(label, seconds) {
  const slug = String(label).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 28).replace(/-+$/, '')
  return `r-${slug || 'timer'}-${seconds}`.slice(0, 40)
}

/** The name to show for a page someone pins: the page title without the site name. */
export function pinLabel(title, path) {
  const t = String(title || '')
    .replace(/\s*[|·-]\s*TickGains\s*$/i, '')
    .trim()
  return (t || path).slice(0, 60)
}
