import { pool } from '../db.js'
import { APP_TIMEZONE, DAY_START_HOUR } from '../utils/dates.js'
import { computeWrapped, wrappedSlides } from '../utils/wrapped.js'
import { wrappedActivities } from '../utils/wrappedActivities.js'
import { bragOf } from './wrappedStandings.service.js'

// A year in review only moves when new snapshots land (about hourly), and every story view and share picture asks for it.
const CACHE_MS = 120_000
const cache = new Map()

/** The calendar year being asked for: a four digit year from 2020 to next year, else this year (in the app's time). */
/** The year the Wrapped page is about: the one that just ended during January, else this one. The same rule as the app's wrappedSeason. */
export function seasonYear(now = new Date()) {
  return now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear()
}

export function wantedYear(raw, now = Date.now()) {
  const thisYear = new Date(now).getFullYear()
  const n = Number(raw)
  return Number.isInteger(n) && n >= 2020 && n <= thisYear + 1 ? n : thisYear
}

// The two readings of a player's boss, clue and minigame scores that a year is told from: the newest one up to its end, and the one it is measured
// from (the last before it began, else the first in it). A reading is only saved when a score changes, so an older one still holds.
async function activityYear(playerId, year) {
  const yearStart = `make_timestamptz($2, 1, 1, ${DAY_START_HOUR}, 0, 0, $3)`
  const one = async (where, order) => {
    const { rows } = await pool.query(`SELECT captured_at, activities FROM activity_snapshots WHERE player_id = $1 AND ${where} ORDER BY captured_at ${order} LIMIT 1`, [playerId, year, APP_TIMEZONE])
    return rows[0] ? { capturedAt: rows[0].captured_at, activities: rows[0].activities } : null
  }
  const latest = await one(`captured_at < ${yearStart} + interval '1 year'`, 'DESC')
  if (!latest) return null
  const before = await one(`captured_at < ${yearStart}`, 'DESC')
  const base = before || (await one(`captured_at >= ${yearStart}`, 'ASC'))
  return wrappedActivities({ base, latest, fromStart: !!before })
}

/** The year in numbers for a player (see utils/wrapped.js) with who it is for, or null when there is not a year to show yet. */
export async function getWrapped(player, year, { fresh = false, keep = true } = {}) {
  const key = `${player.id}:${year}`
  const hit = cache.get(key)
  if (!fresh && hit && Date.now() - hit.at < CACHE_MS) return hit.value

  // From the last snapshot before the year (what it is measured from) to the end of it, with a day of slack either side for the 6 AM game day.
  const { rows } = await pool.query(
    `SELECT captured_at, overall_xp, overall_level, skills, gap_from FROM snapshots
     WHERE player_id = $1 AND captured_at < make_timestamptz($2, 1, 1, 0, 0, 0, 'America/New_York') + interval '1 year' + interval '1 day'
     ORDER BY captured_at ASC`,
    [player.id, year],
  )
  const data = computeWrapped(
    rows.map((r) => ({ capturedAt: r.captured_at, overallXp: Number(r.overall_xp), overallLevel: r.overall_level, skills: r.skills, gapFrom: r.gap_from })),
    { year, createdAt: player.createdAt },
  )
  let value = null
  if (data) {
    data.activities = await activityYear(player.id, year)
    value = { ...data, username: player.username, displayName: player.displayName, slides: wrappedSlides(data) }
    value.brag = await bragOf(player, value)
  }
  // While the Wise Old Man history is still coming in the answer changes by the second, so it is not kept.
  if (!keep || player.womImportStatus === 'pending' || player.womImportStatus === 'running') return value
  cache.set(key, { at: Date.now(), value })
  if (cache.size > 500) cache.delete(cache.keys().next().value)
  return value
}
