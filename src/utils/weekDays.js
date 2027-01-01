// XP gained per game day (6 AM to 6 AM Eastern) over the last 7 days, oldest first, shared by the profile's Overview and the
// dashboard. Each snapshot's gain is credited to its own day, starting from the newest snapshot before the window, so the
// days add up to the same 7-day total as the stats table and a gap in older data can never be dumped onto one day. A gap in tracking itself (`gapFrom` on a snapshot) is
// skipped the same way, and the days it covered come back as `unavailable`.
// `snapshots` are the player's tracked snapshots, oldest first. Returns [] when there is not enough to draw.
import { addGameDays, gameDay, recentGameDays, startOfGameDay } from '@/utils/gameDay'
import { SKILL_NAMES, levelForSkill, xpForSkill } from '@/utils/osrsSkills'

// The snapshots the week is measured from: the newest one before the window (the starting point) and everything inside it.
function windowSnapshots(list, now) {
  const cutoff = startOfGameDay(now - 6 * 86_400_000)
  const firstInside = list.findIndex((s) => new Date(s.capturedAt).getTime() >= cutoff)
  if (firstInside < 0) return []
  return list.slice(Math.max(firstInside - 1, 0))
}

/**
 * How many days of real time the week's gains cover, for working out a pace. A game day resets at 6 AM, so counting seven
 * days would make a morning look like a day of nothing: instead the gains are divided by the time from the starting snapshot
 * to the newest one, so the pace holds steady through the day and moves a little with every hour played. At least one day
 * (a pace over a few hours is not worth much) and at most two weeks. Null when there is not enough to measure.
 */
export function paceSpanDays(snapshots, now = Date.now()) {
  const w = windowSnapshots(snapshots, now)
  if (w.length < 2) return null
  const span = (new Date(w[w.length - 1].capturedAt).getTime() - new Date(w[0].capturedAt).getTime()) / 86_400_000
  return Math.min(Math.max(span, 1), 14)
}

export function weekDaysFrom(snapshots, now = Date.now()) {
  const days = recentGameDays(7, now)
  const windowSnaps = windowSnapshots(snapshots, now)
  if (windowSnaps.length < 2) return []
  const byDay = new Map()
  const skillsByDay = new Map()
  const unavailable = new Set()
  const gaps = new Map()
  for (let i = 1; i < windowSnaps.length; i++) {
    const k = gameDay(windowSnaps[i].capturedAt)
    // The first snapshot after the player could not be tracked (off the hiscores for days, most likely a name change): what it gained since was not
    // gained on this day, so no day is credited with it, and the days in between show as unavailable.
    if (windowSnaps[i].gapFrom) {
      for (let d = addGameDays(gameDay(windowSnaps[i].gapFrom), 1); d < k; d = addGameDays(d, 1)) unavailable.add(d)
      // What was gained meanwhile, and when the player was last seen, for the line under the chart. Several gaps on one day add up (the earliest start stays).
      const was = gaps.get(k)
      gaps.set(k, { xp: (was?.xp || 0) + Math.max(windowSnaps[i].overallXp - windowSnaps[i - 1].overallXp, 0), since: was?.since || windowSnaps[i].gapFrom })
      continue
    }
    byDay.set(k, (byDay.get(k) || 0) + Math.max(windowSnaps[i].overallXp - windowSnaps[i - 1].overallXp, 0))
    const per = skillsByDay.get(k) || {}
    for (const name of SKILL_NAMES) {
      if (name === 'Overall') continue
      const gained = xpForSkill(windowSnaps[i], name) - xpForSkill(windowSnaps[i - 1], name)
      const levels = Math.max(levelForSkill(windowSnaps[i], name) - levelForSkill(windowSnaps[i - 1], name), 0)
      if (gained <= 0 && levels <= 0) continue
      const cur = per[name] || { skill: name, xp: 0, levels: 0 }
      cur.xp += Math.max(gained, 0)
      cur.levels += levels
      // Level and total XP as of the day's last snapshot (this loop runs oldest to newest, so the last write wins).
      cur.level = levelForSkill(windowSnaps[i], name)
      cur.total = xpForSkill(windowSnaps[i], name)
      per[name] = cur
    }
    skillsByDay.set(k, per)
  }
  // Every skill that gained that day, biggest first. The chart's hover box shows the top two, the day recap all of them.
  const skillsOf = (k) => Object.values(skillsByDay.get(k) || {}).filter((x) => x.xp > 0 || x.levels > 0).sort((a, b) => b.xp - a.xp)
  return days.map((d) => {
    const skills = skillsOf(d.key)
    return { key: d.key, label: d.label, xp: byDay.get(d.key) || 0, skills, topSkills: skills.slice(0, 2), unavailable: unavailable.has(d.key), gap: gaps.get(d.key) || null }
  })
}

/**
 * The player's pace for projecting dates: XP a day in each skill, averaged over the last seven COMPLETE game days (6 AM to 6 AM),
 * measured to the hour from the snapshots at those 6 AM edges. The game day in progress is left out of the average (a morning with
 * nothing played yet is not a day of nothing), and what was gained so far today comes back separately in `today`, so a projection can
 * count it against today. With fewer than seven days of history the days that exist are used (never fewer than one).
 * Two more readings of the same days: `typical` is what a day of training a skill has brought (the average of the days it was really trained;
 * a day with under a tenth of its best one is a leftover, not a training day), and `yesterday` what the last complete game day gained.
 * `recent` is the skills with XP today or in the two complete game days before it.
 * `snapshots` are tracked snapshots, oldest first. Returns { rates: Map(skill -> xp/day), today: Map(skill -> xp so far today),
 * typical: Map(skill -> xp on a day it is trained), yesterday: Map(skill -> xp), recent: Set(skill), days }, or null when there is nothing
 * before today to measure from.
 */
export function paceRates(snapshots, now = Date.now()) {
  const list = snapshots || []
  if (list.length < 2) return null
  const todayStart = startOfGameDay(now)
  const at = (t) => {
    // The newest snapshot at or before t, else the oldest one we have.
    let found = list[0]
    for (const s of list) {
      if (new Date(s.capturedAt).getTime() <= t) found = s
      else break
    }
    return found
  }
  const edge = at(todayStart)
  // Where each of the seven complete game days began, and where today did: edges[0] is today's start, edges[7] the oldest day's.
  // What was gained while the player could not be tracked is not part of their pace: the days before the newest snapshot that came back from such a gap
  // are measured from that snapshot instead.
  const gapSnap = [...list].reverse().find((s) => s.gapFrom && new Date(s.capturedAt).getTime() <= new Date(edge.capturedAt).getTime())
  const gapAt = gapSnap ? new Date(gapSnap.capturedAt).getTime() : -Infinity
  const clamp = (s) => (new Date(s.capturedAt).getTime() < gapAt ? gapSnap : s)
  const edges = [edge, ...[1, 2, 3, 4, 5, 6, 7].map((back) => clamp(at(startOfGameDay(new Date(`${addGameDays(gameDay(now), -back)}T12:00:00Z`).getTime()))))]
  const first = edges[7]
  const newest = list[list.length - 1]
  const spanMs = new Date(edge.capturedAt).getTime() - new Date(first.capturedAt).getTime()
  if (!(spanMs > 0)) return null
  // The real span (about seven days; longer when there is a gap in the history, so the average stays honest), at least one day.
  const days = Math.max(spanMs / 86_400_000, 1)
  const rates = new Map()
  const today = new Map()
  const typical = new Map()
  const yesterday = new Map()
  const recent = new Set()
  for (const name of SKILL_NAMES) {
    if (name === 'Overall') continue
    const byDay = [0, 1, 2, 3, 4, 5, 6].map((i) => Math.max(xpForSkill(edges[i], name) - xpForSkill(edges[i + 1], name), 0))
    const best = Math.max(...byDay)
    if (best > 0) {
      const trained = byDay.filter((xp) => xp >= best / 10)
      typical.set(name, trained.reduce((a, b) => a + b, 0) / trained.length)
    }
    if (byDay[0] > 0) yesterday.set(name, byDay[0])
    const gained = xpForSkill(edge, name) - xpForSkill(first, name)
    if (gained > 0) rates.set(name, gained / days)
    const sofar = xpForSkill(newest, name) - xpForSkill(edge, name)
    if (sofar > 0) today.set(name, sofar)
    if (sofar > 0 || byDay[0] > 0 || byDay[1] > 0) recent.add(name)
  }
  return { rates, today, typical, yesterday, recent, days }
}
