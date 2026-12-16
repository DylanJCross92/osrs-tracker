import { pool } from '../db.js'
import { bragFor, summarizeStandings } from '../utils/wrappedStandings.js'

// Every player's year, boiled down to their title and XP (wrapped_standings), so one player's Wrapped can say where it stands among the rest.
// Filled by the nightly job (jobs/wrappedStandings.js) and read here.

const CACHE_MS = 600_000
const cache = new Map()

async function standingsFor(year) {
  const hit = cache.get(year)
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.value
  const { rows } = await pool.query(`SELECT persona, total_xp AS xp FROM wrapped_standings WHERE year = $1 AND persona IS NOT NULL`, [year])
  const value = summarizeStandings(rows)
  cache.set(year, { at: Date.now(), value })
  return value
}

/** The brag lines for one player's year. Never fails a Wrapped: with no standings to read there are simply no lines. */
export async function bragOf(player, wrapped) {
  if (!wrapped || player.mode === 'hardcore') return {}
  try {
    return bragFor(wrapped, await standingsFor(wrapped.year))
  } catch (err) {
    console.error('[wrapped] standings failed:', err.message)
    return {}
  }
}

/**
 * Brings the year's standings up to date: every player not looked at yet, and every one with a snapshot newer than when they were. One player at a
 * time with a breather between, so it does not crowd out people using the site. compute(player) -> their Wrapped or null. Returns how many were done.
 */
export async function refreshStandings(year, compute, { pauseMs = 120 } = {}) {
  const { rows } = await pool.query(
    `SELECT p.id, p.username, p.display_name, p.created_at, p.mode, p.wom_import_status
     FROM players p
     LEFT JOIN wrapped_standings w ON w.player_id = p.id AND w.year = $1
     JOIN LATERAL (SELECT max(captured_at) AS at FROM snapshots WHERE player_id = p.id) s ON s.at >= make_timestamptz($1, 1, 1, 0, 0, 0, 'America/New_York')
     WHERE p.mode = 'main' AND (w.player_id IS NULL OR s.at > w.computed_at)`,
    [year],
  )
  let done = 0
  for (const r of rows) {
    try {
      const w = await compute({ id: r.id, username: r.username, displayName: r.display_name, createdAt: r.created_at, mode: r.mode, womImportStatus: r.wom_import_status })
      // A player with not enough of a year yet is noted too (no title), so they are only looked at again once something new is saved for them.
      await pool.query(
        `INSERT INTO wrapped_standings (player_id, year, persona, total_xp, computed_at) VALUES ($1, $2, $3, $4, now())
         ON CONFLICT (player_id, year) DO UPDATE SET persona = EXCLUDED.persona, total_xp = EXCLUDED.total_xp, computed_at = now()`,
        [r.id, year, w?.persona.key ?? null, w?.totalXp ?? null],
      )
      done++
    } catch (err) {
      console.error(`[wrapped] standings for player ${r.id} failed:`, err.message)
    }
    if (pauseMs) await new Promise((resolve) => setTimeout(resolve, pauseMs))
  }
  cache.delete(year)
  return done
}
