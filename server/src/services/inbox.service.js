import { pool } from '../db.js'
import { isTypeMuted } from '../utils/noticeGroups.js'
import { emailNoticeIfWanted } from './alertEmail.service.js'

// The stored notification inbox (see the notifications table in schema.sql). Producers call addNotification; nothing
// here can throw into a visitor's request, because a notification must never break the action that caused it.

const MAX_TEXT = 200
// "Is online and waiting to send their claim code" is not a line of its own: it is folded into that claim's line under "Needs your attention"
// (see notifications.service.js), so the inbox and its unread number leave these out.
const NOT_A_CLAIM_PING = `(dedupe_key IS NULL OR dedupe_key NOT LIKE 'claim-ping:%')`
const KEEP_PER_USER = 200

/** Has this account switched off the group `type` belongs to? */
async function isMuted(userId, type) {
  try {
    const { rows } = await pool.query(`SELECT settings->'muteNotices' AS muted FROM users WHERE id = $1`, [userId])
    return isTypeMuted(type, rows[0]?.muted)
  } catch {
    return false
  }
}

/** Adds one notification. A repeat of the same dedupeKey for the same account is ignored. Returns true when added. */
export async function addNotification(userId, { type, text, link = '', dedupeKey = null, subject = null }) {
  try {
    if (await isMuted(userId, type)) return false
    const { rowCount } = await pool.query(
      `INSERT INTO notifications (user_id, type, text, link, dedupe_key, subject) VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT DO NOTHING`,
      [userId, String(type).slice(0, 40), String(text).slice(0, MAX_TEXT), String(link).slice(0, 300), dedupeKey, subject ? String(subject).slice(0, 12) : null],
    )
    if (rowCount) {
      // An account that asked for email alerts gets this one by email too (never awaited: it must not slow or break the request).
      emailNoticeIfWanted(userId, { type, text, link })
      // Keep the inbox from growing forever: the newest KEEP_PER_USER stay.
      pool.query(`DELETE FROM notifications WHERE user_id = $1 AND id NOT IN (SELECT id FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2)`, [userId, KEEP_PER_USER]).catch(() => {})
    }
    return rowCount > 0
  } catch (err) {
    console.error('[inbox] could not add notification:', err.message)
    return false
  }
}

/** The UTC calendar day as YYYY-MM-DD, for notices that are shown at most once a day. */
export const dayStamp = (date = new Date()) => date.toISOString().slice(0, 10)

/**
 * Like addNotification, but a notice with the same dedupeKey is updated instead of ignored: the first one is added, later ones
 * only refresh its text and link. It keeps its place in the list and its read state, so a figure that moves several times
 * a day (a weekly XP record, say) is one notice that always shows the latest number, not a new one each time.
 * Returns true when a new notice was added.
 */
export async function addOrRefreshNotification(userId, { type, text, link = '', dedupeKey, subject = null }) {
  try {
    if (await isMuted(userId, type)) return false
    const { rows } = await pool.query(
      `INSERT INTO notifications (user_id, type, text, link, dedupe_key, subject) VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (user_id, dedupe_key) WHERE dedupe_key IS NOT NULL DO UPDATE SET text = EXCLUDED.text, link = EXCLUDED.link
       RETURNING (xmax = 0) AS inserted`,
      [userId, String(type).slice(0, 40), String(text).slice(0, MAX_TEXT), String(link).slice(0, 300), dedupeKey, subject ? String(subject).slice(0, 12) : null],
    )
    const inserted = rows[0]?.inserted === true
    if (inserted) {
      emailNoticeIfWanted(userId, { type, text, link })
      pool.query(`DELETE FROM notifications WHERE user_id = $1 AND id NOT IN (SELECT id FROM notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2)`, [userId, KEEP_PER_USER]).catch(() => {})
    }
    return inserted
  } catch (err) {
    console.error('[inbox] could not add notification:', err.message)
    return false
  }
}

// A claim and a follow are on the name, so they cover both characters of it (a normal one and a Hardcore Worlds one): these look at every character with the
// same name as the player asked about.

/** The account that owns a profile (verified claim), or null. */
export async function ownerOfPlayer(playerId) {
  const { rows } = await pool.query(
    `SELECT c.user_id FROM profile_claims c JOIN players p ON p.id = c.player_id
     WHERE c.status = 'verified' AND p.username = (SELECT username FROM players WHERE id = $1) LIMIT 1`,
    [playerId],
  )
  return rows[0]?.user_id ?? null
}

/** Accounts that follow a player. */
export async function followersOfPlayer(playerId) {
  const { rows } = await pool.query(
    `SELECT DISTINCT f.user_id FROM follows f JOIN players p ON p.id = f.player_id
     WHERE p.username = (SELECT username FROM players WHERE id = $1)`,
    [playerId],
  )
  return rows.map((r) => r.user_id)
}

export async function listInbox(userId, limit = 50) {
  const { rows } = await pool.query(
    `SELECT id, type, text, link, subject, created_at, read_at FROM notifications WHERE user_id = $1 AND ${NOT_A_CLAIM_PING} ORDER BY created_at DESC LIMIT $2`,
    [userId, Math.min(Math.max(Number(limit) || 50, 1), 100)],
  )
  // Older notices have no subject; most link to the player they are about.
  const fromLink = (r) => {
    // A follower or congratulator who stayed anonymous ("Someone ...") links to the followed profile, so that link must not be read as them.
    if ((r.type === 'new_follower' || r.type === 'cheer') && /^someone\b/i.test(r.text)) return null
    const m = /^\/player\/([^/?#]+)/.exec(r.link || '')
    try {
      return m ? decodeURIComponent(m[1]) : null
    } catch {
      return null
    }
  }
  return rows.map((r) => ({ id: r.id, type: r.type, text: r.text, link: r.link, subject: r.subject || fromLink(r), createdAt: r.created_at, read: Boolean(r.read_at) }))
}

export async function unreadCount(userId) {
  const { rows } = await pool.query(`SELECT count(*)::int AS n FROM notifications WHERE user_id = $1 AND read_at IS NULL AND ${NOT_A_CLAIM_PING}`, [userId])
  return rows[0].n
}

/** Marks some (ids) or all notifications read. */
export async function markRead(userId, { ids = null, all = false } = {}) {
  if (all) {
    await pool.query('UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL', [userId])
    return
  }
  const clean = (Array.isArray(ids) ? ids : []).map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, 100)
  if (!clean.length) return
  await pool.query('UPDATE notifications SET read_at = now() WHERE user_id = $1 AND id = ANY($2::int[]) AND read_at IS NULL', [userId, clean])
}

/** The claims (ids) this account has an unread "online now" ping for. */
export async function claimsWithPing(userId) {
  const { rows } = await pool.query(
    `SELECT DISTINCT split_part(dedupe_key, ':', 2) AS claim_id FROM notifications WHERE user_id = $1 AND read_at IS NULL AND dedupe_key LIKE 'claim-ping:%'`,
    [userId],
  )
  return new Set(rows.map((r) => Number(r.claim_id)))
}

/** Marks every "online now" ping for one claim read: the owner opened the claim, so nothing about it is left to notice. */
export async function readClaimPings(userId, claimId) {
  const id = Number(claimId)
  if (!Number.isInteger(id) || id <= 0) return
  await pool.query(`UPDATE notifications SET read_at = now() WHERE user_id = $1 AND read_at IS NULL AND dedupe_key LIKE $2`, [userId, `claim-ping:${id}:%`])
}
