import { pool } from '../db.js'
import { fetchHiscores, PlayerNotFoundError, HiscoresUnavailableError } from './osrsHiscores.service.js'
import { recordSnapshot, updatePlayerInList } from './players.service.js'
import { ClaimError } from './claims.service.js'
import { cleanNewName, continuesFrom, renameWaitDays } from '../utils/renameRules.js'

// The owner of a claimed profile renames it after an in-game name change. History, goals, followers and the claim stay on the same profile (they
// all point at its id, the name is just a label); the old name is kept in player_names so links and saved names still find it. See also
// services/playerAliases.service.js. The owner already proved the profile is theirs with the claim code, so this does not need another one: it
// only has to be sure the new name really is the same character (see utils/renameRules.js).

/** What the person sees about renaming: whether they can, and when they can next. */
export async function renameState(user, player) {
  const owner = await ownerOf(user, player)
  const last = await lastRename(player.id)
  return { canRename: Boolean(owner), waitDays: renameWaitDays(last) }
}

async function ownerOf(user, player) {
  if (!user) return false
  const { rows } = await pool.query(
    `SELECT 1 FROM profile_claims c JOIN players p ON p.id = c.player_id
     WHERE c.status = 'verified' AND c.provisional_until IS NULL AND c.user_id = $1 AND lower(p.username) = lower($2) LIMIT 1`,
    [user.id, player.username],
  )
  return rows.length > 0
}

async function lastRename(playerId) {
  const { rows } = await pool.query('SELECT max(changed_at) AS at FROM player_names WHERE player_id = ANY($1::int[])', [await sameNameIds(playerId)])
  return rows[0]?.at ?? null
}

/** The ids of every character with this profile's name (normal and Hardcore Worlds). */
async function sameNameIds(playerId) {
  const { rows } = await pool.query('SELECT id FROM players WHERE lower(username) = (SELECT lower(username) FROM players WHERE id = $1)', [playerId])
  return rows.map((r) => r.id)
}

/** Does this tracked row hold anything a person would miss (an owner, followers, a plan, a clan)? An empty one is only a stub made by a search. */
async function hasOwnData(ids) {
  const { rows } = await pool.query(
    `SELECT EXISTS (SELECT 1 FROM profile_claims WHERE player_id = ANY($1) AND status IN ('pending', 'verified'))
         OR EXISTS (SELECT 1 FROM follows WHERE player_id = ANY($1))
         OR EXISTS (SELECT 1 FROM profile_pages WHERE player_id = ANY($1))
         OR EXISTS (SELECT 1 FROM profile_goals WHERE player_id = ANY($1))
         OR EXISTS (SELECT 1 FROM profile_plans WHERE player_id = ANY($1))
         OR EXISTS (SELECT 1 FROM shown_plans WHERE player_id = ANY($1))
         OR EXISTS (SELECT 1 FROM clan_members WHERE player_id = ANY($1))
         OR EXISTS (SELECT 1 FROM competition_members WHERE player_id = ANY($1)) AS yes`,
    [ids],
  )
  return rows[0].yes
}

/**
 * Renames a claimed profile to its new in-game name. Returns { username, displayName }. Throws ClaimError (safe to show) when it cannot.
 * Only the account that owns the profile (not a temporary owner) may do it. `skipWait` is for the RuneLite plugin, which has seen the game's own
 * account change names (see services/runeliteRename.service.js), so the waiting period meant to slow down repeat attempts does not apply.
 */
export async function renameProfile(user, player, rawNewName, { skipWait = false } = {}) {
  const newName = cleanNewName(rawNewName)
  if (!newName) throw new ClaimError('That is not a name the game allows: up to 12 letters, numbers, spaces, hyphens or underscores.', 400)
  if (!(await ownerOf(user, player))) throw new ClaimError('Only the owner of a claimed profile can rename it.', 403)

  const sameName = newName.toLowerCase() === player.username.toLowerCase()
  const ids = await sameNameIds(player.id)
  let strangers = []
  let fetched = null

  if (!sameName) {
    const wait = skipWait ? 0 : renameWaitDays(await lastRename(player.id))
    if (wait > 0) throw new ClaimError(`This profile was renamed lately. You can rename it again in ${wait} day${wait === 1 ? '' : 's'}.`, 429)

    // The name must not belong to another profile: tracked now, or the old name of someone else's (for a year).
    const { rows: taken } = await pool.query('SELECT id, mode FROM players WHERE lower(username) = lower($1)', [newName])
    const { rows: aliased } = await pool.query(
      `SELECT player_id FROM player_names WHERE lower(username) = lower($1) AND changed_at > now() - interval '365 days' AND NOT (player_id = ANY($2::int[]))`,
      [newName, ids],
    )
    if (aliased.length) throw new ClaimError('That name was used by another profile on TickGains lately.', 409)
    const others = taken.filter((r) => !ids.includes(r.id))
    if (others.length && (await hasOwnData(others.map((r) => r.id)))) {
      throw new ClaimError(`"${newName}" is already a profile on TickGains with its own owner, followers or plans, so it cannot be merged automatically. Message us and we will sort it out.`, 409)
    }
    strangers = others.map((r) => r.id)

    // It has to be the same character: on the hiscores now, with at least the experience this profile already had.
    let stats
    try {
      stats = await fetchHiscores(newName, 'main')
    } catch (err) {
      if (err instanceof PlayerNotFoundError) throw new ClaimError(`"${newName}" is not on the hiscores yet. After a name change it can take a little while to show up there, try again soon.`, 404)
      if (err instanceof HiscoresUnavailableError) throw new ClaimError('The hiscores are not answering right now. Please try again in a few minutes.', 503)
      throw err
    }
    const { rows: prev } = await pool.query('SELECT skills FROM snapshots WHERE player_id = $1 ORDER BY captured_at DESC LIMIT 1', [player.id])
    if (prev[0] && !continuesFrom(prev[0].skills, stats.skills)) {
      throw new ClaimError(`The stats under "${newName}" have less experience than this profile already had, so they look like a different character.`, 409)
    }
    fetched = stats
  }

  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    if (!sameName) {
      // An empty stub made by someone searching the new name goes away (its history is a few snapshots of the same character).
      if (strangers.length) await client.query('DELETE FROM players WHERE id = ANY($1::int[])', [strangers])
      // Going back to a name this profile had before: it is the profile's own again, not an old name.
      await client.query('DELETE FROM player_names WHERE lower(username) = lower($1)', [newName])
      await client.query(
        'INSERT INTO player_names (player_id, username, display_name, changed_by) VALUES ($1, $2, $3, $4)',
        [player.id, player.username, player.displayName, user.id],
      )
    }
    await client.query('UPDATE players SET username = $2, display_name = $2 WHERE id = ANY($1::int[])', [ids, newName])
    await client.query('COMMIT')
  } catch (err) {
    await client.query('ROLLBACK')
    if (err.code === '23505') throw new ClaimError('That name has just been taken. Please try another.', 409)
    throw err
  } finally {
    client.release()
  }

  if (fetched) await recordSnapshot(player.id, fetched).catch((err) => console.error(`[rename] first snapshot under "${newName}": ${err.message}`))
  for (const id of ids) await updatePlayerInList(id)
  console.log(`[rename] "${player.username}" is now "${newName}" (player ${player.id}, by account ${user.id})`)
  return { username: newName, displayName: newName }
}
