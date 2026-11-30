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

// Times read off the OSRS Wiki (checked 29 Nov 2026): all herbs take about 80 minutes, a bird house about 50 minutes, and a fruit tree grows
// a fruit every 40 minutes. Other crops differ by how many stages they have, so they are set with a custom timer.
export const TIMER_PRESETS = [
  { id: 'herbs', label: 'Herb patch', minutes: 80, note: 'All herbs, about 80 minutes' },
  { id: 'birdhouses', label: 'Bird houses', minutes: 50, note: 'About 50 minutes' },
  { id: 'fruit', label: 'Fruit tree fruit', minutes: 40, note: 'A new fruit every 40 minutes' },
]
export const MAX_TIMERS = 12
export const MAX_TIMER_MINUTES = 7 * 24 * 60

/** "1 h 20 min", "45 min", "30 s", or "Ready" once the time has passed. `ms` is the time left. */
export function formatLeft(ms) {
  if (!(ms > 0)) return 'Ready'
  const total = Math.ceil(ms / 1000)
  const d = Math.floor(total / 86400)
  const h = Math.floor((total % 86400) / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  if (d) return `${d} d ${h} h`
  if (h) return `${h} h ${String(m).padStart(2, '0')} min`
  if (m) return `${m} min ${String(s).padStart(2, '0')} s`
  return `${s} s`
}

/** A custom time typed as minutes ("90"), "1h30", "1:30" or "2h" -> minutes, or null when it is not one (or is over a week). */
export function parseDuration(text) {
  const raw = String(text ?? '')
    .trim()
    .toLowerCase()
  let minutes = null
  let m
  if ((m = /^(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hours?)\s*(?:(\d{1,2})\s*(?:m|min|mins|minutes?)?)?$/.exec(raw))) minutes = Number(m[1]) * 60 + Number(m[2] || 0)
  else if ((m = /^(\d{1,3}):(\d{2})$/.exec(raw))) minutes = Number(m[1]) * 60 + Number(m[2])
  else if ((m = /^(\d+(?:\.\d+)?)\s*(?:m|min|mins|minutes?)?$/.exec(raw))) minutes = Number(m[1])
  if (minutes == null || !Number.isFinite(minutes)) return null
  minutes = Math.round(minutes)
  return minutes >= 1 && minutes <= MAX_TIMER_MINUTES ? minutes : null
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
  const out = { pins: [], tool: 'xp', timers: [], order: [...TOOL_IDS], hidden: [] }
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
      out.timers.push({ id: t.id, label: String(t.label || 'Timer').slice(0, 40), endsAt: new Date(ends).toISOString() })
      if (out.timers.length >= MAX_TIMERS) break
    }
  }
  return out
}

/** The name to show for a page someone pins: the page title without the site name. */
export function pinLabel(title, path) {
  const t = String(title || '')
    .replace(/\s*[|·-]\s*TickGains\s*$/i, '')
    .trim()
  return (t || path).slice(0, 60)
}
