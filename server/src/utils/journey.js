// The climb to 99 in one skill, from a player's saved snapshots. Pure (no database, no clock), for Discover's "journey to 99".
import { localDay, diffDays } from './dates.js'

export const JOURNEY_LEVELS = [50, 70, 80, 90, 99]
const MAX_POINTS = 180
// A "best day" needs the saves either side to be close: across a longer gap, weeks of XP would count as one day.
const DAY_GAP_MS = 36 * 3_600_000

/**
 * rows: [{ at, xp, level }] for one skill, oldest first.
 * Returns { from, reachedAt, days, gained, bestDay, levels: [{ level, at }], points: [[ms, xp]] }, or { reachedAt: null, ... } when
 * there is no climb to show: not at 99, or already there when first saved (`before: true`).
 * A level already held at the first save has `at: null`.
 */
export function buildJourney(rows) {
  const list = (rows || []).filter((r) => Number.isFinite(r.xp) && r.xp >= 0 && Number.isFinite(r.level))
  const end = list.findIndex((r) => r.level >= 99)
  if (end <= 0) return { reachedAt: null, before: end === 0, from: null, days: 0, gained: 0, bestDay: null, levels: [], points: [] }
  // The climb starts at the last save before the XP first moved: saves from long before (a skill not yet trained, or not yet in the game) are not part of it.
  let start = 0
  while (start + 1 < end && list[start + 1].xp === list[0].xp) start++
  const climb = list.slice(start, end + 1)
  const first = climb[0]
  const last = climb[climb.length - 1]

  // What each game day added, counting only steps between saves that are close together.
  const gains = new Map()
  for (let i = 1; i < climb.length; i++) {
    if (new Date(climb[i].at) - new Date(climb[i - 1].at) > DAY_GAP_MS) continue
    const day = localDay(climb[i].at)
    gains.set(day, (gains.get(day) || 0) + Math.max(climb[i].xp - climb[i - 1].xp, 0))
  }
  let bestDay = null
  for (const [day, xp] of gains) if (xp > 0 && (!bestDay || xp > bestDay.xp)) bestDay = { day, xp }

  // The line: the first save, then the last of each day, thinned when there are very many.
  const byDay = new Map()
  for (const r of climb.slice(1)) byDay.set(localDay(r.at), r)
  const days = [...byDay.values()]
  const step = Math.ceil(days.length / MAX_POINTS) || 1
  const kept = [first, ...days.filter((_, i) => i % step === 0 || i === days.length - 1)]

  return {
    reachedAt: last.at,
    before: false,
    from: { at: first.at, level: first.level, xp: first.xp },
    days: diffDays(localDay(first.at), localDay(last.at)),
    gained: Math.max(last.xp - first.xp, 0),
    bestDay,
    levels: JOURNEY_LEVELS.map((level) => ({ level, at: first.level >= level ? null : climb.find((r) => r.level >= level).at })),
    points: kept.map((r) => [new Date(r.at).getTime(), r.xp]),
  }
}
