import { SKILL_NAMES } from '../services/osrsHiscores.service.js'

// What an account may keep from the browser, and how big it may be. The server keeps only these keys, in this shape,
// so the data column cannot be used to store arbitrary files. Each key is { value, updatedAt } where updatedAt is an
// ISO time the browser sets when that key last changed (used to decide which side is newer).
export const MAX_PLANS = 50
export const MAX_PLAN_BYTES = 20_000
export const MAX_PLANNER_BYTES = 60_000
export const MAX_RECENTS = 10
export const MAX_SET = 200
export const MAX_WATCH = 100
export const MAX_GE_ALERTS = 50
export const MAX_CUSTOM_METHODS = 40
const NAME_RE = /^[A-Za-z0-9 _-]{1,12}$/
const ID_RE = /^[\w-]{1,40}$/

const bytes = (v) => Buffer.byteLength(JSON.stringify(v), 'utf8')
const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v)
const stamp = (v) => {
  const t = typeof v === 'string' ? Date.parse(v) : NaN
  return Number.isFinite(t) ? new Date(t).toISOString() : new Date(0).toISOString()
}

function cleanPlans(list) {
  if (!Array.isArray(list)) return null
  const plans = []
  for (const p of list) {
    if (!isObj(p) || typeof p.id !== 'string' || !ID_RE.test(p.id) || typeof p.name !== 'string') continue
    if (bytes(p) > MAX_PLAN_BYTES) continue
    plans.push({ ...p, name: p.name.slice(0, 60), updatedAt: stamp(p.updatedAt) })
  }
  return plans.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, MAX_PLANS)
}

function cleanRecents(list) {
  if (!Array.isArray(list)) return null
  const out = []
  const seen = new Set()
  for (const r of list) {
    if (!isObj(r) || typeof r.username !== 'string' || !NAME_RE.test(r.username) || seen.has(r.username.toLowerCase())) continue
    seen.add(r.username.toLowerCase())
    out.push({ username: r.username, displayName: typeof r.displayName === 'string' && NAME_RE.test(r.displayName) ? r.displayName : r.username })
    if (out.length >= MAX_RECENTS) break
  }
  return out
}

// Answers to "do you have this quest, item or unlock?", keyed by requirement id ("quest:monkey-madness-ii").
export const MAX_REQUIREMENTS = 4000
function cleanRequirements(map) {
  if (!isObj(map)) return null
  const out = {}
  for (const [id, v] of Object.entries(map)) {
    if (!/^[a-z]+:[a-z0-9:'-]{1,80}$/.test(id) || !['have', 'missing', 'unknown'].includes(v)) continue
    out[id] = v
    if (Object.keys(out).length >= MAX_REQUIREMENTS) break
  }
  return out
}

function cleanSet(list) {
  if (!Array.isArray(list)) return null
  return [...new Set(list.filter((v) => typeof v === 'string' && v.length > 0 && v.length <= 80))].slice(-MAX_SET)
}

// The answers to the Smart Planner's questions (see utils/smartPlanner.js): a small fixed set of choices, nothing free-form.
const PLANNER_GOALS = ['skills', 'money', 'combat', 'quests', 'afk', 'hardcore', 'items']
const PLANNER_GP = ['low', 'some', 'good', 'rich']
const PLANNER_EXPERIENCE = ['new', 'returning', 'veteran']
// The kinds of account (see src/data/builds.js): a fixed list, nothing free-form.
const PLANNER_BUILDS = ['main', 'skiller', 'pure', 'zerker']
const PLANNER_IRON_KINDS = ['standard', 'hardcore', 'ultimate', 'group']
const PLANNER_WORLDS = ['normal', 'hardcore']
function cleanPlannerProfile(v) {
  if (!isObj(v)) return null
  const out = {}
  if (typeof v.members === 'boolean') out.members = v.members
  if (typeof v.iron === 'boolean') out.iron = v.iron
  if (PLANNER_GOALS.includes(v.goal)) out.goal = v.goal
  if (Number.isFinite(Number(v.hours))) out.hours = Math.min(24, Math.max(0.5, Math.round(Number(v.hours) * 2) / 2))
  if (PLANNER_GP.includes(v.gp)) out.gp = v.gp
  if (Number.isFinite(Number(v.moneyGoal)) && Number(v.moneyGoal) >= 1_000_000) out.moneyGoal = Math.min(Math.round(Number(v.moneyGoal)), 100_000_000_000)
  if (PLANNER_BUILDS.includes(v.build)) out.build = v.build
  if (PLANNER_IRON_KINDS.includes(v.ironKind)) out.ironKind = v.ironKind
  if (PLANNER_WORLDS.includes(v.world)) out.world = v.world
  if (PLANNER_EXPERIENCE.includes(v.experience)) out.experience = v.experience
  if (typeof v.iron === 'boolean') out.iron = v.iron
  return out
}

// Planner preferences: the hours a day the person plays (a half hour step, 0.5 to 24), whether they are free-to-play or a member, and whether they
// are an ironman. These are the defaults for new plans; `profiles` keeps the same three settings for each RuneScape profile the account owns, by
// lower-case name, so an ironman alt and a main can differ.
const MAX_PREF_PROFILES = 20
const PROFILE_KEY = /^[a-z0-9 _-]{1,12}$/
function cleanAccountType(v) {
  if (!isObj(v)) return null
  const out = {}
  if (Number.isFinite(Number(v.hours))) out.hours = Math.min(24, Math.max(0.5, Math.round(Number(v.hours) * 2) / 2))
  if (typeof v.members === 'boolean') out.members = v.members
  if (typeof v.iron === 'boolean') out.iron = v.iron
  if (PLANNER_BUILDS.includes(v.build)) out.build = v.build
  if (PLANNER_IRON_KINDS.includes(v.ironKind)) out.ironKind = v.ironKind
  if (PLANNER_WORLDS.includes(v.world)) out.world = v.world
  return out
}
function cleanPlannerPrefs(v) {
  const out = cleanAccountType(v)
  if (!out) return null
  if (isObj(v.profiles)) {
    const profiles = {}
    for (const [name, settings] of Object.entries(v.profiles).slice(0, MAX_PREF_PROFILES)) {
      const key = String(name).toLowerCase()
      const clean = PROFILE_KEY.test(key) ? cleanAccountType(settings) : null
      if (clean && Object.keys(clean).length) profiles[key] = clean
    }
    if (Object.keys(profiles).length) out.profiles = profiles
  }
  // The quest tracker's Quick set-up was dismissed for good.
  if (v.trackerSetupHidden === true) out.trackerSetupHidden = true
  return out
}

// The Grand Exchange items someone watches, as item addresses ("dragon-bones"), in the order they were added.
function cleanWatch(list) {
  if (!Array.isArray(list)) return null
  return [...new Set(list.filter((v) => typeof v === 'string' && /^[a-z0-9-]{1,120}$/.test(v)))].slice(0, MAX_WATCH)
}

// Items someone is going after (the item goals page): { id, addedAt, gotAt, startKc, kills }. `id` is a key from src/data/itemGoals.js, so only the
// shape is checked here. At most 60, one per item.
export const MAX_ITEM_GOALS = 60
const ITEM_GOAL_ID = /^[a-z0-9-]{1,60}$/
const isoOrNull = (v) => (typeof v === 'string' && Number.isFinite(Date.parse(v)) ? new Date(v).toISOString() : null)
const countOrNull = (v) => (Number.isFinite(Number(v)) && v !== null && v !== '' && Number(v) >= 0 ? Math.min(Math.floor(Number(v)), 10_000_000) : null)
export function cleanItemGoals(list) {
  if (!Array.isArray(list)) return null
  const seen = new Set()
  const out = []
  for (const g of list) {
    if (!isObj(g) || typeof g.id !== 'string' || !ITEM_GOAL_ID.test(g.id) || seen.has(g.id)) continue
    seen.add(g.id)
    out.push({ id: g.id, addedAt: isoOrNull(g.addedAt), gotAt: isoOrNull(g.gotAt), startKc: countOrNull(g.startKc), kills: countOrNull(g.kills), ...(countOrNull(g.pace) ? { pace: countOrNull(g.pace) } : {}), ...(g.hidden === true ? { hidden: true } : {}) })
    if (out.length >= MAX_ITEM_GOALS) break
  }
  return out
}

// The player's own training methods (src/utils/customMethods.js): { id, skill, name, xpPerHour, gpPerHour, addedAt }. A skill name, a short safe name, xp an hour
// from 1 to 10 million and a gp an hour (negative for a cost) or null. One per name in a skill, at most MAX_CUSTOM_METHODS.
const CUSTOM_ID = /^[A-Za-z0-9_-]{1,24}$/
export function cleanCustomMethods(list) {
  if (!Array.isArray(list)) return null
  const out = []
  for (const m of list) {
    if (!isObj(m) || typeof m.id !== 'string' || !CUSTOM_ID.test(m.id) || !SKILL_NAMES.includes(m.skill)) continue
    const name = String(m.name ?? '').replace(/[^A-Za-z0-9 '&()+-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 30)
    const xp = Math.floor(Number(m.xpPerHour))
    if (!name || !(xp >= 1) || xp > 10_000_000) continue
    const gpRaw = m.gpPerHour === null || m.gpPerHour === undefined || m.gpPerHour === '' ? NaN : Math.round(Number(m.gpPerHour))
    if (out.some((x) => x.skill === m.skill && x.name.toLowerCase() === name.toLowerCase() || x.id === m.id)) continue
    const intensity = ['AFK', 'Low', 'Medium', 'High'].find((e) => e.toLowerCase() === String(m.intensity ?? '').trim().toLowerCase())
    const level = Math.floor(Number(m.minLevel))
    const note = String(m.note ?? '').replace(/[^A-Za-z0-9 '&()+-]/g, '').replace(/\s+/g, ' ').trim().slice(0, 60)
    out.push({
      id: m.id,
      skill: m.skill,
      name,
      xpPerHour: xp,
      gpPerHour: Number.isFinite(gpRaw) && Math.abs(gpRaw) <= 1_000_000_000 ? gpRaw : null,
      ...(intensity ? { intensity } : {}),
      ...(level >= 2 && level <= 99 ? { minLevel: level } : {}),
      ...(note ? { note } : {}),
      addedAt: isoOrNull(m.addedAt),
    })
    if (out.length >= MAX_CUSTOM_METHODS) break
  }
  return out
}

// Price alerts: { id, slug, dir: 'above' | 'below', price } for an item address, at most MAX_GE_ALERTS (see src/utils/priceAlerts.js).
function cleanGeAlerts(list) {
  if (!Array.isArray(list)) return null
  const seen = new Set()
  const out = []
  for (const a of list) {
    if (!isObj(a) || typeof a.id !== 'string' || !ID_RE.test(a.id) || seen.has(a.id)) continue
    if (typeof a.slug !== 'string' || !/^[a-z0-9-]{1,120}$/.test(a.slug)) continue
    if (a.dir !== 'above' && a.dir !== 'below') continue
    const price = Number(a.price)
    if (!Number.isInteger(price) || price < 1 || price > 2_147_483_647) continue
    seen.add(a.id)
    out.push({ id: a.id, slug: a.slug, dir: a.dir, price })
  }
  return out.slice(0, MAX_GE_ALERTS)
}

// The Quick tools panel: the tool last used, pinned pages and running timers (see src/utils/quickTools.js, which has the same limits).
const TOOL_IDS = ['xp', 'combat', 'prices', 'quests', 'timers', 'players', 'pinned']
export const MAX_PINS = 12
export const MAX_TIMERS = 12
const MAX_RECENT = 6
const MAX_TIMER_MINUTES = 7 * 24 * 60
const PIN_PATH = /^\/[A-Za-z0-9\-._~%/?=&+#]{0,198}$/
function cleanTools(v) {
  if (!isObj(v)) return null
  const ids = (list) => (Array.isArray(list) ? [...new Set(list.filter((id) => TOOL_IDS.includes(id)))] : [])
  const order = ids(v.order)
  const fullOrder = [...order, ...TOOL_IDS.filter((id) => !order.includes(id))]
  let hidden = ids(v.hidden)
  if (hidden.length >= TOOL_IDS.length) hidden = hidden.filter((id) => id !== fullOrder[0])
  const shown = fullOrder.filter((id) => !hidden.includes(id))
  const out = { pins: [], tool: TOOL_IDS.includes(v.tool) && shown.includes(v.tool) ? v.tool : shown[0], timers: [], recent: [], gone: {}, order: fullOrder, hidden }
  if (Array.isArray(v.pins)) {
    const seen = new Set()
    for (const p of v.pins) {
      if (!p || typeof p.path !== 'string' || !PIN_PATH.test(p.path) || p.path.startsWith('//') || seen.has(p.path)) continue
      seen.add(p.path)
      out.pins.push({ path: p.path, label: String(p.label || p.path).slice(0, 60) })
      if (out.pins.length >= MAX_PINS) break
    }
  }
  if (Array.isArray(v.timers)) {
    for (const t of v.timers) {
      const ends = new Date(t?.endsAt).getTime()
      if (!t || typeof t.id !== 'string' || !/^[a-z0-9-]{1,40}$/.test(t.id) || !Number.isFinite(ends)) continue
      const started = new Date(t.startedAt).getTime()
      out.timers.push({ id: t.id, label: String(t.label || 'Timer').slice(0, 40), endsAt: new Date(ends).toISOString(), ...(Number.isFinite(started) ? { startedAt: new Date(started).toISOString() } : {}) })
      if (out.timers.length >= MAX_TIMERS) break
    }
  }
  if (Array.isArray(v.recent)) {
    const seen = new Set()
    for (const r of v.recent) {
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
  // Timers taken off, id -> when: so a timer removed on one device is not brought back by another device that still has it.
  if (isObj(v.gone)) {
    for (const [id, at] of Object.entries(v.gone)) {
      const when = new Date(at).getTime()
      if (/^[a-z0-9-]{1,40}$/.test(id) && Number.isFinite(when) && Object.keys(out.gone).length < MAX_GONE) out.gone[id] = new Date(when).toISOString()
    }
  }
  return out
}

const MAX_GONE = 40
const GONE_KEEP_MS = 8 * 86_400_000

/**
 * Brings two copies of the tools together (the account's and one a device sends) without losing a timer started on another device: timers are
 * joined by id (the one started last wins), a removal beats a timer started before it, and the recent timers are joined. The other settings come from
 * the copy that is `preferB`. The same rules as mergeTools in src/utils/quickTools.js (a test keeps the two alike).
 */
export function mergeTools(a, b, { preferB = false, now = Date.now() } = {}) {
  const A = cleanTools(a) || cleanTools({})
  const B = cleanTools(b) || cleanTools({})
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

// The New Year's resolutions someone set up (src/utils/resolutions.js): the goals picked, the hours a week, and what the page said about them when they were
// saved, so the Discord bot can show them without working it all out again. `ids` are the page's own goal ids, checked here by shape only.
export const RESOLUTION_PRESETS = ['max-cape', 'quest-cape', 'combat-99', 'all-90', 'all-80', 'total-2000', 'total-2200']
export const RESOLUTION_STRATEGIES = ['fast', 'cheap', 'balanced', 'afk']
const RESOLUTION_ID = /^(?:skill:[A-Za-z]+|goal:[A-Za-z]+:\d{1,9}|item:[a-z0-9-]{1,60}(?::\d{1,4})?)(?:@\d{4}-\d{2}-\d{2})?$/
const RESOLUTION_TONES = ['done', 'fits', 'short', 'goal']
const text = (v, max) => String(v ?? '').replace(/[\u0000-\u001f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
export function cleanResolutions(v) {
  if (!isObj(v)) return null
  const skills = new Set(SKILL_NAMES)
  const ids = (Array.isArray(v.ids) ? v.ids : [])
    .filter((id) => typeof id === 'string' && (RESOLUTION_PRESETS.includes(id) || (RESOLUTION_ID.test(id) && (!/^(?:skill|goal):/.test(id) || skills.has(id.split(/[:@]/)[1])))))
    .slice(0, 12)
  const hours = Math.round(Number(v.hoursPerWeek))
  const year = Math.round(Number(v.year))
  const out = {
    ids: [...new Set(ids)],
    hoursPerWeek: hours >= 1 && hours <= 168 ? hours : 10,
    ordered: v.ordered === true,
    strategy: RESOLUTION_STRATEGIES.includes(v.strategy) ? v.strategy : 'fast',
    // Whether the Discord bot may bring these in for the player the account has claimed.
    discord: v.discord !== false,
  }
  if (year >= 2000 && year <= 2100) out.year = year
  // The page's address for these goals (?u=name&r=max-cape,s-slayer&h=15): letters, numbers and the few marks a query uses.
  if (typeof v.query === 'string' && /^[A-Za-z0-9=&,._%+-]{1,300}$/.test(v.query)) out.query = v.query
  const name = typeof v.name === 'string' && NAME_RE.test(v.name) ? v.name : ''
  if (name) out.name = name
  // What the page said when it was saved: a headline and a line for each goal.
  if (isObj(v.summary)) {
    const rows = (Array.isArray(v.summary.rows) ? v.summary.rows : [])
      .filter(isObj)
      .slice(0, 12)
      .map((r) => ({ title: text(r.title, 60), when: text(r.when, 60), tone: RESOLUTION_TONES.includes(r.tone) ? r.tone : 'fits' }))
      .filter((r) => r.title)
    out.summary = { headline: text(v.summary.headline, 160), pace: text(v.summary.pace, 30), rows }
  }
  return out.ids.length ? out : null
}

/** Keeps the known keys with valid values. A key that is missing or invalid is left out (so a partial save never wipes the rest). */
export function sanitizeUserData(input) {
  const out = {}
  if (!isObj(input)) return out
  const take = (key, clean) => {
    const entry = input[key]
    if (!isObj(entry)) return
    const value = clean(entry.value)
    if (value !== null) out[key] = { value, updatedAt: stamp(entry.updatedAt) }
  }
  take('plans', cleanPlans)
  take('planner', (v) => (isObj(v) && Array.isArray(v.goals) && bytes(v) <= MAX_PLANNER_BYTES ? v : null))
  take('recents', cleanRecents)
  take('cheered', cleanSet)
  take('dismissed', cleanSet)
  take('requirements', cleanRequirements)
  take('watch', cleanWatch)
  take('itemGoals', cleanItemGoals)
  take('customMethods', cleanCustomMethods)
  take('geAlerts', cleanGeAlerts)
  take('plannerProfile', cleanPlannerProfile)
  take('plannerPrefs', cleanPlannerPrefs)
  take('tools', cleanTools)
  take('resolutions', cleanResolutions)
  return out
}
