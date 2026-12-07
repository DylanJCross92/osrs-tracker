import { pool } from '../db.js'

// Old names of renamed profiles. Kept apart from players.service.js so it can use this without the two importing each other.
// An old name answers for a year; after that the name is free for whoever has it now.
const FRESH = `a.changed_at > now() - interval '365 days'`

/** The current name of the profile that used to be called this, or null. */
export async function currentNameFor(oldName) {
  const { rows } = await pool.query(
    `SELECT p.username FROM player_names a JOIN players p ON p.id = a.player_id WHERE lower(a.username) = lower($1) AND ${FRESH} LIMIT 1`,
    [String(oldName ?? '')],
  )
  return rows[0]?.username ?? null
}

/** Several old names at once: { oldNameLowercase: currentName } for the ones that were renamed. */
export async function currentNamesFor(names) {
  const wanted = [...new Set(names.map((n) => String(n).toLowerCase()))]
  if (!wanted.length) return {}
  const { rows } = await pool.query(
    `SELECT lower(a.username) AS old, p.username FROM player_names a JOIN players p ON p.id = a.player_id WHERE lower(a.username) = ANY($1::text[]) AND ${FRESH}`,
    [wanted],
  )
  return Object.fromEntries(rows.map((r) => [r.old, r.username]))
}
