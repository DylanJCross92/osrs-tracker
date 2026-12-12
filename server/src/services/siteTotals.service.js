import { pool } from '../db.js'

// How much XP and how many levels TickGains has watched happen since it started tracking: for each character, its newest hiscores less the first
// ones TickGains read itself. History brought in from Wise Old Man is older than that first reading, so it does not count. Kept for ten minutes,
// since every player is looked at.
const TTL_MS = 10 * 60_000
let kept = null

// The first reading is the first snapshot from the moment the player was added (imported history is stamped before it). $-free: no input.
const SQL = `
  SELECT (SELECT min(created_at) FROM players) AS since,
         COALESCE(sum(GREATEST(l.overall_xp - f.overall_xp, 0)), 0) AS xp,
         COALESCE(sum(GREATEST(l.overall_level - f.overall_level, 0)), 0) AS levels,
         count(*) FILTER (WHERE l.overall_xp > f.overall_xp) AS players
  FROM players p
  CROSS JOIN LATERAL (SELECT overall_xp, overall_level FROM snapshots
    WHERE player_id = p.id AND captured_at >= p.created_at - interval '1 minute' AND overall_xp > 0 ORDER BY captured_at LIMIT 1) f
  CROSS JOIN LATERAL (SELECT overall_xp, overall_level FROM snapshots WHERE player_id = p.id ORDER BY captured_at DESC LIMIT 1) l`

/** { since, xp, levels, players } */
export async function siteTotals(now = Date.now()) {
  if (!kept || now - kept.at > TTL_MS) {
    const work = pool.query(SQL).then(({ rows: [r] }) => ({ since: r.since, xp: Number(r.xp), levels: Number(r.levels), players: Number(r.players) }))
    // Everyone asking at once shares the one query; a failed one is not kept.
    kept = { at: now, work }
    work.catch(() => (kept = null))
  }
  return kept.work
}

/** For tests. */
export const forgetSiteTotals = () => (kept = null)
