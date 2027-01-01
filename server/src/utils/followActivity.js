import { addDays, localDay } from './dates.js'
import { goalTitle } from './goals.js'
import { isBoss } from './wrappedActivities.js'

// The Following card's activity list: things that happened to the players you follow, one line per player per day for each kind of thing, so one long
// session never floods it. Every line has a `ref` (type, skill, value) naming it, which is what a 🎉 is stored against: a milestone uses its own, so
// the count agrees with the congratulations on the profile.

export const ACTIVITY_DAYS = 7
export const ACTIVITY_MAX = 100

export const refKey = (ref) => `${ref.type}|${ref.skill}|${ref.value}`
// Hespori is a farming patch that is checked every couple of days, so its count is routine rather than news.
const ROUTINE = new Set(['Hespori'])
const dayNumber = (day) => Number(day.replaceAll('-', ''))

const num = (n) => Number(n).toLocaleString('en-US')
const shortXp = (v) => (v >= 1e9 ? `${+(v / 1e9).toFixed(2)}B` : v >= 1e6 ? `${+(v / 1e6).toFixed(2)}M` : v >= 1e3 ? `${+(v / 1e3).toFixed(1)}K` : String(v))

// Which milestone leads a day with several: a 99 or maxing first, then big XP marks, total level, and ordinary levels.
const RANK = { skill_level: 1, total_xp: 2, total_level: 3, skill_xp: 4 }
function weight(m) {
  if (m.type === 'skill_level' && m.value === 99) return 100e9
  if (m.type === 'total_level') return RANK.total_level * 1e9 + m.value
  return (RANK[m.type] || 0) * 1e9 + Math.min(m.value, 999_999_999)
}

// A day of XP only makes the list from here up: a few thousand XP is just someone being online.
export const MIN_XP_DAY = 100_000
// How many of a day's skills are named on its line.
export const TOP_SKILLS = 3
// A skill needs this share of the day's XP to be named, so a few hundred XP of Smithing never shows beside a day of Mining.
export const MIN_SKILL_SHARE = 0.05
// The reading before a day must be recent, or a player who came back after weeks would show their whole break as one day.
const MAX_GAP_MS = 60 * 3_600_000

/**
 * XP gained per player per game day, from the last reading of each day. rows: { playerId, day, at, skills: { Mining: { xp } } }, oldest first for each
 * player, including the last reading before the window. Returns [{ playerId, day, at, xp, top: { name, gained } }] for days of MIN_XP_DAY or more.
 */
export function xpDays(rows, days) {
  const wanted = new Set(days)
  const last = new Map()
  const out = []
  for (const row of rows) {
    const before = last.get(row.playerId)
    last.set(row.playerId, row)
    if (!before || !wanted.has(row.day) || Date.parse(row.at) - Date.parse(before.at) > MAX_GAP_MS) continue
    let xp = 0
    let top = null
    const all = []
    for (const [name, s] of Object.entries(row.skills || {})) {
      const gained = before.skills?.[name] ? Number(s.xp) - Number(before.skills[name].xp) : 0
      if (name === 'Overall' || gained <= 0) continue
      xp += gained
      all.push({ name, gained })
      if (!top || gained > top.gained) top = { name, gained }
    }
    // The skills that gained most (up to TOP_SKILLS, and only those with a real share of the day), for showing where the day's XP went.
    const tops = all.filter((t) => t.gained >= xp * MIN_SKILL_SHARE).sort((a, b) => b.gained - a.gained || a.name.localeCompare(b.name)).slice(0, TOP_SKILLS)
    if (xp >= MIN_XP_DAY) out.push({ playerId: row.playerId, day: row.day, at: row.at, xp, top, tops })
  }
  return out
}

const milestoneText = (m) => `${m.type.endsWith('_xp') ? 'passed' : 'reached'} ${m.title}`

/** The days the list covers, newest first, as 'YYYY-MM-DD' game days ending `today`. */
export const activityDays = (today) => Array.from({ length: ACTIVITY_DAYS }, (_, i) => addDays(today, -i))

/**
 * Boss kills per player per day from the activity change log. rows: { playerId, capturedAt, activities: { name: [score, rank] } }, oldest first for each
 * player, including the last reading before the window. A boss that was not on the hiscores in the reading before is skipped: its first appearance
 * is not a gain from nothing. Returns [{ playerId, day, at, bosses: [{ name, gained, total }] }], the most killed first.
 */
export function bossDays(rows, days) {
  return gainDays(rows, days, (name) => !ROUTINE.has(name) && isBoss(name))
}

// Completed clue scrolls by tier. "All" is the sum of the tiers, so it is left out or every clue would be counted twice.
const isClueTier = (name) => name.startsWith('Clue Scrolls (') && name !== 'Clue Scrolls (all)'
/** Clue scrolls completed per player per day, the same shape as bossDays (the entries are tiers: 'Clue Scrolls (hard)'). */
export function clueDays(rows, days) {
  return gainDays(rows, days, isClueTier)
}

function gainDays(rows, days, accept) {
  const wanted = new Set(days)
  const last = new Map()
  const out = new Map()
  for (const row of rows) {
    const before = last.get(row.playerId) || null
    const now = { ...(before || {}), ...row.activities }
    last.set(row.playerId, now)
    if (!before) continue
    const day = localDay(row.capturedAt)
    if (!wanted.has(day)) continue
    for (const [name, [score]] of Object.entries(row.activities)) {
      const gained = before[name] ? score - before[name][0] : 0
      if (gained <= 0 || !accept(name)) continue
      const key = `${row.playerId}|${day}`
      const entry = out.get(key) || { playerId: row.playerId, day, at: row.capturedAt, bosses: new Map() }
      entry.at = row.capturedAt
      const boss = entry.bosses.get(name) || { name, gained: 0, total: 0 }
      boss.gained += gained
      boss.total = score
      entry.bosses.set(name, boss)
      out.set(key, entry)
    }
  }
  return [...out.values()].map((e) => ({ ...e, bosses: [...e.bosses.values()].sort((a, b) => b.gained - a.gained || a.name.localeCompare(b.name)) }))
}

/**
 * The list itself, newest day first.
 * players: [{ id, username, displayName, badge, claimed }]
 * milestones: [{ playerId, type, skill, value, title, at }]
 * goals: [{ playerId, id, skill, targetType, target, at }]
 * bosses: what bossDays returns
 * clues: what clueDays returns
 * xp: what xpDays returns
 * bestDays: [{ playerId, day, xp, skill }] for players whose biggest day is recent
 */
export function buildActivity({ players, milestones = [], goals = [], bosses = [], clues = [], xp = [], bestDays = [], today }) {
  const days = new Set(activityDays(today))
  const byId = new Map(players.map((p) => [p.id, p]))
  const items = []
  // `extra` is anything more a line carries (the skills of an XP day).
  const add = (playerId, day, at, ref, text, detail, praise, extra = {}) => {
    const p = byId.get(playerId)
    if (!p || !days.has(day)) return
    items.push({ playerId, username: p.username, displayName: p.displayName, badge: p.badge, claimed: p.claimed, day, at: at ? new Date(at).toISOString() : null, ref, text, detail, praise, ...extra })
  }

  // A reached goal says it better than the milestone for the same mark, so that milestone is left out.
  const asGoals = new Set()
  for (const g of goals) {
    const title = goalTitle({ skill: g.skill, type: g.targetType, target: g.target })
    const day = localDay(g.at)
    asGoals.add(`${g.playerId}|${title}`)
    add(g.playerId, day, g.at, { type: 'goal', skill: '', value: g.id }, 'reached a goal', title, `your goal ${title}`)
  }

  const grouped = new Map()
  for (const m of milestones) {
    if (asGoals.has(`${m.playerId}|${m.title}`)) continue
    const key = `${m.playerId}|${localDay(m.at)}`
    grouped.set(key, [...(grouped.get(key) || []), m])
  }
  for (const [key, list] of grouped) {
    const day = key.split('|')[1]
    const [top, ...rest] = list.sort((a, b) => weight(b) - weight(a))
    const detail = rest.length > 1 ? `And ${rest.length} more milestones` : rest.length ? `Also ${milestoneText(rest[0])}` : ''
    add(top.playerId, day, top.at, { type: top.type, skill: top.skill, value: top.value }, milestoneText(top), detail, top.title)
  }

  for (const b of bosses) {
    const [top, ...rest] = b.bosses
    const others = rest.length ? ` · plus ${rest.length} other ${rest.length === 1 ? 'boss' : 'bosses'}` : ''
    add(b.playerId, b.day, b.at, { type: 'boss_day', skill: '', value: dayNumber(b.day) }, `added ${num(top.gained)} ${top.name} KC`, `${num(top.total)} in total${others}`, `your ${top.name} kills`)
  }

  for (const c of clues) {
    const total = c.bosses.reduce((sum, t) => sum + t.gained, 0)
    const tiers = c.bosses.slice(0, 3).map((t) => `${num(t.gained)} ${/\((\w+)\)/.exec(t.name)?.[1] || ''}`.trim())
    add(c.playerId, c.day, c.at, { type: 'clue_day', skill: '', value: dayNumber(c.day) }, `completed ${num(total)} clue scroll${total === 1 ? '' : 's'}`, tiers.join(' · '), 'your clue scrolls')
  }

  // A biggest day says it better, so the same day's plain XP line is left out.
  const best = new Set(bestDays.map((r) => `${r.playerId}|${r.day}`))
  for (const r of xp) {
    if (best.has(`${r.playerId}|${r.day}`)) continue
    const mostly = r.top && r.top.gained >= r.xp / 2
    const detail = r.top ? `${mostly ? 'Mostly' : 'Led by'} ${r.top.name}, +${shortXp(r.top.gained)}` : ''
    add(r.playerId, r.day, r.at, { type: 'xp_day', skill: '', value: dayNumber(r.day) }, `gained +${shortXp(r.xp)} XP`, detail, 'your XP day', { skills: (r.tops || []).map((t) => ({ name: t.name, xp: t.gained })) })
  }

  for (const r of bestDays) {
    const detail = `+${shortXp(r.xp)} XP${r.skill ? `, mostly ${r.skill}` : ''}`
    add(r.playerId, r.day, null, { type: 'best_day', skill: '', value: dayNumber(r.day) }, 'had their biggest day yet', detail, 'your biggest day yet')
  }

  // Newest day first; within a day the latest first, with a biggest day (which has no single moment) at the top.
  const when = (i) => (i.at ? Date.parse(i.at) : Number.MAX_SAFE_INTEGER)
  return items.sort((a, b) => b.day.localeCompare(a.day) || when(b) - when(a) || a.username.localeCompare(b.username))
}
