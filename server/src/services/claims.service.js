import { pool } from '../db.js'
import { generateClaimCode, normalizeClaimCode } from '../utils/claimCode.js'
import { parseAvailability, pingWaitMinutes } from '../utils/claimAvailability.js'
import { addNotification } from './inbox.service.js'
import { mailConfigured } from '../utils/mailer.js'
import { CLAIM_EMAIL_AFTER_HOURS } from '../utils/claimExpiryEmail.js'
import { onInviteeClaimed } from './friends.service.js'

// Who to message in game. Change it with CLAIM_CONTACT_RSN if the account ever changes.
export const claimContact = () => process.env.CLAIM_CONTACT_RSN || 'Dylanz297'

export const CLAIM_DAYS = 14
// How long a temporary grant lasts from the day it is given, and how many days each extension adds to its end date.
export const PROVISIONAL_DAYS = 3
export const PING_COOLDOWN_MINUTES = 30
const MAX_PENDING_PER_USER = 3
const MAX_OWNED_PER_USER = 5

/** An error that is safe to show as-is. */
export class ClaimError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}

const shape = (r) => ({
  id: r.id,
  status: r.status,
  player: { username: r.username, displayName: r.display_name, avatarV: r.avatar_v ? Number(r.avatar_v) : null },
  createdAt: r.created_at,
  expiresAt: r.expires_at,
  expired: r.status === 'pending' && new Date(r.expires_at) < new Date(),
  onlineFrom: r.online_from || null,
  onlineUntil: r.online_until || null,
  lastPingAt: r.last_ping_at || null,
  decidedAt: r.decided_at || null,
  provisionalUntil: r.status === 'verified' ? r.provisional_until || null : null,
})

/** Checks the availability part of a request body. Throws a ClaimError when it is not usable; null means no window. */
export function readAvailability(body) {
  const parsed = parseAvailability(body)
  if (!parsed.ok) throw new ClaimError(parsed.error, 400)
  return parsed.value
}

const CLAIM_SELECT = `SELECT c.*, p.username, p.display_name, u.email,
  (SELECT count(*)::int FROM claim_messages m WHERE m.claim_id = c.id) AS message_count,
  (SELECT count(*)::int FROM claim_messages m WHERE m.claim_id = c.id AND NOT m.from_owner AND m.read_at IS NULL) AS unread_for_owner,
  (SELECT count(*)::int FROM claim_messages m WHERE m.claim_id = c.id AND m.from_owner AND m.read_at IS NULL) AS unread_for_claimant,
  (SELECT extract(epoch from pp.avatar_updated_at)::bigint FROM profile_pages pp WHERE pp.player_id = p.id AND pp.avatar IS NOT NULL) AS avatar_v
  FROM profile_claims c
  JOIN players p ON p.id = c.player_id JOIN users u ON u.id = c.user_id`

async function ownerRow(playerId) {
  // A claim covers the name, so a normal and a Hardcore Worlds character of it have the same owner.
  const { rows } = await pool.query(
    `SELECT c.id, c.user_id, c.code, c.provisional_until, c.last_ping_at, u.last_seen_at FROM profile_claims c JOIN players p ON p.id = c.player_id
     JOIN users u ON u.id = c.user_id
     WHERE c.status = 'verified' AND p.username = (SELECT username FROM players WHERE id = $1) LIMIT 1`,
    [playerId],
  )
  return rows[0] || null
}

/** How many messages from the owner this claim's person has not opened yet. */
async function unreadFor(claimId) {
  const { rows } = await pool.query(`SELECT count(*)::int AS n FROM claim_messages WHERE claim_id = $1 AND from_owner AND read_at IS NULL`, [claimId])
  return rows[0].n
}

/**
 * What a visitor may see about a profile's claim. Anyone learns whether it is claimed (not by whom). A signed-in
 * person also learns whether it is theirs, and, if they have a claim waiting, their own code.
 */
export async function getClaimState(player, user) {
  const owner = await ownerRow(player.id)
  const state = { claimed: Boolean(owner), mine: 'none', contact: claimContact(), canPing: true }
  // Public on a claimed profile: when its owner was last on the site while signed in (never set for a browser that asks not to be tracked).
  // A temporary claim has not proved whose profile it is yet, so it says nothing.
  if (owner?.last_seen_at && !owner.provisional_until) state.lastActiveAt = new Date(owner.last_seen_at).toISOString()
  if (!user) return state
  if (owner && owner.user_id === user.id) {
    // A temporary owner still has to send their code in game, so they get it back along with the deadline.
    if (owner.provisional_until) return { ...state, unread: await unreadFor(owner.id), mine: 'owner', provisionalUntil: owner.provisional_until, code: owner.code, lastPingAt: owner.last_ping_at || null, pingWaitMinutes: pingWaitMinutes(owner.last_ping_at, PING_COOLDOWN_MINUTES) }
    return { ...state, mine: 'owner' }
  }
  if (owner) return { ...state, mine: 'taken' }
  const { rows } = await pool.query(`SELECT * FROM profile_claims WHERE user_id = $1 AND player_id = $2 AND status = 'pending'`, [user.id, player.id])
  const pending = rows[0]
  if (pending && new Date(pending.expires_at) > new Date()) {
    // A window that has already passed is not worth showing.
    const live = pending.online_until && new Date(pending.online_until) > new Date()
    const wait = pingWaitMinutes(pending.last_ping_at, PING_COOLDOWN_MINUTES)
    return {
      ...state,
      mine: 'pending',
      unread: await unreadFor(pending.id),
      code: pending.code,
      expiresAt: pending.expires_at,
      onlineFrom: live ? pending.online_from : null,
      onlineUntil: live ? pending.online_until : null,
      pingWaitMinutes: wait,
    }
  }
  return state
}

/** Minutes during which starting the same claim again does not tell the owner a second time. */
const REANNOUNCE_MINUTES = 30

/** Starts (or renews) a claim and returns the code to send in game. */
export async function startClaim(user, player) {
  if (await ownerRow(player.id)) throw new ClaimError('This profile has already been claimed.', 409)

  const { rows: owned } = await pool.query(`SELECT count(*)::int AS n FROM profile_claims WHERE user_id = $1 AND status = 'verified'`, [user.id])
  if (owned[0].n >= MAX_OWNED_PER_USER) throw new ClaimError(`An account can own up to ${MAX_OWNED_PER_USER} profiles.`, 400)

  const { rows: mine } = await pool.query(`SELECT * FROM profile_claims WHERE user_id = $1 AND status = 'pending'`, [user.id])
  const existing = mine.find((c) => c.player_id === player.id)
  if (existing && new Date(existing.expires_at) > new Date()) return { code: existing.code, expiresAt: existing.expires_at, created: false }
  // An old, expired claim for this profile is replaced by a fresh code.
  if (existing) await pool.query(`UPDATE profile_claims SET status = 'cancelled', decided_at = now() WHERE id = $1`, [existing.id])
  const live = mine.filter((c) => c.id !== existing?.id && new Date(c.expires_at) > new Date())
  if (live.length >= MAX_PENDING_PER_USER) throw new ClaimError(`You can have ${MAX_PENDING_PER_USER} claims waiting at once. Finish or cancel one first.`, 400)

  // The same account starting the same profile again soon after (cancelling and restarting, say) is a new claim but not new news: the owner has already
  // been told, so `announce` is false and the email and Discord message are not sent a second time.
  const { rowCount: recent } = await pool.query(
    `SELECT 1 FROM profile_claims WHERE user_id = $1 AND player_id = $2 AND created_at > now() - make_interval(mins => $3) LIMIT 1`,
    [user.id, player.id, REANNOUNCE_MINUTES],
  )
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const { rows } = await pool.query(
        `INSERT INTO profile_claims (user_id, player_id, code, expires_at) VALUES ($1, $2, $3, now() + make_interval(days => $4)) RETURNING code, expires_at`,
        [user.id, player.id, generateClaimCode(), CLAIM_DAYS],
      )
      return { code: rows[0].code, expiresAt: rows[0].expires_at, created: true, announce: recent === 0 }
    } catch (err) {
      if (err.code !== '23505') throw err
      // A code clash (rare) retries with a new code; a clash on the (account, profile) pair means a parallel request won.
      if (String(err.constraint).includes('user_player')) return startClaim(user, player)
    }
  }
  throw new ClaimError('Could not create a code, please try again.', 500)
}

/** Saves (or, with null, clears) the window in which the claimant will be in game. */
export async function saveAvailability(user, player, window) {
  const { rowCount } = await pool.query(
    `UPDATE profile_claims SET online_from = $3, online_until = $4 WHERE user_id = $1 AND player_id = $2 AND status = 'pending' AND expires_at > now()`,
    [user.id, player.id, window?.from ?? null, window?.until ?? null],
  )
  if (!rowCount) throw new ClaimError('Start the claim first, then say when you will be online.', 400)
}

/**
 * Lets the claimant nudge the owner at most once every PING_COOLDOWN_MINUTES. Returns the claim's window so the message can
 * mention it. Throws when there is no waiting claim or a ping went out too recently; release() undoes the stamp if the
 * message could not be delivered.
 */
export async function reservePing(user, player) {
  const { rows } = await pool.query(
    `UPDATE profile_claims SET last_ping_at = now()
     WHERE user_id = $1 AND player_id = $2 AND ((status = 'pending' AND expires_at > now()) OR (status = 'verified' AND provisional_until IS NOT NULL))
       AND (last_ping_at IS NULL OR last_ping_at < now() - make_interval(mins => $3))
     RETURNING id, online_from, online_until`,
    [user.id, player.id, PING_COOLDOWN_MINUTES],
  )
  if (!rows[0]) {
    const { rows: pending } = await pool.query(`SELECT last_ping_at FROM profile_claims WHERE user_id = $1 AND player_id = $2 AND ((status = 'pending' AND expires_at > now()) OR (status = 'verified' AND provisional_until IS NOT NULL))`, [user.id, player.id])
    if (!pending[0]) throw new ClaimError('Start the claim first.', 400)
    const wait = pingWaitMinutes(pending[0].last_ping_at, PING_COOLDOWN_MINUTES) || 1
    throw new ClaimError(`You already pinged recently. You can ping again in ${wait} minute${wait === 1 ? '' : 's'}.`, 429)
  }
  const claim = rows[0]
  return { id: claim.id, from: claim.online_from, until: claim.online_until, release: () => pool.query(`UPDATE profile_claims SET last_ping_at = NULL WHERE id = $1`, [claim.id]).catch(() => {}) }
}

export async function cancelClaim(user, player) {
  const { rowCount } = await pool.query(
    `UPDATE profile_claims SET status = 'cancelled', decided_at = now() WHERE user_id = $1 AND player_id = $2 AND status = 'pending'`,
    [user.id, player.id],
  )
  return rowCount > 0
}

/** Everything an account has claimed or is waiting on, newest first. */
export async function listMyClaims(user) {
  const { rows } = await pool.query(`${CLAIM_SELECT} WHERE c.user_id = $1 AND c.status IN ('pending', 'verified') ORDER BY c.created_at DESC`, [user.id])
  return rows.map((r) => ({ ...shape(r), unread: r.unread_for_claimant, ...((r.status === 'pending' && !shape(r).expired) || (r.status === 'verified' && r.provisional_until) ? { code: r.code } : {}) }))
}

// --- for the site owner --------------------------------------------------------------------------------------------

/**
 * The claim a code belongs to, for the owner to check before approving: a waiting one, or one that was temporarily granted and
 * still needs its code check. Null when no live claim has that code.
 */
export async function lookupByCode(rawCode) {
  const code = normalizeClaimCode(rawCode)
  if (!code) return null
  const { rows } = await pool.query(`${CLAIM_SELECT} WHERE c.code = $1 AND ((c.status = 'pending' AND c.expires_at > now()) OR (c.status = 'verified' AND c.provisional_until IS NOT NULL))`, [code])
  return rows[0] ? { ...shape(rows[0]), email: rows[0].email, userId: rows[0].user_id } : null
}

/** Approves the claim a code belongs to: that account now owns the profile. Returns the claim (with the owner's email). */
export async function approveByCode(admin, rawCode) {
  const claim = await lookupByCode(rawCode)
  if (!claim) throw new ClaimError('No waiting claim has that code. It may be wrong, expired or already used.', 404)
  if (claim.provisionalUntil) {
    // Already the owner for now: the code check makes it permanent.
    await pool.query(`UPDATE profile_claims SET provisional_until = NULL, decided_at = now(), decided_by = $2 WHERE id = $1 AND status = 'verified'`, [claim.id, admin.id])
    onInviteeClaimed(claim.userId)
    return { ...claim, provisionalUntil: null }
  }
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    // Any other claims for the same profile are closed; the unique index guarantees a single owner.
    await client.query(`UPDATE profile_claims SET status = 'rejected', decided_at = now(), decided_by = $2 WHERE player_id = (SELECT player_id FROM profile_claims WHERE id = $1) AND status = 'pending' AND id <> $1`, [claim.id, admin.id])
    await client.query(`UPDATE profile_claims SET status = 'verified', decided_at = now(), decided_by = $2 WHERE id = $1 AND status = 'pending'`, [claim.id, admin.id])
    await client.query('COMMIT')
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    if (err.code === '23505') throw new ClaimError('This profile already has an owner.', 409)
    throw err
  } finally {
    client.release()
  }
  // If this account came from a friend's invite, the two now follow each other (never awaited, never throws).
  onInviteeClaimed(claim.userId)
  return { ...claim, status: 'verified' }
}

/**
 * Lets a claimant in for now, before their code has been checked. A waiting claim becomes the profile's owner for PROVISIONAL_DAYS;
 * granting one that is already temporary adds PROVISIONAL_DAYS to its end date (an extension). The code stays on the claim so the check can still
 * finish it. Returns the claim, with the new deadline and its code.
 */
export async function grantProvisional(admin, id) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const { rows } = await client.query(`SELECT * FROM profile_claims WHERE id = $1 FOR UPDATE`, [id])
    const c = rows[0]
    const temporary = c?.status === 'verified' && c.provisional_until
    if (!c || (c.status !== 'pending' && !temporary)) throw new ClaimError('That claim is not waiting any more.', 404)
    if (c.status === 'pending') {
      // Another account's claim on the same profile is closed, the same as when a claim is fully approved.
      await client.query(`UPDATE profile_claims SET status = 'rejected', decided_at = now(), decided_by = $2 WHERE player_id = $3 AND status = 'pending' AND id <> $1`, [id, admin.id, c.player_id])
    }
    const { rows: done } = await client.query(
      `UPDATE profile_claims SET status = 'verified', provisional_until = greatest(now(), COALESCE(provisional_until, now())) + make_interval(days => $3), decided_at = now(), decided_by = $2 WHERE id = $1 RETURNING provisional_until`,
      [id, admin.id, PROVISIONAL_DAYS],
    )
    await client.query('COMMIT')
    onInviteeClaimed(c.user_id)
    const { rows: full } = await pool.query(`${CLAIM_SELECT} WHERE c.id = $1`, [id])
    // `code` is for the claimant's notice only: the route keeps it out of what the owner's page gets back.
    return { ...shape(full[0]), email: full[0].email, userId: full[0].user_id, code: full[0].code, provisionalUntil: done[0].provisional_until, extended: Boolean(temporary) }
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    if (err.code === '23505') throw new ClaimError('This profile already has an owner.', 409)
    throw err
  } finally {
    client.release()
  }
}

export async function rejectClaim(admin, id) {
  const { rows } = await pool.query(
    `UPDATE profile_claims c SET status = 'rejected', decided_at = now(), decided_by = $2 FROM players p
     WHERE c.id = $1 AND c.status = 'pending' AND p.id = c.player_id RETURNING c.user_id, p.username, p.display_name`,
    [id, admin.id],
  )
  if (!rows[0]) throw new ClaimError('That claim is not waiting any more.', 404)
  return { userId: rows[0].user_id, player: { username: rows[0].username, displayName: rows[0].display_name } }
}

export async function revokeClaim(admin, id) {
  const { rowCount } = await pool.query(`UPDATE profile_claims SET status = 'revoked', decided_at = now(), decided_by = $2 WHERE id = $1 AND status = 'verified'`, [id, admin.id])
  if (!rowCount) throw new ClaimError('That profile is not claimed any more.', 404)
}

/** Waiting and verified claims for the owner's page. Codes are left out on purpose: the owner types in the one they received. */
export async function adminOverview() {
  const { rows } = await pool.query(`${CLAIM_SELECT} WHERE c.status IN ('pending', 'verified') ORDER BY c.created_at DESC LIMIT 300`)
  // When the closing email went out (or is due), so the page can show when each waiting claim will close. `emailing` is false until
  // email is set up with the site's own sender: then no email goes out and claims keep their usual time.
  const all = rows.map((r) => ({
    ...shape(r),
    email: r.email,
    messageCount: r.message_count,
    unread: r.unread_for_owner,
    expiryEmailAt: r.expiry_email_at || null,
    emailDueAt: new Date(new Date(r.created_at).getTime() + CLAIM_EMAIL_AFTER_HOURS * 3_600_000).toISOString(),
  }))
  const temporary = (c) => c.status === 'verified' && c.provisionalUntil
  return { pending: all.filter((c) => c.status === 'pending'), provisional: all.filter(temporary), verified: all.filter((c) => c.status === 'verified' && !c.provisionalUntil), emailing: mailConfigured() && Boolean(process.env.NOTIFY_FROM) }
}

export async function countPending() {
  // Temporary grants count too: they are waiting for the code check.
  const { rows } = await pool.query(`SELECT count(*)::int AS n FROM profile_claims WHERE (status = 'pending' AND expires_at > now()) OR (status = 'verified' AND provisional_until IS NOT NULL)`)
  return rows[0].n
}

export const CLAIM_REMINDER_HOURS = 24

/**
 * Nudges everyone who started a claim a day ago (they have a code but it was never sent in game) with a notice in their
 * notification centre. One reminder per claim, ever: the claim's id is the notice's dedupe key, so running this every
 * hour is safe. Claims that expired, were approved or cancelled are left alone. Returns how many reminders were added.
 */
export async function remindStaleClaims() {
  const { rows } = await pool.query(
    `SELECT c.id, c.user_id, p.username, p.display_name FROM profile_claims c JOIN players p ON p.id = c.player_id
     WHERE c.status = 'pending' AND c.expires_at > now() AND c.created_at <= now() - make_interval(hours => $1)
     ORDER BY c.created_at ASC LIMIT 200`,
    [CLAIM_REMINDER_HOURS],
  )
  let added = 0
  for (const r of rows) {
    const ok = await addNotification(r.user_id, {
      type: 'claim_reminder',
      text: `Still want to claim ${r.display_name}? Send your code in game to finish.`,
      link: `/player/${encodeURIComponent(r.username)}`,
      dedupeKey: `claim-reminder:${r.id}`,
      subject: r.username,
    })
    if (ok) added++
  }
  return added
}

/**
 * "I'm online now": a notice in the app for the site owner's account(s), at the top of their bell. One per claim per cooldown
 * period, so a repeat ping refreshes nothing. Returns how many accounts were told.
 */
export async function notifyOwnersOfPing({ claimId, playerName }) {
  const { rows } = await pool.query(`SELECT id FROM users WHERE roles && ARRAY['admin', 'owner']::text[]`)
  const slot = Math.floor(Date.now() / (PING_COOLDOWN_MINUTES * 60_000))
  let told = 0
  for (const u of rows) {
    const ok = await addNotification(u.id, {
      type: 'claim_ping',
      text: `${playerName} is online now and waiting to send their claim code`,
      link: '/admin/claims',
      dedupeKey: `claim-ping:${claimId}:${slot}`,
    })
    if (ok) told++
  }
  return told
}
