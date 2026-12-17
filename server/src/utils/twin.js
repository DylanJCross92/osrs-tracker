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
// Draft cut-offs: they are for the wording only and are not calibrated match quality. Under 45 there is no close twin and the page says so.
export const TIERS = [
  { key: 'identical', label: 'Identical twins', short: 'Identical', min: 95 },
  { key: 'longlost', label: 'Long-lost twins', short: 'Long-lost', min: 85 },
  { key: 'soulmates', label: 'Grinding soulmates', short: 'Soulmates', min: 75 },
  { key: 'cousins', label: 'Distant cousins', short: 'Cousins', min: 65 },
  { key: 'relatives', label: 'Questionable relatives', short: 'Relatives', min: 45 },
  { key: 'strangers', label: 'Strangers', short: 'Strangers', min: 0 },
]
// The band follows the rounded score, so a card that says 65% is never labelled with the band below 65.
export const tierOf = (score) => TIERS.find((t) => Math.round(score) >= t.min) || TIERS[TIERS.length - 1]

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

// --- Personalities, skill likeness, the showdown and how much to trust a match ---------------------------------------------------

export const LEVEL_99_XP = 13_034_431
const XP_TABLE = (() => {
  const t = [0]
  let points = 0
  for (let lvl = 1; lvl < 99; lvl++) {
    points += Math.floor(lvl + 300 * 2 ** (lvl / 7))
    t.push(Math.floor(points / 4))
  }
  return t
})()
/** The level (1 to 99) an amount of skill XP gives. */
export function levelOf(xp) {
  let lvl = 1
  for (let l = 1; l <= 99; l++) if (xp >= XP_TABLE[l - 1]) lvl = l
  return lvl
}

/** Total XP over the 23 skills of a reading. */
export const totalXpOf = (skills) => SKILLS.reduce((n, k) => n + xpOf(skills, k), 0)

const shareOf = (skills) => {
  const total = SKILLS.reduce((n, k) => n + xpOf(skills, k), 0)
  return total ? { total, share: SKILLS.map((k) => xpOf(skills, k) / total) } : null
}

/** How much two skill mixes overlap, 0 to 100: the XP share the two put into the same skills (100 would be exactly the same split). */
export function skillLikeness(a, b) {
  const x = shareOf(a)
  const y = shareOf(b)
  if (!x || !y) return null
  return Math.round(x.share.reduce((n, s, i) => n + Math.min(s, y.share[i]), 0) * 1000) / 10
}

/**
 * How alike two accounts are from their current skills alone, for a player with no history to line up: the skill mix they share, held back when one is
 * far bigger than the other (a 2M XP account and a 200M XP account are not twins however alike their split). { score, likeness, ratio }, or null when either has no XP.
 */
export function statsMatch(a, b) {
  const likeness = skillLikeness(a, b)
  const x = totalXpOf(a)
  const y = totalXpOf(b)
  if (likeness == null || !x || !y) return null
  const ratio = Math.min(x, y) / Math.max(x, y)
  return { score: Math.round(likeness * Math.sqrt(ratio) * 10) / 10, likeness, ratio }
}

/** Everyone in `pool` ([{ id, skills }]) from the most to the least alike to `mine` by current stats, as [{ id, score, likeness, ratio }]. */
export function rankByStats(mine, pool) {
  const out = []
  for (const p of pool) {
    const m = statsMatch(mine, p.skills)
    if (m) out.push({ id: p.id, ...m })
  }
  return out.sort((p, q) => q.score - p.score)
}

/** The skill both lean on most: the one where the smaller of the two XP shares is largest, as { skill, aPct, bPct }, or null when there is none worth naming. */
export function sharedSkill(a, b) {
  const x = shareOf(a)
  const y = shareOf(b)
  if (!x || !y) return null
  let best = null
  SKILLS.forEach((skill, i) => {
    const m = Math.min(x.share[i], y.share[i])
    if (!best || m > best.m) best = { m, skill, aPct: Math.round(x.share[i] * 100), bPct: Math.round(y.share[i] * 100) }
  })
  return best && best.m >= 0.06 ? { skill: best.skill, aPct: best.aPct, bPct: best.bPct } : null
}

/** How evenly an account's XP is spread over the 23 skills, 0 to 100 (100 would be exactly the same in every skill). */
export function balanceOf(skills) {
  const x = shareOf(skills)
  if (!x) return null
  const entropy = -x.share.reduce((n, s) => (s > 0 ? n + s * Math.log(s) : n), 0)
  return Math.round((entropy / Math.log(SKILLS.length)) * 1000) / 10
}

// What each way of training is called, and the line that goes with it. `skills` are the ones whose XP share makes it the account's personality.
const SINGLE = {
  Agility: ['The Rooftop Resident', 'Apparently, running in circles is a lifestyle.'],
  Slayer: ['The Slayer Addict', 'One more task. It is never one more task.'],
  Thieving: ['The Pickpocket', 'Five-finger discount, zero shame.'],
  Fishing: ['The Angler', 'A bucket, patience and a lot of raw sharks.'],
  Woodcutting: ['The Lumberjack', 'Logs. So many logs.'],
  Mining: ['The Rock Collector', 'Every rock is a personal challenge.'],
  Firemaking: ['The Pyromaniac', 'Wintertodt knows them by name.'],
  Farming: ['The Gardener', 'Patch checks are a way of life.'],
  Hunter: ['The Trapper', 'Birdhouse runs, forever.'],
  Construction: ['The Mahogany Homer', 'Home is where the Mahogany Homes is.'],
  Prayer: ['The Bone Burier', 'Altars fear them.'],
  Magic: ['The Spellslinger', 'Runes are the real currency.'],
  Ranged: ['The Archer', 'Everything is a ranged problem.'],
  Herblore: ['The Potion Brewer', 'Everything is a potion if you try hard enough.'],
  Cooking: ['The Chef', 'Burns nothing, eats everything.'],
  Smithing: ['The Blacksmith', 'Hammers things for fun.'],
  Fletching: ['The Fletcher', 'Whittles away the hours.'],
  Crafting: ['The Crafter', 'Has a mould for every occasion.'],
  Runecraft: ['The Masochist', 'Voluntarily trains Runecrafting.'],
}
const GROUPS = [
  { key: 'bankstander', label: 'The Bankstander', blurb: 'Why leave the Grand Exchange?', skills: ['Crafting', 'Fletching', 'Cooking', 'Smithing', 'Herblore'], words: 'production skills' },
  { key: 'gatherer', label: 'The Gatherer', blurb: 'Trees, rocks and fish are the whole personality.', skills: ['Woodcutting', 'Mining', 'Fishing'], words: 'gathering skills' },
  { key: 'melee', label: 'The Melee Maniac', blurb: 'Hit it until it stops moving.', skills: ['Attack', 'Strength', 'Defence'], words: 'melee skills' },
]

/**
 * The personality of an account, from where its XP went: { key, label, blurb, evidence } or null with nothing to go on. Only what the skills show is
 * claimed; `evidence` says what it was based on. skills is the newest reading ({ Agility: { xp } }).
 */
export function archetypeOf(skills) {
  const x = shareOf(skills)
  if (!x) return null
  const lvl = (k) => levelOf(xpOf(skills, k))
  const pct = (n) => `${Math.round(n * 100)}%`
  if (x.total < 2_000_000) return { key: 'fresh', label: 'The Fresh Face', blurb: 'Just getting started, and already tracked.', evidence: `${Math.round(x.total / 1000)}k XP so far` }
  const levels = SKILLS.map((k) => ({ k, l: lvl(k) }))
  const lowest = levels.reduce((m, c) => (c.l < m.l ? c : m), levels[0])
  if (lowest.l >= 90) return { key: 'completionist', label: 'The Completionist', blurb: 'Every skill is a problem waiting to be solved.', evidence: `Every skill is level ${lowest.l} or more` }
  const index = (k) => SKILLS.indexOf(k)
  const combat = ['Attack', 'Strength', 'Defence', 'Hitpoints', 'Ranged', 'Prayer', 'Magic', 'Slayer'].reduce((n, k) => n + x.share[index(k)], 0)
  // A pure is defined by how it fights, so it has to actually spend its time fighting: low Defence alone, on an account with nearly all its XP in skills, is not one.
  const melee = Math.max(lvl('Attack'), lvl('Strength'))
  if (melee >= 60 && lvl('Defence') <= 45 && combat >= 0.2) return { key: 'pure', label: 'The Pure', blurb: 'Defence is for other people.', evidence: `${lvl('Attack') >= lvl('Strength') ? 'Attack' : 'Strength'} ${melee}, Defence ${lvl('Defence')}` }
  // How far a skill stands out: its XP against the middle skill of the account (an average would be pulled up by a few huge skills).
  const sorted = SKILLS.map((k) => xpOf(skills, k)).sort((p, q) => p - q)
  const median = Math.max(1, sorted[Math.floor(sorted.length / 2)])
  const ratio = (k) => xpOf(skills, k) / median
  if (lvl('Runecraft') >= 80 && ratio('Runecraft') >= 2) return { key: 'masochist', label: SINGLE.Runecraft[0], blurb: SINGLE.Runecraft[1], evidence: `Runecraft level ${lvl('Runecraft')}, ${pct(x.share[index('Runecraft')])} of all XP` }
  if (combat <= 0.12 && lvl('Attack') <= 60 && lvl('Strength') <= 60 && lvl('Defence') <= 60) return { key: 'skiller', label: 'The Peaceful Skiller', blurb: 'Monsters are somebody else’s problem.', evidence: `${pct(combat)} of XP in combat` }

  let best = null
  for (const [k, [label, blurb]] of Object.entries(SINGLE)) {
    if (k === 'Runecraft') continue
    const r = ratio(k)
    if (r >= 2 && (!best || r > best.r)) best = { r, key: k.toLowerCase(), label, blurb, evidence: `${k} is ${pct(x.share[index(k)])} of all XP`, skill: k }
  }
  for (const g of GROUPS) {
    const share = g.skills.reduce((n, k) => n + x.share[index(k)], 0)
    const r = g.skills.reduce((n, k) => n + xpOf(skills, k), 0) / g.skills.length / median
    if (r >= 1.8 && (!best || r > best.r)) best = { r, key: g.key, label: g.label, blurb: g.blurb, evidence: `${pct(share)} of XP in ${g.words}` }
  }
  if (best) return { key: best.key, label: best.label, blurb: best.blurb, evidence: best.evidence, ...(best.skill ? { skill: best.skill } : {}) }
  return { key: 'balanced', label: 'The Balanced Adventurer', blurb: 'A bit of everything and no regrets.', evidence: `XP spread over every skill, top skill ${pct(Math.max(...x.share))}` }
}

/**
 * From a pool of { id, skills, total }: the account whose skill mix is most like `skills` (the skill twin), and the one that is least like it among accounts
 * of a similar size (the evil twin). Each is { id, likeness } or null.
 */
export function skillKinds(skills, total, pool) {
  let skill = null
  let evil = null
  for (const p of pool) {
    const likeness = skillLikeness(skills, p.skills)
    if (likeness == null) continue
    if (p.total >= 1_000_000 && (!skill || likeness > skill.likeness)) skill = { id: p.id, likeness }
    if (p.total >= total * 0.3 && p.total <= total * 3 && p.total >= 1_000_000 && (!evil || likeness < evil.likeness)) evil = { id: p.id, likeness }
  }
  return { skill, evil }
}

/** How far to trust a match: strong, fair or thin, from the milestones both share and how long the history is. */
export function confidenceOf({ marks, span, pool }) {
  const level = marks >= 10 && span >= 365 ? 'strong' : marks >= 7 && span >= 120 ? 'fair' : 'thin'
  return { level, marks, span, pool }
}

const DAYS_MS = 86_400_000
/** Days from the first reading to the first time the total reached `xp`, or null when it was already there at the start or never got there. points: [{ t, xp }]. */
export function daysToXp(points, xp) {
  if (points.length < 2 || points[0].xp >= xp) return null
  for (let i = 1; i < points.length; i++) {
    if (points[i].xp >= xp) {
      const p0 = points[i - 1]
      const gap = points[i].xp - p0.xp
      const t = gap > 0 ? p0.t + ((xp - p0.xp) / gap) * (points[i].t - p0.t) : points[i].t
      return (t - points[0].t) / DAYS_MS
    }
  }
  return null
}

/** The most XP gained across two readings no more than a day and a half apart, as { xp, at }, or null when no two readings are that close. */
export function biggestDay(points) {
  let best = null
  for (let i = 1; i < points.length; i++) {
    const gap = points[i].t - points[i - 1].t
    const gain = points[i].xp - points[i - 1].xp
    if (gap > 0 && gap <= 1.5 * DAYS_MS && gain > 0 && (!best || gain > best.xp)) best = { xp: gain, at: points[i].t }
  }
  return best
}

/**
 * The four rounds between two accounts, one point each: the first 99, the first 10m XP (both counted from the first day each was tracked, so an older
 * account does not simply win), how evenly the skills are spread and the biggest day. A round with too little to go on is left out of the score.
 * a and b: { points: [{ t, xp }], skills, first99At (ms or null) }.
 */
export function showdown(a, b) {
  const rounds = []
  const add = (key, title, ra, rb, { lowerWins = false, tie, unit, why }) => {
    if (ra == null || rb == null) return rounds.push({ key, title, a: ra, b: rb, winner: null, unit, why })
    const diff = ra - rb
    const winner = tie(ra, rb) ? 'tie' : (diff < 0) === lowerWins ? 'a' : 'b'
    rounds.push({ key, title, a: ra, b: rb, winner, unit })
  }
  const elapsed = (side) => (side.first99At != null && side.points.length && side.first99At - side.points[0].t >= DAYS_MS ? (side.first99At - side.points[0].t) / DAYS_MS : null)
  add('first99', 'Fastest first 99', elapsed(a), elapsed(b), { lowerWins: true, tie: (x, y) => Math.abs(x - y) <= 2, unit: 'days', why: 'One of them already had a 99 when we first saw them.' })
  add('tenm', 'Fastest to 10m XP', daysToXp(a.points, 10_000_000), daysToXp(b.points, 10_000_000), { lowerWins: true, tie: (x, y) => Math.abs(x - y) <= 2, unit: 'days', why: 'One of them was past 10m when we first saw them.' })
  add('balance', 'Most balanced skills', balanceOf(a.skills), balanceOf(b.skills), { tie: (x, y) => Math.abs(x - y) < 1, unit: 'percent' })
  const da = biggestDay(a.points)
  const db = biggestDay(b.points)
  add('bigday', 'Biggest XP day', da?.xp ?? null, db?.xp ?? null, { tie: (x, y) => Math.abs(x - y) <= Math.max(x, y) * 0.01, unit: 'xp' })
  const score = { a: rounds.filter((r) => r.winner === 'a').length, b: rounds.filter((r) => r.winner === 'b').length }
  const scored = rounds.filter((r) => r.winner).length
  return { rounds, score, scored, winner: !scored ? null : score.a > score.b ? 'a' : score.b > score.a ? 'b' : 'tie' }
}

/** The share headline for a match, from fixed templates chosen by the data, never free-form. firstPerson is for the player's own match ("I found..."), otherwise it is written about them. */
export function twinHeadline(d, { firstPerson = true } = {}) {
  const a = d.player.displayName
  const b = d.twin.displayName
  const kind = ['skill', 'evil', 'future'].includes(d.kind) ? d.kind : 'xp'
  const byCurve = kind === 'xp' || kind === 'future'
  const score = d.match.score
  // The number the card shows: how closely the curves match, or for a skill or evil twin how much of the skill mix is the same.
  const pct = Math.round(byCurve ? score : d.likeness ?? 0)
  const shared = d.alike?.skill || null
  // Two accounts someone chose to compare: the line follows how alike they turn out to be, never claiming more than the number shows.
  if (d.asked) {
    if (pct >= 95) return 'Separated at Tutorial Island.'
    if (pct >= 85) return 'Practically the same account.'
    if (pct >= 65) return "More alike than you'd think."
    if (pct >= 45) return 'Same road, different pace.'
    if (pct >= 25) return shared ? `Not much alike, but both love ${shared}.` : "Not much in common. That's the fun of it."
    return 'Nothing alike. Somehow both here.'
  }
  if (byCurve && score < 45) return firstPerson ? 'Nobody has grown quite like me.' : `Nobody has grown quite like ${a}.`
  if (kind === 'evil') {
    // A big gap is the point of an evil twin, so say how big.
    if (pct <= 30) return firstPerson ? `I found my evil twin. Only ${pct}% alike.` : `${a} and ${b}: evil twins, only ${pct}% alike`
    return firstPerson ? 'My evil twin trains the opposite way.' : `${a} and ${b}: evil twins`
  }
  if (kind === 'future') return firstPerson ? 'I met my future self.' : `${b} is ${a}'s future self`
  if (kind === 'skill') {
    if (pct >= 60) return firstPerson ? (shared ? `We both live in ${shared}.` : 'I found my skill twin!') : `Meet ${a}'s skill twin`
    return firstPerson ? `My closest skill twin is only ${pct}% alike.` : `${a}'s closest skill twin is only ${pct}% alike.`
  }
  if (d.confidence?.level === 'thin') return firstPerson ? 'Maybe I found my OSRS twin?' : `Maybe ${a} found their OSRS twin`
  // The same pace but not the same way of playing: say so rather than claim a twin.
  if (d.basis !== 'stats' && d.likeness != null && d.likeness < 40) return 'Same pace. Different style.'
  if (score >= 95) return 'Separated at Tutorial Island.'
  const leaned = d.alike && Math.min(d.alike.aPct, d.alike.bPct) >= 15 ? d.alike.skill : null
  if (leaned === 'Agility') return 'Running in circles together.'
  if (leaned === 'Runecraft') return 'United by suffering.'
  const ka = d.style?.a?.key
  const kb = d.style?.b?.key
  if ((ka === 'skiller' && kb === 'fighter') || (ka === 'fighter' && kb === 'skiller')) return 'One grinds skills. The other grinds monsters.'
  if (leaned) return 'Different accounts. Same grind.'
  return firstPerson ? 'I found my OSRS twin!' : `Meet the OSRS twin of ${a}`
}
