import { pool } from '../db.js'
import { addNotification, dayStamp } from './inbox.service.js'
import { listPlayers } from './players.service.js'
import { renderEmail } from '../utils/emailTemplate.js'
import { mailConfigured, sendMail } from '../utils/mailer.js'

export class FriendError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}

// Friends and invites. A claimed player shares an invite link (/invite/<name>); a visitor who arrives through it and later signs up is recorded in
// friend_invites, and when their own profile claim becomes verified the two accounts become friends. Friendship is its own thing, stored in
// friendships and made only by accepting a friend request or by joining through an invite link: following someone (or each other) never makes
// two players friends. Becoming friends also makes the two follow each other, but Unfriend only ends the friendship and leaves follows alone.

const NAME_RE = /^[A-Za-z0-9 _-]{1,12}$/
const SOURCES = ['invite', 'challenge']
const INVITES_LISTED = 200
const REQUESTS_PER_DAY = 10
const REREQUEST_DAYS = 30
const EMAILS_PER_DAY = 3
const DAY_MS = 86_400_000
const FRIENDS_LISTED = 200

// An account's first verified claim (a hand-granted provisional claim is a verified row too).
const FIRST_CLAIM = `SELECT p.id, p.username, p.display_name, p.mode FROM profile_claims c JOIN players p ON p.id = c.player_id
  WHERE c.user_id = $1 AND c.status = 'verified' ORDER BY c.decided_at ASC, c.id ASC LIMIT 1`

const shape = (r) => (r ? { id: r.id, username: r.username, displayName: r.display_name, mode: r.mode || 'main' } : null)

/**
 * The profile an account owns: { id, username, displayName, mode }, or null. An account can own several: `preferred` is the name of the one it is using
 * (the selected profile in the app), used when the account really owns it; else its first claim.
 */
export async function claimedPlayerOf(userId, preferred = null) {
  const want = String(preferred || '').trim()
  if (NAME_RE.test(want)) {
    const { rows } = await pool.query(
      `SELECT p.id, p.username, p.display_name, p.mode FROM profile_claims c JOIN players p ON p.id = c.player_id
       WHERE c.user_id = $1 AND c.status = 'verified' AND lower(p.username) = lower($2) ORDER BY (p.mode = 'main') DESC, p.id LIMIT 1`,
      [userId, want],
    )
    if (rows[0]) return shape(rows[0])
  }
  const { rows } = await pool.query(FIRST_CLAIM, [userId])
  return shape(rows[0])
}

/**
 * Records that a new account came from a claimed player's invite or challenge link. The inviter has to be a claimed profile (its name is public, so
 * nothing private is exposed) and cannot be the account itself; the first link an account came through is the one that counts. Never throws.
 * Returns true when it was recorded.
 */
export async function recordInvite(inviteeId, { from, source } = {}) {
  try {
    const name = String(from || '').trim()
    if (!inviteeId || !NAME_RE.test(name)) return false
    const { rows } = await pool.query(
      `SELECT c.user_id FROM profile_claims c JOIN players p ON p.id = c.player_id WHERE c.status = 'verified' AND lower(p.username) = lower($1) LIMIT 1`,
      [name],
    )
    const inviterId = rows[0]?.user_id
    if (!inviterId || inviterId === inviteeId) return false
    const { rowCount } = await pool.query(
      `INSERT INTO friend_invites (invitee_user_id, inviter_user_id, source) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
      [inviteeId, inviterId, SOURCES.includes(source) ? source : 'invite'],
    )
    return rowCount > 0
  } catch (err) {
    console.error('[friends] could not record an invite:', err.message)
    return false
  }
}

const follow = (userId, playerId) => pool.query('INSERT INTO follows (user_id, player_id) VALUES ($1, $2) ON CONFLICT DO NOTHING', [userId, playerId])
// One row per pair of accounts, the smaller id first, so the pair is the same whichever of them asked.
const makeFriends = (aUser, bUser) =>
  pool.query('INSERT INTO friendships (user_a, user_b) VALUES (LEAST($1::int, $2::int), GREATEST($1::int, $2::int)) ON CONFLICT DO NOTHING', [aUser, bUser])

/**
 * Called when an account's profile claim becomes verified. If that account came from an invite, the two accounts become friends and follow each other (directly, so
 * the plain "started following you" notice does not appear on top) and each hears about it once, with a way to undo it in the Friends window. It only ever
 * acts the first time: the invite row remembers when. Never throws. Returns true when the two were linked.
 */
export async function onInviteeClaimed(userId) {
  try {
    const { rows } = await pool.query(
      `UPDATE friend_invites SET claimed_at = now() WHERE invitee_user_id = $1 AND claimed_at IS NULL RETURNING inviter_user_id`,
      [userId],
    )
    const inviterId = rows[0]?.inviter_user_id
    if (!inviterId) return false
    const [invitee, inviter] = await Promise.all([claimedPlayerOf(userId), claimedPlayerOf(inviterId)])
    if (!invitee || !inviter) return false
    await Promise.all([makeFriends(userId, inviterId), follow(userId, inviter.id), follow(inviterId, invitee.id)])
    await Promise.all([
      addNotification(inviterId, {
        type: 'friend_joined',
        text: `${invitee.displayName} joined TickGains from your link. You are now friends.`,
        link: `/player/${encodeURIComponent(invitee.username)}`,
        dedupeKey: `friend:${inviterId}:${userId}`,
        subject: invitee.username,
      }),
      addNotification(userId, {
        type: 'friend_linked',
        text: `You and ${inviter.displayName} are now friends.`,
        link: '/?friends=1',
        dedupeKey: `friend-linked:${userId}:${inviterId}`,
        subject: inviter.username,
      }),
    ])
    return true
  } catch (err) {
    console.error('[friends] could not link a new friend:', err.message)
    return false
  }
}

// The accounts this one is friends with: one row per friend, as the profile they own (their main one when they own several).
const FRIENDS_SQL = `
  WITH pals AS (
    SELECT CASE WHEN user_a = $1 THEN user_b ELSE user_a END AS user_id FROM friendships WHERE user_a = $1 OR user_b = $1
  )
  SELECT DISTINCT ON (pl.user_id) pl.user_id, p.id, p.username, p.display_name, p.mode
  FROM pals pl JOIN profile_claims c ON c.user_id = pl.user_id AND c.status = 'verified' JOIN players p ON p.id = c.player_id
  ORDER BY pl.user_id, (p.mode = 'main') DESC, p.id
  LIMIT ${FRIENDS_LISTED}`

async function friendsOf(userId) {
  const { rows } = await pool.query(FRIENDS_SQL, [userId])
  return rows.map((r) => ({ userId: r.user_id, ...shape(r) }))
}

/**
 * What the Friends tab shows: the profile this account owns (null when it owns none, so it has no link to share), how many people it invited, the ones who
 * have claimed a profile (named; an email is never shown) and the friends with this week's XP, most first.
 */
export async function listFriends(userId, as = null) {
  const [me, invited, friends, requests] = await Promise.all([
    claimedPlayerOf(userId, as),
    pool.query(
      `SELECT fi.created_at, fi.claimed_at, fi.unlinked_at, cp.username, cp.display_name
       FROM friend_invites fi
       LEFT JOIN LATERAL (
         SELECT p.username, p.display_name FROM profile_claims c JOIN players p ON p.id = c.player_id
         WHERE c.user_id = fi.invitee_user_id AND c.status = 'verified' ORDER BY c.decided_at ASC, c.id ASC LIMIT 1
       ) cp ON true
       WHERE fi.inviter_user_id = $1 ORDER BY fi.created_at DESC LIMIT ${INVITES_LISTED}`,
      [userId],
    ),
    friendsOf(userId),
    listRequests(userId),
  ])
  const joined = invited.rows.filter((r) => r.claimed_at && r.username)
  const gains = friends.length ? await listPlayers({ ids: friends.map((f) => f.id) }) : []
  const byId = new Map(gains.map((p) => [p.id, p]))
  return {
    me: me ? { username: me.username, displayName: me.displayName, mode: me.mode } : null,
    requests,
    invited: {
      total: invited.rows.length,
      waiting: invited.rows.filter((r) => !r.claimed_at).length,
      joined: joined.map((r) => ({ username: r.username, displayName: r.display_name, at: r.claimed_at, linked: !r.unlinked_at })),
    },
    friends: friends
      .map((f) => {
        const p = byId.get(f.id)
        return { username: f.username, displayName: f.displayName, mode: f.mode, overallLevel: p?.latest?.overallLevel ?? null, weekGain: p?.gains?.week?.xp > 0 ? p.gains.week.xp : 0 }
      })
      .sort((a, b) => b.weekGain - a.weekGain || a.displayName.localeCompare(b.displayName)),
  }
}

// How many friends the comparison table has room for (after you): the most active this week.
export const COMPARE_FRIENDS = 8

/**
 * You and your most active friends, skill by skill, for the friends comparison table:
 * { me, total, people: [{ username, displayName, mode, overallLevel, overallXp, weekGain, skills: { Mining: { level, xp, week } } }] }
 * with you first. `total` is how many friends there are in all, `week` the XP gained in the skill over the last 7 days (0 when none). `me` is null
 * (and `people` empty) for an account that owns no profile.
 */
export async function compareFriends(userId, as = null) {
  const [me, friends] = await Promise.all([claimedPlayerOf(userId, as), friendsOf(userId)])
  if (!me) return { me: null, total: 0, people: [] }
  const players = await listPlayers({ ids: [me.id, ...friends.map((f) => f.id)], skillGains: true })
  const byId = new Map(players.map((p) => [p.id, p]))
  const person = (f) => {
    const p = byId.get(f.id)
    const week = p?.skillGains?.week || {}
    const skills = {}
    for (const [name, sk] of Object.entries(p?.latest?.skills || {})) skills[name] = { level: sk.level ?? 0, xp: sk.xp ?? 0, week: week[name] || 0 }
    return {
      username: f.username,
      displayName: f.displayName,
      mode: f.mode,
      overallLevel: p?.latest?.overallLevel ?? null,
      overallXp: p?.latest?.overallXp ?? 0,
      weekGain: p?.gains?.week?.xp > 0 ? p.gains.week.xp : 0,
      skills,
    }
  }
  const others = friends
    .map(person)
    .sort((a, b) => b.weekGain - a.weekGain || a.displayName.localeCompare(b.displayName))
    .slice(0, COMPARE_FRIENDS)
  return { me: { username: me.username, displayName: me.displayName, mode: me.mode }, total: friends.length, people: [person(me), ...others] }
}

/**
 * Ends a friendship. Only the friendship goes: nobody's follow is removed (each can unfollow on their own). Only works on an actual friend, so it can
 * never touch anyone else's. The invite row, if there is one, notes it. Returns true when it did something.
 */
export async function unlink(userId, rawName) {
  const name = String(rawName || '').trim()
  if (!NAME_RE.test(name)) return false
  const friend = (await friendsOf(userId)).find((f) => f.username.toLowerCase() === name.toLowerCase())
  if (!friend) return false
  await pool.query('DELETE FROM friendships WHERE user_a = LEAST($1::int, $2::int) AND user_b = GREATEST($1::int, $2::int)', [userId, friend.userId])
  await pool.query(
    `UPDATE friend_invites SET unlinked_at = now() WHERE unlinked_at IS NULL AND ((inviter_user_id = $1 AND invitee_user_id = $2) OR (inviter_user_id = $2 AND invitee_user_id = $1))`,
    [userId, friend.userId],
  )
  return true
}

// --- friend requests ------------------------------------------------------------------------------------------------------------------------------------

/** The account that owns the profile with this name (a normal and a Hardcore Worlds character share a name), and the profile to show for it. */
async function ownerOfName(name) {
  const { rows } = await pool.query(
    `SELECT c.user_id, p.id, p.username, p.display_name, p.mode FROM profile_claims c JOIN players p ON p.id = c.player_id
     WHERE c.status = 'verified' AND lower(p.username) = lower($1) ORDER BY (p.mode = 'main') DESC, p.id LIMIT 1`,
    [name],
  )
  return rows[0] ? { userId: rows[0].user_id, ...shape(rows[0]) } : null
}

async function areFriends(a, b) {
  return (await friendsOf(a)).some((f) => f.userId === b)
}

const emailsSent = new Map()
/** At most EMAILS_PER_DAY friend-request emails a day to one account, counted in memory. Records the send when it allows it. */
export function underEmailCap(userId, now = Date.now()) {
  const recent = (emailsSent.get(userId) || []).filter((t) => t > now - DAY_MS)
  const ok = recent.length < EMAILS_PER_DAY
  if (ok) recent.push(now)
  emailsSent.set(userId, recent)
  return ok
}
export const resetEmailCap = () => emailsSent.clear()

/** The email that tells someone a friend request is waiting: { subject, html, text }. */
export function requestEmail(fromName) {
  const site = process.env.SITE_URL || 'https://tickgains.com'
  const text = `${fromName} requested to be your friend on TickGains.`
  const message = renderEmail({
    preheader: text,
    title: 'You have a friend request',
    paragraphs: [`${fromName} requested to be your friend on TickGains.`, 'Accept it and you become friends, and see how your weeks compare.'],
    button: { label: 'See the request', url: `${site}/?friends=1` },
    note: 'You get this because another TickGains player sent you a friend request. Switch these off under Notifications in your account.',
  })
  return { subject: `${fromName} sent you a friend request`.slice(0, 120), ...message }
}

/** Emails a request to its recipient: only to a confirmed address, a few a day at most. Never throws. */
async function emailRequest(toUserId, fromName) {
  try {
    if (!mailConfigured()) return false
    const { rows } = await pool.query('SELECT email, email_verified_at FROM users WHERE id = $1', [toUserId])
    if (!rows[0]?.email || !rows[0].email_verified_at || !underEmailCap(toUserId)) return false
    return await sendMail({ to: rows[0].email, ...requestEmail(fromName) })
  } catch (err) {
    console.error('[friends] could not email a request:', err.message)
    return false
  }
}

/** Makes two accounts friends, and have each follow the other's profile. */
async function befriend(aUser, aPlayer, bUser, bPlayer) {
  await Promise.all([makeFriends(aUser, bUser), follow(aUser, bPlayer.id), follow(bUser, aPlayer.id)])
}

/**
 * Sends a friend request to the owner of a profile name. The answer says what happened:
 * - sent: the request is waiting for them (a bell notice and an email went to them)
 * - accepted: they had already asked you, so you are friends now
 * - friends / already_sent: nothing to do
 * - unclaimed: nobody owns that profile yet, so there is no one to ask; the person has to sign up and claim it, which is what an invite link is for
 */
export async function requestFriend(userId, rawName, as = null) {
  const name = String(rawName || '').trim()
  if (!NAME_RE.test(name)) throw new FriendError('Enter a player name.')
  const me = await claimedPlayerOf(userId, as)
  if (!me) throw new FriendError('Claim your profile first. Friends see who the request is from.', 403)
  const them = await ownerOfName(name)
  if (!them) return { status: 'unclaimed', name }
  if (them.userId === userId) throw new FriendError('That is your own profile.')
  if (await areFriends(userId, them.userId)) return { status: 'friends', name: them.displayName }

  // They already asked you: asking back is the same as saying yes.
  const { rows: theirs } = await pool.query(`SELECT id FROM friend_requests WHERE from_user_id = $1 AND to_user_id = $2 AND status = 'pending'`, [them.userId, userId])
  if (theirs[0]) {
    await respond(userId, theirs[0].id, true)
    return { status: 'accepted', name: them.displayName }
  }

  const { rows: mine } = await pool.query('SELECT id, status, decided_at FROM friend_requests WHERE from_user_id = $1 AND to_user_id = $2', [userId, them.userId])
  const old = mine[0]
  if (old?.status === 'pending') return { status: 'already_sent', name: them.displayName }
  // A declined request is not sent again for a while. It looks the same as a sent one, so declining is private.
  if (old?.status === 'declined' && old.decided_at && Date.now() - new Date(old.decided_at).getTime() < REREQUEST_DAYS * DAY_MS) return { status: 'sent', name: them.displayName }

  const { rows: today } = await pool.query(`SELECT count(*)::int AS n FROM friend_requests WHERE from_user_id = $1 AND created_at > now() - interval '1 day'`, [userId])
  if (today[0].n >= REQUESTS_PER_DAY) throw new FriendError('That is a lot of friend requests for one day. Try again tomorrow.', 429)

  if (old) await pool.query(`UPDATE friend_requests SET status = 'pending', created_at = now(), decided_at = NULL, from_player_id = $2 WHERE id = $1`, [old.id, me.id])
  else await pool.query('INSERT INTO friend_requests (from_user_id, to_user_id, from_player_id) VALUES ($1, $2, $3)', [userId, them.userId, me.id])

  const added = await addNotification(them.userId, {
    type: 'friend_request',
    text: `${me.displayName} requested to be your friend.`,
    link: '/?friends=1',
    dedupeKey: `friend-request:${userId}:${them.userId}:${dayStamp()}`,
    subject: me.username,
  })
  // The email only goes with a new bell notice, so someone who switched these notices off, or a repeat of the same one, is not emailed.
  if (added) emailRequest(them.userId, me.displayName)
  return { status: 'sent', name: them.displayName }
}

/** Waiting requests: the ones sent to this account (to answer) and the ones it sent (to see, or take back). */
export async function listRequests(userId) {
  const { rows } = await pool.query(
    `SELECT r.id, r.from_user_id, r.to_user_id, r.from_player_id, r.created_at FROM friend_requests r WHERE r.status = 'pending' AND (r.to_user_id = $1 OR r.from_user_id = $1) ORDER BY r.created_at DESC LIMIT 100`,
    [userId],
  )
  const other = (r) => (r.to_user_id === userId ? r.from_user_id : r.to_user_id)
  const profiles = new Map()
  // A request names the profile it was sent as; one without (or whose profile is gone) shows the sender's first claim.
  const sentAs = new Map()
  const ids = rows.filter((r) => r.to_user_id === userId && r.from_player_id).map((r) => r.from_player_id)
  if (ids.length) for (const p of (await pool.query('SELECT id, username, display_name, mode FROM players WHERE id = ANY($1)', [ids])).rows) sentAs.set(p.id, shape(p))
  for (const id of new Set(rows.map(other))) profiles.set(id, await claimedPlayerOf(id))
  const line = (r) => {
    const p = (r.to_user_id === userId && sentAs.get(r.from_player_id)) || profiles.get(other(r))
    return p ? { id: r.id, username: p.username, displayName: p.displayName, mode: p.mode, at: r.created_at } : null
  }
  return {
    incoming: rows.filter((r) => r.to_user_id === userId).map(line).filter(Boolean),
    outgoing: rows.filter((r) => r.from_user_id === userId).map(line).filter(Boolean),
  }
}

/** Accepts or declines a request that was sent to this account. Accepting makes the two friends (who follow each other) and tells the sender; declining tells no one. */
export async function respond(userId, requestId, accept, as = null) {
  const { rows } = await pool.query(`SELECT id, from_user_id, from_player_id FROM friend_requests WHERE id = $1 AND to_user_id = $2 AND status = 'pending'`, [requestId, userId])
  if (!rows[0]) throw new FriendError('That request is no longer waiting.', 404)
  const fromId = rows[0].from_user_id
  await pool.query(`UPDATE friend_requests SET status = $2, decided_at = now() WHERE id = $1`, [requestId, accept ? 'accepted' : 'declined'])
  if (!accept) return false
  const sentAs = rows[0].from_player_id ? shape((await pool.query('SELECT id, username, display_name, mode FROM players WHERE id = $1', [rows[0].from_player_id])).rows[0]) : null
  const [me, claimed] = await Promise.all([claimedPlayerOf(userId, as), sentAs ? null : claimedPlayerOf(fromId)])
  const them = sentAs || claimed
  if (!me || !them) return false
  await befriend(userId, me, fromId, them)
  await addNotification(fromId, {
    type: 'friend_accepted',
    text: `${me.displayName} accepted your friend request. You are now friends.`,
    link: `/player/${encodeURIComponent(me.username)}`,
    dedupeKey: `friend-accepted:${fromId}:${userId}:${dayStamp()}`,
    subject: me.username,
  })
  return true
}

/** Takes back a request this account sent. */
export async function cancelRequest(userId, requestId) {
  const { rowCount } = await pool.query(`DELETE FROM friend_requests WHERE id = $1 AND from_user_id = $2 AND status = 'pending'`, [requestId, userId])
  if (!rowCount) throw new FriendError('That request is no longer waiting.', 404)
}
