import { pool } from '../db.js'
import { computeWrapped, wrappedSlides } from '../utils/wrapped.js'

// A year in review only moves when new snapshots land (about hourly), and every story view and share picture asks for it.
const CACHE_MS = 120_000
const cache = new Map()

/** The calendar year being asked for: a four digit year from 2020 to next year, else this year (in the app's time). */
export function wantedYear(raw, now = Date.now()) {
  const thisYear = new Date(now).getFullYear()
  const n = Number(raw)
  return Number.isInteger(n) && n >= 2020 && n <= thisYear + 1 ? n : thisYear
}

/** The year in numbers for a player (see utils/wrapped.js) with who it is for, or null when there is not a year to show yet. */
export async function getWrapped(player, year, { fresh = false } = {}) {
  const key = `${player.id}:${year}`
  const hit = cache.get(key)
  if (!fresh && hit && Date.now() - hit.at < CACHE_MS) return hit.value

  // From the last snapshot before the year (what it is measured from) to the end of it, with a day of slack either side for the 6 AM game day.
  const { rows } = await pool.query(
    `SELECT captured_at, overall_xp, overall_level, skills FROM snapshots
     WHERE player_id = $1 AND captured_at < make_timestamptz($2, 1, 1, 0, 0, 0, 'America/New_York') + interval '1 year' + interval '1 day'
     ORDER BY captured_at ASC`,
    [player.id, year],
  )
  const data = computeWrapped(
    rows.map((r) => ({ capturedAt: r.captured_at, overallXp: Number(r.overall_xp), overallLevel: r.overall_level, skills: r.skills })),
    { year, createdAt: player.createdAt },
  )
  const value = data ? { ...data, username: player.username, displayName: player.displayName, slides: wrappedSlides(data) } : null
  // While the Wise Old Man history is still coming in the answer changes by the second, so it is not kept.
  if (player.womImportStatus === 'pending' || player.womImportStatus === 'running') return value
  cache.set(key, { at: Date.now(), value })
  if (cache.size > 500) cache.delete(cache.keys().next().value)
  return value
}
