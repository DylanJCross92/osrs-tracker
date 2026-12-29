import { pool } from '../db.js'
import { fetchWomGroup } from './wiseOldMan.service.js'
import { ClanError, addMember, clanBySlug, createClan, memberCount, resolvePlayer } from './clans.service.js'
import { getPlayerByUsername } from './players.service.js'
import { MAX_MEMBERS } from '../utils/clans.js'
import { cleanGroup, importPermission, parseGroupRef } from '../utils/womGroupImport.js'
import { serialQueue } from '../utils/womImport.js'

// Turning a Wise Old Man group into a clan. The clan is made at once, with the people still to add kept in `clan_imports`; a job (jobs/clanImport.js)
// adds them in the background, because every name TickGains has not seen needs a hiscores check. Each member added also starts the same Wise Old
// Man history backfill any new player gets (players.service.js), one at a time, so their gains are not empty for a week.

const IMPORTS_PER_HOUR = 1
const GIVE_UP_AFTER_MS = 24 * 3_600_000
// A new name costs one hiscores request. A few are looked up at once, each pausing between its own, about the pace the hourly sync keeps (jobs/sync.js);
// one at a time took 10 to 15 minutes for a 500-member clan.
const BETWEEN_NEW_NAMES_MS = 1_200
const WORKERS = 3
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function loadGroup(input) {
  const id = parseGroupRef(input)
  if (!id) throw new ClanError('Paste the link to your Wise Old Man group (wiseoldman.net/groups/...), or its number.')
  const found = await fetchWomGroup(id)
  if (found.error === 'not-found') throw new ClanError('Wise Old Man has no group with that number. Check the link.', 404)
  if (found.error === 'busy') throw new ClanError('Wise Old Man is busy right now. Try again in a minute.', 503)
  if (found.error) throw new ClanError('Could not reach Wise Old Man. Try again in a few minutes.', 502)
  return { id, group: cleanGroup(found.group) }
}

// Only a leader, administrator or moderator of the group on Wise Old Man may bring it over, and TickGains has to know who they are: one of the players
// their account has claimed (verified in game, not the short hand-granted kind) has to hold that rank in the group. Site admins may import any group.
async function permissionFor(user, group) {
  if (user?.roles?.some((r) => r === 'admin' || r === 'owner')) return { allowed: true, reason: null, as: null, memberOf: [], leaders: [] }
  const { rows } = await pool.query(
    `SELECT p.username, p.display_name AS "displayName" FROM profile_claims pc JOIN players p ON p.id = pc.player_id
      WHERE pc.user_id = $1 AND pc.status = 'verified' AND pc.provisional_until IS NULL`,
    [user.id],
  )
  return importPermission(group, rows)
}

/** Why an import is refused, in words for the person who asked. */
function refusal(perm) {
  const who = perm.leaders.length ? ` Its leaders and moderators include ${perm.leaders.join(', ')}.` : ''
  if (perm.reason === 'claim') return `Only a leader or moderator of this group can import it, and TickGains has to know which player is yours. Claim your RuneScape name on TickGains first, then come back.${who}`
  const only = perm.memberOf.length ? ` ${perm.memberOf.join(', ')} ${perm.memberOf.length === 1 ? 'is' : 'are'} only a regular member of it.` : ' None of the players you have claimed is in the group.'
  return `Only a leader, administrator or moderator of this group on Wise Old Man can import it.${only}${who} Ask one of them to import it, or have your rank changed on Wise Old Man.`
}

/** What importing this group would do, without doing it: the clan's name and description, how many members, how many are moderators, and whether this account may. */
export async function previewWomGroup(input, user) {
  const { id, group } = await loadGroup(input)
  if (!group.members.length) throw new ClanError('That group has no members to import.')
  const perm = await permissionFor(user, group)
  return {
    canImport: perm.allowed,
    importAs: perm.as,
    blocked: perm.allowed ? null : { reason: perm.reason, message: refusal(perm), leaders: perm.leaders, memberOf: perm.memberOf },
    groupId: id,
    name: group.name,
    description: group.description,
    clanChat: group.clanChat,
    homeworld: group.homeworld,
    links: Object.keys(group.links),
    foundedAt: group.foundedAt,
    memberCount: group.members.length,
    moderators: group.members.filter((m) => m.role === 'mod').length,
    skipped: group.skipped.length,
  }
}

/** Makes the clan (the person importing is its owner) and queues the members. Returns { slug, name, memberCount }. */
export async function startWomImport(user, input) {
  const { rows: recent } = await pool.query(`SELECT count(*)::int AS n FROM clan_imports WHERE user_id = $1 AND created_at > now() - interval '1 hour'`, [user.id])
  if (recent[0].n >= IMPORTS_PER_HOUR) throw new ClanError('You imported a group a moment ago. Try again in an hour.', 429)
  const { id, group } = await loadGroup(input)
  if (!group.members.length) throw new ClanError('That group has no members to import.')
  // Nothing is made, queued or looked up until the person asking holds a leader rank in the group.
  const perm = await permissionFor(user, group)
  if (!perm.allowed) throw new ClanError(refusal(perm), 403)
  const clan = await createClan(user, { name: group.name, description: group.description, clanChat: group.clanChat, homeworld: group.homeworld }, { links: group.links, foundedAt: group.foundedAt })
  const row = await clanBySlug(clan.slug)
  await pool.query(
    `INSERT INTO clan_imports (clan_id, user_id, wom_group_id, total, pending, skipped) VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb)`,
    [row.id, user.id, id, group.members.length + group.skipped.length, JSON.stringify(group.members), JSON.stringify(group.skipped)],
  )
  return { slug: clan.slug, name: clan.name, memberCount: group.members.length }
}

/** How the latest import into this clan is going, or null when the clan was not imported. */
export async function importProgress(clanId) {
  const { rows } = await pool.query('SELECT * FROM clan_imports WHERE clan_id = $1 ORDER BY created_at DESC LIMIT 1', [clanId])
  const r = rows[0]
  if (!r) return null
  const { rows: hist } = await pool.query(
    `SELECT count(*)::int AS n FROM clan_members cm JOIN players p ON p.id = cm.player_id WHERE cm.clan_id = $1 AND p.wom_import_status IN ('pending', 'running')`,
    [clanId],
  )
  return {
    status: r.status,
    total: r.total,
    added: r.added,
    remaining: r.pending.length,
    skipped: r.skipped.slice(0, 200),
    skippedCount: r.skipped.length,
    historyFilling: hist[0].n,
    startedAt: r.created_at,
    finishedAt: r.finished_at,
  }
}

// One member: an existing player joins at once, a new name is looked up first. { added } or { skip: reason } or { retry } when the hiscores are not answering.
// `gate` runs the full-clan check and the insert one at a time, so workers working side by side cannot take the clan past its limit.
async function importOne(clan, item, gate) {
  try {
    let player = await getPlayerByUsername(item.rsn)
    if (!player) {
      player = await resolvePlayer(item.rsn, { background: true })
      await sleep(BETWEEN_NEW_NAMES_MS)
    }
    return await gate.add(async () => {
      if ((await memberCount(clan.id)) >= MAX_MEMBERS) return { skip: `The clan is full (${MAX_MEMBERS} members)` }
      await addMember(clan, player, null, item.role, { ...item, fromWom: true })
      return { added: true }
    })
  } catch (err) {
    if (err instanceof ClanError && err.status === 404) return { skip: 'Not found on the OSRS hiscores (renamed, banned or never ranked)' }
    if (err instanceof ClanError && err.status === 503) return { retry: true }
    console.error(`[clan-import] could not add "${item.rsn}":`, err.message)
    return { skip: 'Could not be added' }
  }
}

async function runImport(imp, deadline) {
  const { rows } = await pool.query('SELECT * FROM clans WHERE id = $1', [imp.clan_id])
  const clan = rows[0]
  if (!clan) {
    await pool.query(`UPDATE clan_imports SET status = 'failed', finished_at = now() WHERE id = $1`, [imp.id])
    return
  }
  let pending = imp.pending
  let skipped = imp.skipped
  let added = imp.added
  let dirty = 0
  const save = async () => {
    await pool.query('UPDATE clan_imports SET pending = $2::jsonb, skipped = $3::jsonb, added = $4 WHERE id = $1', [imp.id, JSON.stringify(pending), JSON.stringify(skipped), added])
    dirty = 0
  }
  // Workers take the next member nobody else has. A member stays in `pending` until it is done, so one that was in the middle of being added when
  // the server stopped is simply done again (an existing player joins at once, and joining twice changes nothing).
  const gate = serialQueue()
  const inFlight = new Set()
  let stopped = false
  async function worker() {
    while (!stopped && Date.now() < deadline) {
      const item = pending.find((p) => !inFlight.has(p))
      if (!item) return
      inFlight.add(item)
      const step = await importOne(clan, item, gate)
      inFlight.delete(item)
      if (step.retry) {
        stopped = true // the hiscores are down: leave the rest for the next pass
        return
      }
      pending = pending.filter((p) => p !== item)
      if (step.skip) skipped = [...skipped, { name: item.rsn, reason: step.skip }]
      else added++
      if (++dirty >= 5) await save()
    }
  }
  await Promise.all(Array.from({ length: Math.min(WORKERS, pending.length) }, worker))
  if (dirty) await save()
  if (!pending.length) await pool.query(`UPDATE clan_imports SET status = 'done', finished_at = now() WHERE id = $1`, [imp.id])
  else if (Date.now() - new Date(imp.created_at).getTime() > GIVE_UP_AFTER_MS) {
    const rest = pending.map((m) => ({ name: m.rsn, reason: 'Could not be checked in time' }))
    skipped = [...skipped, ...rest]
    pending = []
    await save()
    await pool.query(`UPDATE clan_imports SET status = 'failed', finished_at = now() WHERE id = $1`, [imp.id])
  }
}

/** One pass of the job: works through the running imports for up to `budgetMs`. */
export async function processClanImports(budgetMs = 50_000) {
  const { rows } = await pool.query(`SELECT * FROM clan_imports WHERE status = 'running' ORDER BY created_at LIMIT 3`)
  const deadline = Date.now() + budgetMs
  for (const imp of rows) {
    if (Date.now() >= deadline) break
    await runImport(imp, deadline)
  }
  return rows.length
}
