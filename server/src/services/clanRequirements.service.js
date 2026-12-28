import { pool } from '../db.js'
import { getPlayerByUsername } from './players.service.js'
import { cleanRequirements, evaluateRequirements, shapeRequirements } from '../utils/joinRequirements.js'

// What a clan asks of people who want to join, and how a player measures up. The numbers are the newest hiscores check TickGains holds for the player.

/** Saves a clan's requirements (owner only, checked by the route). Returns the shaped value, or throws { message } for a bad one. */
export async function setRequirements(clan, body, ErrorClass) {
  const parsed = cleanRequirements(body)
  if (!parsed.ok) throw new ErrorClass(parsed.error)
  await pool.query('UPDATE clans SET join_requirements = $2::jsonb WHERE id = $1', [clan.id, JSON.stringify(parsed.value)])
  return shapeRequirements(parsed.value)
}

/** Map of player id to { overallLevel, skills, activities } from the newest snapshots. activities is null when the player has never had one saved. */
export async function statsForPlayers(playerIds) {
  const out = new Map()
  if (!playerIds.length) return out
  const [snaps, acts, types] = await Promise.all([
    pool.query('SELECT DISTINCT ON (player_id) player_id, overall_level, skills FROM snapshots WHERE player_id = ANY($1::int[]) ORDER BY player_id, captured_at DESC', [playerIds]),
    pool.query('SELECT DISTINCT ON (player_id) player_id, activities FROM activity_snapshots WHERE player_id = ANY($1::int[]) ORDER BY player_id, captured_at DESC', [playerIds]),
    pool.query('SELECT id, account_type FROM players WHERE id = ANY($1::int[])', [playerIds]),
  ])
  const typeOf = new Map(types.rows.map((r) => [r.id, r.account_type || null]))
  for (const r of snaps.rows) out.set(r.player_id, { overallLevel: r.overall_level, accountType: typeOf.get(r.player_id) || null, skills: r.skills, activities: null })
  for (const r of acts.rows) if (out.has(r.player_id)) out.get(r.player_id).activities = r.activities
  return out
}

/** The requirements measured against a player: { requirements, checks } where checks is null when the player is not known yet. */
export async function checkPlayer(clan, username) {
  const requirements = shapeRequirements(clan.join_requirements)
  const player = await getPlayerByUsername(username)
  if (!player) return { requirements, checks: null }
  const stats = (await statsForPlayers([player.id])).get(player.id)
  return { requirements, checks: stats ? evaluateRequirements(requirements.items, stats) : null }
}

/** For each of these player ids, its checks (a Map). Players with nothing tracked get null. */
export async function checksForPlayers(clan, playerIds) {
  const items = shapeRequirements(clan.join_requirements).items
  const out = new Map()
  if (!items.length) return out
  const stats = await statsForPlayers(playerIds)
  for (const id of playerIds) out.set(id, stats.has(id) ? evaluateRequirements(items, stats.get(id)) : null)
  return out
}
