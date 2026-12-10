import { pool } from '../db.js'

// The profile theme players are wearing, for the places that show it beside their picture or on their share images. Like the profile itself, a theme
// only shows while the profile is claimed (see profilePages.service.js).

const WORN = `FROM profile_pages pp JOIN players p ON p.id = pp.player_id
  WHERE pp.theme IS NOT NULL
    AND EXISTS (SELECT 1 FROM profile_claims c JOIN players claimed ON claimed.id = c.player_id WHERE claimed.username = p.username AND c.status = 'verified')`

/** What this player is wearing, as { key, trimmed }, or null. `trimmed`: 99 in two or more skills, so a skill cape has its gold trim. */
export async function wornThemeOf(playerId) {
  const { rows } = await pool.query(
    `SELECT pp.theme, (SELECT skills FROM snapshots WHERE player_id = pp.player_id ORDER BY captured_at DESC LIMIT 1) AS skills ${WORN} AND pp.player_id = $1`,
    [playerId],
  )
  if (!rows[0]) return null
  const nines = Object.entries(rows[0].skills || {}).filter(([name, s]) => name !== 'Overall' && s?.level >= 99).length
  return { key: rows[0].theme, trimmed: nines >= 2 }
}

/** Everyone wearing one: { "<lowercase username>": "<theme key>" }. A name in two game modes gives the main account's. */
export async function allWornThemes() {
  const { rows } = await pool.query(`SELECT lower(p.username) AS username, pp.theme ${WORN} ORDER BY (p.mode = 'main')`)
  return Object.fromEntries(rows.map((r) => [r.username, r.theme]))
}
