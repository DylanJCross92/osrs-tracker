// Account twins: two accounts whose total XP grew along the same curve, one a little behind the other. Pure rules, no database, so they are easy to test.
// An account is boiled down to the day it first passed each XP mark (see XP_MARKS). Two accounts are twins when the gap between those days is the same all the
// way up: the gap is how far behind one is, and how much it wanders is how well they match.

export const XP_MARKS = [
  500_000, 1_000_000, 2_000_000, 3_000_000, 5_000_000, 7_500_000, 10_000_000, 15_000_000, 20_000_000, 30_000_000, 40_000_000, 50_000_000, 75_000_000,
  100_000_000, 150_000_000, 200_000_000, 300_000_000, 400_000_000, 500_000_000, 750_000_000, 1_000_000_000, 1_500_000_000, 2_000_000_000, 3_000_000_000,
  4_000_000_000,
]

const DAY_MS = 86_400_000
export const MIN_MARKS = 6
export const MIN_SPAN_DAYS = 30

/**
 * The day (days since 1970) each XP mark was first passed, or null when it cannot be told: the account already had it when we first saw it, or has
 * not got there. points: [{ t: ms, xp }] oldest first. A mark between two readings is placed in proportion to the XP either side of it.
 */
export function crossingDays(points) {
  const out = XP_MARKS.map(() => null)
  if (points.length < 2) return out
  let i = 1
  for (let m = 0; m < XP_MARKS.length; m++) {
    const mark = XP_MARKS[m]
    if (points[0].xp >= mark) continue
    while (i < points.length && points[i].xp < mark) i++
    if (i >= points.length) break
    const p0 = points[i - 1]
    const p1 = points[i]
    const gap = p1.xp - p0.xp
    const t = gap > 0 ? p0.t + ((mark - p0.xp) / gap) * (p1.t - p0.t) : p1.t
    out[m] = Math.round(t / DAY_MS)
  }
  return out
}

/** How many marks of a curve are known. */
export const knownMarks = (days) => days.reduce((n, d) => n + (d == null ? 0 : 1), 0)

/** How far a curve reaches in days (first known mark to last), or 0. */
export function spanOf(days) {
  const known = days.filter((d) => d != null)
  return known.length ? Math.max(...known) - Math.min(...known) : 0
}

/**
 * How closely `b` follows `a`, or null when there is not enough in common to say.
 * { marks, lag (days b is behind a; negative when b is ahead), rmse (days), span (days), score (0 to 100) }.
 */
export function matchCurves(a, b) {
  const both = []
  for (let i = 0; i < XP_MARKS.length; i++) if (a[i] != null && b[i] != null) both.push(i)
  if (both.length < MIN_MARKS) return null
  const lags = both.map((i) => b[i] - a[i])
  const lag = lags.reduce((s, x) => s + x, 0) / lags.length
  const rmse = Math.sqrt(lags.reduce((s, x) => s + (x - lag) ** 2, 0) / lags.length)
  const span = a[both[both.length - 1]] - a[both[0]]
  if (span < MIN_SPAN_DAYS) return null
  // Wandering by a sixth of the stretch they share (and at least 45 days) is no match at all.
  const room = Math.max(45, span / 6)
  const evidence = Math.min(1, both.length / 10)
  const score = Math.max(0, 1 - rmse / room) * (0.7 + 0.3 * evidence) * 100
  return { marks: both.length, lag: Math.round(lag), rmse: Math.round(rmse * 10) / 10, span, score: Math.round(score * 10) / 10 }
}

/** The pool ranked by how closely each follows `days`: [{ id, ...match }], the closest first. pool: [{ id, days }]. */
export function rankTwins(days, pool) {
  const out = []
  for (const p of pool) {
    const m = matchCurves(days, p.days)
    if (m) out.push({ id: p.id, ...m })
  }
  return out.sort((x, y) => y.score - x.score || y.marks - x.marks || x.id - y.id)
}

// How close a match is, from a stranger up to an identical twin.
export const TIERS = [
  { key: 'identical', label: 'Identical twins', min: 88 },
  { key: 'twins', label: 'Twins', min: 72 },
  { key: 'cousins', label: 'Cousins', min: 45 },
  { key: 'strangers', label: 'Strangers', min: 0 },
]
export const tierOf = (score) => TIERS.find((t) => score >= t.min) || TIERS[TIERS.length - 1]

// What each skill's devoted players are called, for "The Lumberjack Twins", and what going big on it is called.
const SKILL_FLAVOUR = {
  Attack: ['Swordsman', 'sword swinging'],
  Defence: ['Shieldbearer', 'shield hugging'],
  Strength: ['Bruiser', 'bashing'],
  Hitpoints: ['Tank', 'tanking'],
  Ranged: ['Archer', 'arrow slinging'],
  Prayer: ['Bone-Burier', 'bone burying'],
  Magic: ['Spellslinger', 'spell slinging'],
  Cooking: ['Chef', 'cooking'],
  Woodcutting: ['Lumberjack', 'chopping'],
  Fletching: ['Fletcher', 'whittling'],
  Fishing: ['Angler', 'fishing'],
  Firemaking: ['Pyromaniac', 'burning logs'],
  Crafting: ['Crafter', 'crafting'],
  Smithing: ['Blacksmith', 'hammering'],
  Mining: ['Miner', 'digging'],
  Herblore: ['Potion Brewer', 'potion brewing'],
  Agility: ['Roof Runner', 'running in circles'],
  Thieving: ['Pickpocket', 'pickpocketing'],
  Slayer: ['Monster Hunter', 'monster hunting'],
  Farming: ['Gardener', 'gardening'],
  Runecraft: ['Rune Maker', 'rune making'],
  Hunter: ['Trapper', 'trapping'],
  Construction: ['Builder', 'building'],
}
export const skillPhrase = (skill) => SKILL_FLAVOUR[skill]?.[1] || `training ${String(skill || '').toLowerCase()}`

const SKILLS = Object.keys(SKILL_FLAVOUR)
const xpOf = (skills, s) => Number(skills?.[s]?.xp) || 0

/**
 * What the two are named together, from the skill they both put the most of their XP into ("The Lumberjack Twins"), or plain "The Twins".
 * a and b are the skills of each account's newest reading ({ Woodcutting: { xp } }).
 */
export function pairName(a, b) {
  const total = (s) => SKILLS.reduce((n, k) => n + xpOf(s, k), 0)
  const ta = total(a)
  const tb = total(b)
  if (!ta || !tb) return { name: 'The Twins', skill: null }
  let best = null
  for (const k of SKILLS) {
    const shared = Math.min(xpOf(a, k) / ta, xpOf(b, k) / tb)
    if (!best || shared > best.shared) best = { skill: k, shared }
  }
  return best && best.shared > 0.1 ? { name: `The ${SKILL_FLAVOUR[best.skill][0]} Twins`, skill: best.skill } : { name: 'The Twins', skill: null }
}

/**
 * Where the two went different ways: the skill `a` is furthest ahead in and the skill `b` is, as { skill, diff, phrase } (diff in XP), or null for a side
 * with nothing worth saying (under a million XP).
 */
export function splitOf(a, b) {
  let ahead = null
  let behind = null
  for (const k of SKILLS) {
    const d = xpOf(a, k) - xpOf(b, k)
    if (d > 0 && (!ahead || d > ahead.diff)) ahead = { skill: k, diff: d }
    if (d < 0 && (!behind || -d > behind.diff)) behind = { skill: k, diff: -d }
  }
  const keep = (x) => (x && x.diff >= 1_000_000 ? { ...x, phrase: skillPhrase(x.skill) } : null)
  return { a: keep(ahead), b: keep(behind) }
}

// The skills that are about fighting; everything else is skilling.
const COMBAT = ['Attack', 'Strength', 'Defence', 'Hitpoints', 'Ranged', 'Prayer', 'Magic', 'Slayer']
export const STYLES = [
  { key: 'skiller', label: 'Skiller', max: 0.2 },
  { key: 'allrounder', label: 'All-rounder', max: 0.5 },
  { key: 'fighter', label: 'Fighter', max: Infinity },
]

/**
 * What kind of player an account is, from where its XP went: { key, label, combatPct (share of XP in combat skills, 0-100), top: { skill, name } } or null with
 * nothing to go on. skills is the newest reading ({ Woodcutting: { xp } }). A maxed account is about 35% combat, so that is an all-rounder.
 */
export function playStyle(skills) {
  const total = SKILLS.reduce((n, k) => n + xpOf(skills, k), 0)
  if (!total) return null
  const combat = COMBAT.reduce((n, k) => n + xpOf(skills, k), 0) / total
  const style = STYLES.find((x) => combat < x.max)
  const top = SKILLS.reduce((best, k) => (xpOf(skills, k) > xpOf(skills, best) ? k : best), SKILLS[0])
  return { key: style.key, label: style.label, combatPct: Math.round(combat * 100), top: { skill: top, name: SKILL_FLAVOUR[top][0] } }
}

const whole = (n) => n.toLocaleString('en-US')
const FIRST99 = 'first99'

// The milestones two twins can be lined up on: the first 99, total levels and total XP.
const TOTAL_LEVELS = [1000, 1500, 2000, 2200]
const TOTAL_XPS = [10_000_000, 50_000_000, 100_000_000, 250_000_000, 500_000_000, 1_000_000_000, 2_000_000_000]
const xpWord = (n) => (n >= 1e9 ? `${n / 1e9}b` : `${n / 1e6}m`)

const QUIPS = {
  [FIRST99]: ['Great minds, first 99s.', 'The first 99 is never forgotten.'],
  'level:1000': ['Four digits, together.', 'A thousand levels in.'],
  'level:1500': ['Halfway to the dream, near enough in step.', 'Fifteen hundred and still going.'],
  'level:2000': ['The big two thousand.', 'Two thousand, give or take a few weeks.'],
  'level:2200': ['Basically maxed, both of you.', 'So close to the cape you can taste it.'],
  'xp:10000000': ['Eight figures for both.', 'The first ten million.'],
  'xp:50000000': ['Fifty million apiece.', 'Fifty million and counting.'],
  'xp:100000000': ['Triple digits, a few weeks apart.', 'A hundred million. Cheers.'],
  'xp:250000000': ['A quarter of a billion, nearly in step.', 'Two hundred and fifty million.'],
  'xp:500000000': ['Half a billion XP. Who has time for this? You two do.', 'Half a billion each.'],
  'xp:1000000000': ['A billion. Go and touch grass. (Together.)', 'One whole billion.'],
  'xp:2000000000': ['Two billion. Seek help, as a pair.', 'Two billion. Absolute units.'],
}

/** A short line for one milestone row (`key` is first99, level:1500 or xp:100000000), kept the same for the same pair. lag in days; sameSkill for first99. */
export function quipFor(key, lag, { sameSkill = false, seed = 0 } = {}) {
  if (Math.abs(lag) <= 1) return 'Same day. Spooky.'
  if (key === FIRST99 && !sameSkill) return 'Different first loves, same path.'
  const options = QUIPS[key] || ['Right on cue.']
  return options[Math.abs(seed) % options.length]
}

/**
 * The milestones both accounts have a date for, lined up: [{ key, label, a: { date, note }, b, lag (days b is behind a), quip }], in the order a got to them.
 * a and b are lists of { type, skill, value, at (ms) } (a 99 is skill_level with value 99; total_level; total_xp).
 */
export function lineUpMilestones(a, b, { seed = 0 } = {}) {
  const rows = []
  const first99 = (list) => list.filter((m) => m.type === 'skill_level' && m.value === 99 && m.at != null).sort((x, y) => x.at - y.at)[0] || null
  const at = (list, type, value) => list.find((m) => m.type === type && m.value === value && m.at != null)?.at ?? null
  const fa = first99(a)
  const fb = first99(b)
  if (fa && fb) {
    const same = fa.skill === fb.skill
    rows.push({
      key: FIRST99,
      label: 'First 99',
      a: { at: fa.at, note: fa.skill },
      b: { at: fb.at, note: fb.skill },
      lag: Math.round((fb.at - fa.at) / DAY_MS),
      quip: quipFor(FIRST99, Math.round((fb.at - fa.at) / DAY_MS), { sameSkill: same, seed }),
    })
  }
  const add = (key, label, type, value) => {
    const x = at(a, type, value)
    const y = at(b, type, value)
    if (x == null || y == null) return
    const lag = Math.round((y - x) / DAY_MS)
    rows.push({ key, label, a: { at: x }, b: { at: y }, lag, quip: quipFor(key, lag, { seed: seed + value }) })
  }
  for (const v of TOTAL_LEVELS) add(`level:${v}`, `Total level ${whole(v)}`, 'total_level', v)
  for (const v of TOTAL_XPS) add(`xp:${v}`, `${xpWord(v)} total XP`, 'total_xp', v)
  return rows.sort((x, y) => x.a.at - y.a.at).slice(0, 7)
}

/**
 * What a player further along did next: their milestones after the moment they were where `xp` is now, as [{ title, inDays }], the next few.
 * points: [{ t, xp }] oldest first; milestones: [{ title, at }] (only the ones worth a peek).
 */
export function whatCameNext(points, xp, milestones, limit = 3) {
  const hit = points.find((p) => p.xp >= xp)
  if (!hit) return []
  return milestones
    .filter((m) => m.at != null && m.at > hit.t)
    .sort((x, y) => x.at - y.at)
    .slice(0, limit)
    .map((m) => ({ title: m.title, inDays: Math.max(1, Math.round((m.at - hit.t) / DAY_MS)) }))
}

/** At most `max` points spread over time, always keeping the first and the last. points: [{ t, xp }] oldest first. */
export function thin(points, max = 140) {
  if (points.length <= max) return points
  const out = []
  const step = (points.length - 1) / (max - 1)
  for (let i = 0; i < max; i++) out.push(points[Math.round(i * step)])
  return out
}

/** The path of the shaded middle of two equal circles (radius r, centres cx1 and cx2 on the line y = cy), for drawing how much two accounts overlap. */
export function lensPath(cx1, cx2, cy, r) {
  const d = Math.abs(cx2 - cx1)
  if (d >= 2 * r) return ''
  const h = Math.sqrt(r * r - (d / 2) ** 2)
  const mx = (cx1 + cx2) / 2
  const f = (n) => Math.round(n * 100) / 100
  return `M${f(mx)},${f(cy - h)} A${r},${r} 0 0 1 ${f(mx)},${f(cy + h)} A${r},${r} 0 0 1 ${f(mx)},${f(cy - h)} Z`
}

/** How far apart two circles of radius r sit for a score: the closer the match, the more they overlap (the same rule as the page's). */
export const circleGap = (score, r) => 2 * r * (1 - Math.min(100, Math.max(0, score)) / 100) * 0.92 + 6

/** A gap in days in words: "3 days", "5 months", "2.4 years". */
export function spanWords(days) {
  const d = Math.abs(Math.round(days))
  if (d < 120) return `${d} ${d === 1 ? 'day' : 'days'}`
  if (d < 730) return `${Math.round(d / 30.4)} months`
  return `${(d / 365).toFixed(1)} years`
}
