// TickGains Wrapped: a player's year, worked out from the snapshots TickGains saved. Pure (no database, no clock unless passed), so the story page and
// the share pictures read the same numbers and the maths can be tested on its own.
//
// Every snapshot is used, including the history imported from Wise Old Man for a player added part-way through the year, and the year is the calendar
// year in game days (6 AM to 6 AM Eastern). Snapshots a day or two apart tell which day each bit of XP was gained on (the best day, the streak, the days
// trained); snapshots further apart only tell how much was gained between them, so those stretches count toward the totals, the skills, the levels, the 99s
// and the months, and are left out of the day by day numbers. `fullYear` says whether the year is measured from its first day, and `daily` whether there is
// enough day by day data to tell a story about days.
import { addDays, diffDays, localDay } from './dates.js'

const SKILLS_OUT = new Set(['Overall'])
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
// Fewer days than this and there is not a year to look back on yet.
export const WRAPPED_MIN_ACTIVE_DAYS = 3
// Two snapshots this close together say which day the XP between them was gained on. Further apart, they only say how much.
export const HISTORY_MAX_GAP_MS = 48 * 3600_000
// With no day by day data, a span of at least this many days is still worth a look back (the totals, skills, levels and 99s).
export const WRAPPED_MIN_SPAN_DAYS = 14
// The year is measured from the last snapshot before it, unless that is further back than this (then from the first one inside it).
const BASE_MAX_GAP_MS = 14 * 86_400_000
// The day by day story needs most of the year's XP to be in stretches where the day is known.
const DAILY_MIN_SHARE = 0.6
const XP_PER_99 = 13_034_431
const TWO_HUNDRED_M = 200_000_000
const TOTAL_LEVEL_STEPS = [1000, 1250, 1500, 1750, 2000, 2100, 2200, 2277]
const OVERALL_XP_STEPS = [10_000_000, 25_000_000, 50_000_000, 100_000_000, 250_000_000, 500_000_000, 1_000_000_000, 2_000_000_000, 4_000_000_000]
const msOf = (t) => new Date(t).getTime()

const weekdayOf = (day) => WEEKDAYS[new Date(`${day}T12:00:00Z`).getUTCDay()]

/** The snapshots that make up a year: the last one before it starts (what the year is measured from) and every one in it. */
export function rowsForYear(rows, year) {
  const first = `${year}-01-01`
  const last = `${year}-12-31`
  const keyed = rows.map((r) => ({ r, day: localDay(r.capturedAt) }))
  let base = -1
  keyed.forEach((k, i) => {
    if (k.day < first) base = i
  })
  const inside = keyed.filter((k) => k.day >= first && k.day <= last).map((k) => k.r)
  // A base from long before the year would count the XP of all the time between as this year's, so then the year starts at its first snapshot.
  if (base >= 0 && inside.length && msOf(inside[0].capturedAt) - msOf(keyed[base].r.capturedAt) > BASE_MAX_GAP_MS) base = -1
  const list = base >= 0 ? [keyed[base].r, ...inside] : inside
  return { list, fullYear: base >= 0 }
}

/**
 * The year in numbers, or null when there is not enough to look back on.
 * rows: snapshots oldest first, { capturedAt, overallXp, overallLevel, skills: { Name: { xp, level } } }.
 */
export function computeWrapped(rows, { year, createdAt = null, now = Date.now() } = {}) {
  const { list, fullYear } = rowsForYear(rows || [], year)
  if (list.length < 2) return null
  // History from before the player was added to TickGains (imported from Wise Old Man) is part of the year.
  const created = createdAt ? msOf(createdAt) - 60_000 : null
  const history = created != null && list.some((r) => msOf(r.capturedAt) < created)

  const today = localDay(now)
  const yearEnd = `${year}-12-31`
  const from = fullYear ? `${year}-01-01` : localDay(list[0].capturedAt)
  const to = today < yearEnd ? (today >= from ? today : from) : yearEnd

  // What each game day gained: { xp, levels, skills }, from snapshots close enough together to say which day it was. `spread` is the same XP for the
  // months chart, where a stretch with no snapshots for days is shared out evenly over the days it covers.
  const byDay = new Map()
  const spread = new Map()
  let fineXp = 0
  for (let i = 1; i < list.length; i++) {
    const prev = list[i - 1]
    const cur = list[i]
    const key = localDay(cur.capturedAt)
    const gain = Math.max(cur.overallXp - prev.overallXp, 0)
    if (msOf(cur.capturedAt) - msOf(prev.capturedAt) > HISTORY_MAX_GAP_MS) {
      const prevKey = localDay(prev.capturedAt)
      const n = Math.max(diffDays(prevKey, key), 1)
      for (let k = 1; k <= n; k++) spread.set(addDays(prevKey, k), (spread.get(addDays(prevKey, k)) || 0) + gain / n)
      continue
    }
    fineXp += gain
    spread.set(key, (spread.get(key) || 0) + gain)
    const day = byDay.get(key) || { xp: 0, levels: 0, skills: {} }
    day.xp += gain
    for (const [name, s] of Object.entries(cur.skills || {})) {
      const before = prev.skills?.[name]
      if (!before || SKILLS_OUT.has(name)) continue
      const gained = Math.max(s.xp - before.xp, 0)
      if (gained > 0) day.skills[name] = (day.skills[name] || 0) + gained
      day.levels += Math.max((s.level || 0) - (before.level || 0), 0)
    }
    byDay.set(key, day)
  }

  const trackedDays = Math.max(diffDays(from, to) + 1, 1)
  const days = []
  for (let i = 0; i < trackedDays; i++) {
    const key = addDays(from, i)
    days.push({ key, spread: spread.get(key) || 0, ...(byDay.get(key) || { xp: 0, levels: 0, skills: {} }) })
  }

  const start = list[0]
  const end = list[list.length - 1]
  const totalXp = Math.max(end.overallXp - start.overallXp, 0)
  if (totalXp <= 0) return null
  const dayCount = days.filter((d) => d.xp > 0).length
  const daily = dayCount >= WRAPPED_MIN_ACTIVE_DAYS && fineXp / totalXp >= DAILY_MIN_SHARE
  if (!daily && diffDays(localDay(start.capturedAt), localDay(end.capturedAt)) < WRAPPED_MIN_SPAN_DAYS) return null
  // Without day by day data there are no days to tell about: no best day, streak or days trained, only the totals.
  const activeDays = daily ? dayCount : 0

  // Skills, most XP first, with the levels they went through.
  const skillNames = Object.keys(end.skills || {}).filter((n) => !SKILLS_OUT.has(n))
  const skills = skillNames
    .map((name) => {
      const a = start.skills?.[name]
      const b = end.skills[name]
      const xp = Math.max((b?.xp || 0) - (a?.xp || 0), 0)
      return { skill: name, xp, share: totalXp > 0 ? xp / totalXp : 0, levelStart: a?.level ?? b?.level ?? 1, levelEnd: b?.level ?? 1 }
    })
    .filter((s) => s.xp > 0)
    .sort((x, y) => y.xp - x.xp)
  const levelsGained = skills.reduce((n, s) => n + Math.max(s.levelEnd - s.levelStart, 0), 0)
  // The skill left alone: the least XP this year of those still short of 99, and the lowest level first when several got none.
  const leastSkill =
    skillNames
      .filter((name) => (end.skills[name]?.level ?? 1) < 99)
      .map((name) => ({ skill: name, xp: Math.max((end.skills[name]?.xp || 0) - (start.skills?.[name]?.xp || 0), 0), level: end.skills[name]?.level ?? 1 }))
      .sort((x, y) => x.xp - y.xp || x.level - y.level)[0] || null

  // The biggest day, and the skill that made most of it.
  let bestDay = null
  if (daily) for (const d of days) if (d.xp > 0 && (!bestDay || d.xp > bestDay.xp)) bestDay = d
  const topOfDay = bestDay ? Object.entries(bestDay.skills).sort((x, y) => y[1] - x[1])[0] : null

  // The longest run of days with XP in a row, and how long the run that is on now is.
  let longest = { days: 0, start: null, end: null }
  let runStart = null
  if (daily) days.forEach((d, i) => {
    if (d.xp > 0) {
      if (runStart == null) runStart = i
      const len = i - runStart + 1
      if (len > longest.days) longest = { days: len, start: days[runStart].key, end: d.key }
    } else runStart = null
  })

  // Month by month (only the months the player was tracked for), and which weekday they play most.
  const months = MONTHS.map((label, m) => {
    const key = `${year}-${String(m + 1).padStart(2, '0')}`
    const inMonth = days.filter((d) => d.key.startsWith(key))
    return { key, label, xp: Math.round(inMonth.reduce((n, d) => n + d.spread, 0)), active: inMonth.length > 0 }
  })
  const busiestMonth = months.reduce((top, m) => (m.xp > (top?.xp || 0) ? m : top), null)
  const weekdayXp = new Map()
  if (daily) for (const d of days) if (d.xp > 0) weekdayXp.set(weekdayOf(d.key), (weekdayXp.get(weekdayOf(d.key)) || 0) + d.xp)
  const busiestWeekday = [...weekdayXp].sort((x, y) => y[1] - x[1])[0] || null

  // Each skill that got to 99 this year, and the day it happened (the first snapshot that showed it).
  const ninetyNines = []
  for (const name of skillNames) {
    const startLevel = start.skills?.[name]?.level ?? 1
    if (startLevel >= 99 || (end.skills[name]?.level ?? 0) < 99) continue
    const hit = list.find((r) => (r.skills?.[name]?.level ?? 0) >= 99)
    ninetyNines.push({ skill: name, day: hit ? localDay(hit.capturedAt) : null })
  }
  ninetyNines.sort((x, y) => String(x.day).localeCompare(String(y.day)))

  // Every big moment of the year, in the order it happened: each 99, 200M XP in a skill, a maxed account, and the total level and overall XP milestones passed.
  const dayWhen = (test) => {
    const hit = list.find(test)
    return hit ? localDay(hit.capturedAt) : null
  }
  const milestones = ninetyNines.map((n) => ({ kind: '99', skill: n.skill, day: n.day }))
  for (const name of skillNames) {
    if ((start.skills?.[name]?.xp ?? 0) >= TWO_HUNDRED_M || (end.skills[name]?.xp ?? 0) < TWO_HUNDRED_M) continue
    milestones.push({ kind: '200m', skill: name, day: dayWhen((r) => (r.skills?.[name]?.xp ?? 0) >= TWO_HUNDRED_M) })
  }
  const allNinetyNine = (r) => skillNames.length >= 23 && skillNames.every((n) => (r.skills?.[n]?.level ?? 0) >= 99)
  const maxed = allNinetyNine(end) && !allNinetyNine(start)
  if (maxed) milestones.push({ kind: 'max', day: dayWhen(allNinetyNine) })
  for (const n of TOTAL_LEVEL_STEPS) if ((start.overallLevel || 0) < n && (end.overallLevel || 0) >= n) milestones.push({ kind: 'total', value: n, day: dayWhen((r) => (r.overallLevel || 0) >= n) })
  for (const n of OVERALL_XP_STEPS) if (start.overallXp < n && end.overallXp >= n) milestones.push({ kind: 'xp', value: n, day: dayWhen((r) => r.overallXp >= n) })
  milestones.sort((x, y) => String(x.day).localeCompare(String(y.day)))
  for (const m of milestones) m.label = milestoneLabel(m)

  const result = {
    year,
    from,
    to,
    fullYear,
    complete: today > yearEnd,
    trackedDays,
    activeDays,
    totalXp,
    daily,
    xpPerActiveDay: daily ? Math.round(totalXp / activeDays) : 0,
    levelsGained,
    totalLevel: { start: start.overallLevel, end: end.overallLevel },
    skills: skills.slice(0, 5),
    leastSkill,
    skillCount: skills.length,
    bestDay: bestDay ? { day: bestDay.key, xp: bestDay.xp, skill: topOfDay ? topOfDay[0] : null, skillXp: topOfDay ? topOfDay[1] : 0 } : null,
    streak: longest,
    months,
    busiestMonth: busiestMonth && busiestMonth.xp > 0 ? { key: busiestMonth.key, label: busiestMonth.label, xp: busiestMonth.xp } : null,
    busiestWeekday: busiestWeekday ? { weekday: busiestWeekday[0], xp: busiestWeekday[1] } : null,
    ninetyNines,
    maxed,
    milestones,
    // The year's XP in the unit every player knows: how many skills' worth of a 99 it adds up to.
    ninetyNineWorths: Math.round((totalXp / XP_PER_99) * 10) / 10,
    usedHistory: history,
  }
  result.persona = personaFor(result)
  return result
}

const bigXp = (n) => (n >= 1e9 ? `${n / 1e9}B` : `${n / 1e6}M`)
/** A big moment in words: "99 Mining", "200M Attack XP", "Total level 2000". */
export function milestoneLabel(m) {
  switch (m.kind) {
    case '99':
      return `99 ${m.skill}`
    case '200m':
      return `200M ${m.skill} XP`
    case 'max':
      return 'Maxed: every skill at 99'
    case 'total':
      return `Total level ${m.value}`
    default:
      return `${bigXp(m.value)} overall XP`
  }
}

/** The one-line "type of player" the year earned: the first rule that fits, so each one means something. */
export function personaFor(w) {
  const top = w.skills[0]
  const bestShare = w.bestDay ? w.bestDay.xp / w.totalXp : 0
  const activeShare = w.activeDays / w.trackedDays
  if (w.maxed) return { key: 'completionist', title: 'The Completionist', line: 'Every skill at 99. Maxed.' }
  if (w.ninetyNines.length >= 3) return { key: 'maxer', title: 'The Maxer', line: `${w.ninetyNines.length} skills to 99 in one year.` }
  if (w.streak.days >= 30) return { key: 'marathoner', title: 'The Marathoner', line: `${w.streak.days} days in a row, without a break.` }
  if (activeShare >= 0.75 && w.trackedDays >= 30) return { key: 'grinder', title: 'The Grinder', line: `You trained on ${Math.round(activeShare * 100)}% of the days.` }
  if (top && top.share >= 0.6) return { key: 'specialist', title: 'The Specialist', line: `${Math.round(top.share * 100)}% of your XP went into ${top.skill}.` }
  if (bestShare >= 0.15 && w.activeDays >= 10) return { key: 'sprinter', title: 'The Sprinter', line: `One day made ${Math.round(bestShare * 100)}% of your year.` }
  if (w.skillCount >= 10 && top && top.share < 0.3) return { key: 'allrounder', title: 'The All-Rounder', line: `${w.skillCount} skills trained, none more than ${Math.round(top.share * 100)}% of the year.` }
  return { key: 'adventurer', title: 'The Adventurer', line: 'Every level counts.' }
}

/** The pictures that can be made of a year, in story order. A slide with nothing to say (no 99s, no streak) is left out. */
export function wrappedSlides(w) {
  if (!w) return []
  const slides = ['summary', 'xp', 'skill']
  if (w.bestDay) slides.push('day')
  if (w.streak.days >= 2) slides.push('streak')
  if (w.levelsGained > 0) slides.push('levels')
  if (w.ninetyNines?.length) slides.push('nines')
  // One passing milestone is not a slide of its own, unless it is a maxed account or 200M XP.
  const moments = (w.milestones || []).filter((m) => m.kind !== '99')
  if (moments.length >= 2 || moments.some((m) => m.kind === 'max' || m.kind === '200m')) slides.push('milestones')
  if (w.activities?.bosses) slides.push('bosses')
  if (w.activities?.extras) slides.push('extras')
  slides.push('persona')
  return slides
}
