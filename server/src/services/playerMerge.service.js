import { pool } from '../db.js'
import { fetchHiscores, PlayerNotFoundError, HiscoresUnavailableError } from './osrsHiscores.service.js'
import { dropFromList, recordSnapshot, updatePlayerInList } from './players.service.js'
import { syncMilestonesSafe } from './milestones.service.js'
import { AuthError } from './auth.service.js'
import { cleanNewName, continuesFrom, lowerSkills } from '../utils/renameRules.js'
import { OFF_HISCORES_DAYS } from '../utils/hiscoresMiss.js'

// The site team's "change name": a player changed their name in game, so TickGains has the old profile (with the history, owner, followers) and
// often a second, newer profile under the new name. This moves everything the newer one has into the older one, renames it, and keeps the old name
// working (player_names). Unlike the owner's own rename (playerRename.service.js) it needs no claim, has no waiting period and can merge a
// profile that has its own followers or plans.

/** A problem that is safe to show the admin. */
export class MergeError extends AuthError {}

export const PAGE_SIZE = 50
const SORTS = {
  newest: 'p.created_at DESC, p.id DESC',
  name: 'lower(p.username), p.id',
  xp: 's.overall_xp DESC NULLS LAST, p.id',
  checked: 'p.last_checked_at DESC NULLS LAST, p.id',
}

// One row for each name: the normal character, or the Hardcore Worlds one for a name that only has that.
const ONE_PER_NAME = `(p.mode = 'main' OR NOT EXISTS (SELECT 1 FROM players m WHERE lower(m.username) = lower(p.username) AND m.mode = 'main'))`
const likeSafe = (s) => s.replace(/[\\%_]/g, '\\$&')
// A claim is on a name, so it counts whichever of that name's characters it was made on. A 3-day grant is 'verified' too.
const NAME_CLAIMS = `FROM profile_claims c JOIN players cp ON cp.id = c.player_id WHERE lower(cp.username) = lower(p.username) AND c.status = 'verified'`

/** Every player on the site (or only the claimed ones), a page at a time, found by their name or a name they used to have. */
export async function listAllPlayers({ q = '', sort = 'newest', page = 1, claimed = false, unavailable = false, queue = false } = {}) {
  const term = String(q ?? '').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 40)
  const at = Math.max(1, Math.floor(Number(page)) || 1)
  const params = []
  let where = ONE_PER_NAME
  // The review queue (profiles the owner could not verify) is its own list: they are in it, and not in the main one.
  where += queue ? ' AND p.nf_marked_at IS NOT NULL' : ' AND p.nf_marked_at IS NULL'
  if (claimed) where += ` AND EXISTS (SELECT 1 ${NAME_CLAIMS})`
  // Not found on the hiscores for days in a row (most likely renamed in game), the same rule as the "Not on hiscores" tag on a profile.
  if (unavailable) where += ` AND p.mode = 'main' AND p.not_found_days >= ${OFF_HISCORES_DAYS}`
  if (term) {
    params.push(`%${likeSafe(term)}%`)
    where += ` AND (lower(p.username) LIKE $1 OR EXISTS (SELECT 1 FROM player_names a WHERE a.player_id = p.id AND lower(a.username) LIKE $1))`
  }
  const count = await pool.query(`SELECT count(*)::int AS n, (SELECT count(*)::int FROM players WHERE nf_marked_at IS NOT NULL) AS queued FROM players p WHERE ${where}`, params)
  const { rows } = await pool.query(
    `SELECT p.id, p.username, p.display_name, p.mode, p.created_at, p.last_checked_at, p.last_xp_gain_at, p.not_found_days, p.not_found_since, p.nf_marked_at, s.overall_level, s.overall_xp,
            f.overall_level AS first_level, f.overall_xp AS first_xp,
            EXISTS (SELECT 1 FROM players h WHERE lower(h.username) = lower(p.username) AND h.mode <> p.mode) AS both,
            (SELECT u.email FROM users u WHERE u.id IN (SELECT c.user_id ${NAME_CLAIMS}) LIMIT 1) AS owner,
            (SELECT count(*)::int FROM follows f WHERE f.player_id = p.id) AS followers,
            (SELECT array_agg(a.display_name ORDER BY a.changed_at DESC) FROM player_names a WHERE a.player_id = p.id) AS old_names
     FROM players p
     LEFT JOIN LATERAL (SELECT overall_level, overall_xp FROM snapshots WHERE player_id = p.id ORDER BY captured_at DESC LIMIT 1) s ON true
     -- The first hiscores TickGains read itself: history imported from Wise Old Man is older than the day the player was added.
     LEFT JOIN LATERAL (SELECT overall_level, overall_xp FROM snapshots
       WHERE player_id = p.id AND captured_at >= p.created_at - interval '1 minute' AND overall_xp > 0 ORDER BY captured_at LIMIT 1) f ON true
     WHERE ${where}
     ORDER BY ${SORTS[sort] || SORTS.newest}
     LIMIT ${PAGE_SIZE} OFFSET ${(at - 1) * PAGE_SIZE}`,
    params,
  )
  return {
    total: count.rows[0].n,
    // How many profiles are waiting in the review queue.
    queued: count.rows[0].queued ?? 0,
    page: at,
    pageSize: PAGE_SIZE,
    players: rows.map((r) => ({
      id: r.id,
      username: r.username,
      displayName: r.display_name,
      mode: r.mode,
      hasBoth: r.both,
      level: r.overall_level ?? null,
      xp: r.overall_xp == null ? null : Number(r.overall_xp),
      // Gained since joining TickGains; null until the hiscores have been read.
      xpGained: r.first_xp == null ? null : Math.max(0, Number(r.overall_xp) - Number(r.first_xp)),
      levelsGained: r.first_level == null ? null : Math.max(0, r.overall_level - r.first_level),
      added: r.created_at,
      checked: r.last_checked_at,
      gained: r.last_xp_gain_at,
      owner: r.owner ?? null,
      followers: r.followers,
      oldNames: r.old_names ?? [],
      // Not on the hiscores for this many days in a row and since when, or null.
      // When the owner set it aside as not found (it is in the review queue), or null.
      markedNotFound: r.nf_marked_at ?? null,
      unavailable: r.mode === 'main' && r.not_found_days >= OFF_HISCORES_DAYS ? { days: r.not_found_days, since: r.not_found_since } : null,
    })),
  }
}

// Snapshots of the newer profile that belong to the older character: experience only goes up, so one with less XP than the older profile had
// before it, or more than it had after it, is someone else's (a name that was used by another person before). $1 older row, $2 newer row.
const ODD_ONE_OUT = `EXISTS (SELECT 1 FROM snapshots o WHERE o.player_id = $1
  AND ((o.captured_at <= n.captured_at AND o.overall_xp > n.overall_xp) OR (o.captured_at >= n.captured_at AND o.overall_xp < n.overall_xp)))`
// The same moment already in the older profile (both imported from Wise Old Man).
const SAME_MOMENT = 'EXISTS (SELECT 1 FROM snapshots o WHERE o.player_id = $1 AND o.captured_at = n.captured_at)'
const left = (mode) => (mode === 'main' ? `(${SAME_MOMENT} OR ${ODD_ONE_OUT})` : SAME_MOMENT)

async function rowsNamed(name, db = pool) {
  const { rows } = await db.query(`SELECT id, username, display_name, mode, created_at FROM players WHERE lower(username) = lower($1) ORDER BY (mode = 'main') DESC`, [name])
  return rows
}

/** What one side of a merge holds, for the admin to look over. */
async function summary(row) {
  const { rows } = await pool.query(
    `SELECT (SELECT count(*)::int FROM snapshots WHERE player_id = $1) AS snapshots,
            (SELECT min(captured_at) FROM snapshots WHERE player_id = $1) AS first,
            (SELECT max(captured_at) FROM snapshots WHERE player_id = $1) AS last,
            (SELECT overall_level FROM snapshots WHERE player_id = $1 ORDER BY captured_at DESC LIMIT 1) AS level,
            (SELECT overall_xp FROM snapshots WHERE player_id = $1 ORDER BY captured_at DESC LIMIT 1) AS xp,
            (SELECT u.email FROM profile_claims c JOIN users u ON u.id = c.user_id WHERE c.player_id = $1 AND c.status = 'verified' LIMIT 1) AS owner,
            (SELECT count(*)::int FROM follows WHERE player_id = $1) AS followers,
            (SELECT count(*)::int FROM profile_goals WHERE player_id = $1) AS goals,
            (SELECT count(*)::int FROM shown_plans WHERE player_id = $1) AS plans,
            (SELECT count(*)::int FROM clan_members WHERE player_id = $1) AS clans`,
    [row.id],
  )
  const r = rows[0]
  return { username: row.username, displayName: row.display_name, added: row.created_at, ...r, xp: r.xp == null ? null : Number(r.xp) }
}

async function verifiedOwner(playerId, db = pool) {
  const { rows } = await db.query(`SELECT user_id FROM profile_claims WHERE player_id = $1 AND status = 'verified' LIMIT 1`, [playerId])
  return rows[0]?.user_id ?? null
}

async function playerById(id) {
  const { rows } = await pool.query('SELECT id, username, display_name, mode, created_at FROM players WHERE id = $1', [Number(id) || 0])
  return rows[0] ?? null
}

/** Everything about a merge before it is done: both sides, warnings the admin can override and blockers that stop it. */
async function plan(fromId, rawNewName) {
  const newName = cleanNewName(rawNewName)
  if (!newName) throw new MergeError('That is not a name the game allows: up to 12 letters, numbers, spaces, hyphens or underscores.', 400)
  const chosen = await playerById(fromId)
  if (!chosen) throw new MergeError('That player is no longer on TickGains.', 404)
  if (newName === chosen.username) throw new MergeError('That is already this profile\'s name.', 400)

  const sameName = newName.toLowerCase() === chosen.username.toLowerCase()
  const from = await rowsNamed(chosen.username)
  const to = sameName ? [] : await rowsNamed(newName)
  const warnings = []
  const blockers = []
  let stats = null
  let odd = 0
  let notAnswering = false
  let notFound = false
  let verified = false

  for (const t of to) {
    const f = from.find((r) => r.mode === t.mode)
    if (!f) continue
    const a = await verifiedOwner(f.id)
    const b = await verifiedOwner(t.id)
    if (a && b && a !== b) blockers.push('Both profiles are claimed, by two different accounts. Release one claim under Profile claims first.')
    const n = await pool.query(`SELECT count(*)::int AS n FROM snapshots n WHERE n.player_id = $2 AND ${left(t.mode)}`, [f.id, t.id])
    odd += n.rows[0].n
  }

  if (!sameName) {
    const main = from.find((r) => r.mode === 'main') ?? from[0]
    const mode = main.mode
    try {
      stats = await fetchHiscores(newName, mode)
    } catch (err) {
      // The new name has to be checked against the hiscores before anything is merged: without them there is nothing to show it is the same character.
      if (err instanceof PlayerNotFoundError) notFound = true
      if (err instanceof PlayerNotFoundError) blockers.push(`"${newName}" is not on the hiscores, so it cannot be verified as the same character. Check the spelling; a new name can also take a while to show up.`)
      else if (err instanceof HiscoresUnavailableError) notAnswering = true
      else throw err
    }
    const latest = async (id) => (await pool.query('SELECT skills FROM snapshots WHERE player_id = $1 ORDER BY captured_at DESC LIMIT 1', [id])).rows[0]?.skills
    const before = await latest(main.id)
    const newer = to.find((r) => r.mode === mode)
    const after = stats?.skills ?? (newer ? await latest(newer.id) : null)
    // Is it the same character? Experience only goes up, so every skill must have at least as much XP under the new name as the profile already had.
    // A skill with less is a different character's stats: that stops the change, there is no going ahead anyway.
    const lower = before && after ? lowerSkills(before, after) : []
    if (lower.length) {
      const list = lower.slice(0, 3).map((l) => `${l.skill} ${l.after.toLocaleString('en-US')} against ${l.before.toLocaleString('en-US')}`).join(', ')
      blockers.push(`"${newName}" cannot be the same character as "${main.username}": it has less experience in ${lower.length === 1 ? 'a skill' : `${lower.length} skills`} (${list}${lower.length > 3 ? ', …' : ''}).`)
    } else if (!after) {
      // (Not being on the hiscores has its own message already.)
      if (!notFound) blockers.push(notAnswering ? 'The hiscores are not answering, so the new name cannot be verified right now. Try again in a few minutes.' : `"${newName}" could not be checked against anything, so it cannot be verified as the same character.`)
    } else if (!before) {
      warnings.push(`"${main.username}" has no saved stats to compare "${newName}" with, so nothing shows they are the same character.`)
    } else {
      verified = true
    }
    const { rows: alias } = await pool.query(
      `SELECT p.username FROM player_names a JOIN players p ON p.id = a.player_id
       WHERE lower(a.username) = lower($1) AND a.changed_at > now() - interval '365 days' AND NOT (a.player_id = ANY($2::int[]))`,
      [newName, [...from, ...to].map((r) => r.id)],
    )
    if (alias.length) warnings.push(`"${newName}" is an old name of ${alias[0].username}. Merging stops it from pointing there.`)
  }

  return { newName, chosen, from, to, stats, odd, warnings, blockers, verified }
}

/** What the admin is shown before pressing Merge. */
export async function mergePreview(fromId, rawNewName) {
  const p = await plan(fromId, rawNewName)
  const main = (rows) => rows.find((r) => r.mode === 'main') ?? rows[0]
  return {
    newName: p.newName,
    from: await summary(main(p.from)),
    to: p.to.length ? await summary(main(p.to)) : null,
    leftOut: p.odd,
    warnings: p.warnings,
    blockers: p.blockers,
    // Every skill has at least as much XP as the profile already had: likely the same character.
    verified: p.verified && !p.blockers.length,
  }
}

// Moves a table's rows from one player to another. `same` is what makes two rows the same thing: where the kept player already has one, the other
// is dropped. [] means a player has only one row; null means rows never clash.
async function move(db, table, keep, gone, same = null, column = 'player_id') {
  if (same) {
    const match = same.map((c) => ` AND k.${c} = t.${c}`).join('')
    await db.query(`DELETE FROM ${table} t WHERE t.${column} = $2 AND EXISTS (SELECT 1 FROM ${table} k WHERE k.${column} = $1${match})`, [keep, gone])
  }
  await db.query(`UPDATE ${table} SET ${column} = $1 WHERE ${column} = $2`, [keep, gone])
}

/** Everything the `gone` character has goes to the `keep` character, then `gone` is removed. Runs inside the caller's transaction. */
export async function foldInto(db, keep, gone, mode = 'main') {
  const ids = [keep, gone]
  await db.query(`DELETE FROM snapshots n WHERE n.player_id = $2 AND ${left(mode)}`, ids)
  await move(db, 'snapshots', keep, gone)
  await db.query('DELETE FROM activity_snapshots n WHERE n.player_id = $2 AND EXISTS (SELECT 1 FROM activity_snapshots o WHERE o.player_id = $1 AND o.captured_at = n.captured_at)', ids)
  await move(db, 'activity_snapshots', keep, gone)

  // A milestone both reached keeps the earlier date.
  await db.query(
    `UPDATE player_milestones k SET occurred_at = LEAST(k.occurred_at, g.occurred_at) FROM player_milestones g
     WHERE k.player_id = $1 AND g.player_id = $2 AND g.milestone_type = k.milestone_type AND g.skill = k.skill AND g.value = k.value`,
    ids,
  )
  await move(db, 'player_milestones', keep, gone, ['milestone_type', 'skill', 'value'])
  await move(db, 'milestone_cheers', keep, gone, ['milestone_type', 'skill', 'value', 'visitor_hash'])
  await move(db, 'celebration_seen', keep, gone, ['user_id', 'milestone_type', 'skill', 'value'])

  // Claims: a second waiting claim by the same account, or a second ownership by the same owner, is dropped. Two different owners stop the merge earlier.
  await db.query(
    `DELETE FROM profile_claims g WHERE g.player_id = $2 AND EXISTS (SELECT 1 FROM profile_claims k WHERE k.player_id = $1 AND k.status = g.status AND k.status IN ('pending', 'verified') AND k.user_id = g.user_id)`,
    ids,
  )
  await move(db, 'profile_claims', keep, gone)

  await move(db, 'follows', keep, gone, ['user_id'])
  await move(db, 'profile_pages', keep, gone, [])
  await db.query('DELETE FROM profile_goals WHERE player_id = $2 AND from_plan AND EXISTS (SELECT 1 FROM profile_goals WHERE player_id = $1 AND from_plan)', ids)
  await move(db, 'profile_goals', keep, gone)
  await move(db, 'profile_plans', keep, gone, [])
  await move(db, 'shown_plans', keep, gone, ['plan_id'])
  await move(db, 'plan_uses', keep, gone, ['plan_id', 'who'])
  await move(db, 'clan_members', keep, gone, ['clan_id'])
  await move(db, 'clan_join_requests', keep, gone, ['clan_id'])
  await move(db, 'competition_members', keep, gone, ['competition_id'])
  for (const table of ['shared_cards', 'discover_spotlights', 'daily_top_gainers', 'hardcore_events', 'campfire_says', 'player_names']) await move(db, table, keep, gone)
  await move(db, 'campfire_days', keep, gone, null, 'keeper_id')

  await db.query(
    `UPDATE players k SET created_at = LEAST(k.created_at, g.created_at), last_checked_at = GREATEST(k.last_checked_at, g.last_checked_at),
       last_xp_gain_at = GREATEST(k.last_xp_gain_at, g.last_xp_gain_at), badge = COALESCE(k.badge, g.badge),
       account_type = COALESCE(g.account_type, k.account_type), account_type_checked_at = GREATEST(k.account_type_checked_at, g.account_type_checked_at)
     FROM players g WHERE k.id = $1 AND g.id = $2`,
    ids,
  )
  await db.query('DELETE FROM players WHERE id = $1', [gone])
}

/**
 * Changes a player's name, merging in whatever is already tracked under the new one. `force` goes ahead despite the warnings (never despite a
 * blocker). Returns { username, merged }.
 */
export async function mergePlayers(admin, fromId, rawNewName, { force = false } = {}) {
  const p = await plan(fromId, rawNewName)
  if (p.blockers.length) throw new MergeError(p.blockers[0], 409)
  if (p.warnings.length && !force) throw new MergeError(p.warnings[0], 409, 'needs_force')

  const { newName, from, to, chosen } = p
  const sameName = newName.toLowerCase() === chosen.username.toLowerCase()
  const kept = []
  const gone = []
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    // Held until the end, so a sync or a second press cannot change these rows half way through.
    await client.query('SELECT id FROM players WHERE id = ANY($1::int[]) FOR UPDATE', [[...from, ...to].map((r) => r.id)])
    for (const t of to) {
      const f = from.find((r) => r.mode === t.mode)
      if (f) {
        await foldInto(client, f.id, t.id, t.mode)
        gone.push({ id: t.id, mode: t.mode })
      }
    }
    // Every row that now carries the name: the old profile's, plus a world only the newer one had.
    kept.push(...from, ...to.filter((t) => !from.some((f) => f.mode === t.mode)))
    if (!sameName) {
      const main = from.find((r) => r.mode === 'main') ?? from[0]
      await client.query('DELETE FROM player_names WHERE lower(username) = ANY($1::text[])', [[newName.toLowerCase(), main.username.toLowerCase()]])
      await client.query('INSERT INTO player_names (player_id, username, display_name, changed_by) VALUES ($1, $2, $3, $4)', [main.id, main.username, main.display_name, admin.id])
    }
    await client.query('UPDATE players SET username = $2, display_name = $2 WHERE id = ANY($1::int[])', [kept.map((r) => r.id), newName])
    await client.query('UPDATE notifications SET subject = $2 WHERE lower(subject) = lower($1)', [chosen.username, newName])
    await client.query('UPDATE shared_plans SET rsn = $2 WHERE lower(rsn) = lower($1)', [chosen.username, newName])
    // A corrected name takes the profile out of the review queue.
    await client.query('UPDATE players SET nf_marked_at = NULL, nf_marked_by = NULL WHERE id = ANY($1::int[])', [kept.map((r) => r.id)])
    await client.query('COMMIT')
  } catch (err) {
    await client.query('ROLLBACK')
    throw err
  } finally {
    client.release()
  }

  dropFromList(gone)
  const main = kept.find((r) => r.mode === 'main') ?? kept[0]
  if (p.stats) await recordSnapshot(main.id, p.stats).catch((err) => console.error(`[merge] first snapshot under "${newName}": ${err.message}`))
  for (const r of kept) {
    syncMilestonesSafe(r.id)
    await updatePlayerInList(r.id)
  }
  console.log(`[merge] "${chosen.username}" is now "${newName}" (player ${main.id}, ${gone.length} merged in, by account ${admin.id})`)
  return { username: newName, merged: gone.length > 0 }
}

/** The site owner sets a profile aside as "not found": its new name could not be verified. It leaves the main list for the review queue. */
export async function markNotFound(owner, playerId) {
  const { rows } = await pool.query('UPDATE players SET nf_marked_at = COALESCE(nf_marked_at, now()), nf_marked_by = $2 WHERE id = $1 RETURNING username', [playerId, owner.id])
  if (!rows[0]) throw new AuthError('That player is not tracked.', 404)
  return { username: rows[0].username }
}

/** Puts a profile from the review queue back in the main list. */
export async function unmarkNotFound(playerId) {
  const { rows } = await pool.query('UPDATE players SET nf_marked_at = NULL, nf_marked_by = NULL WHERE id = $1 RETURNING username', [playerId])
  if (!rows[0]) throw new AuthError('That player is not tracked.', 404)
  return { username: rows[0].username }
}
