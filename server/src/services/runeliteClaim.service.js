import { pool } from '../db.js'
import { generateClaimCode } from '../utils/claimCode.js'
import { ProofError, checkCanStart, judge, rankedXp, unchanged } from '../utils/runelitePlugin.js'
import { fetchHiscores } from './osrsHiscores.service.js'
import { getPlayerByUsername } from './players.service.js'
import { addNotification } from './inbox.service.js'
import { postToDiscord } from './discord.service.js'
import { onInviteeClaimed } from './friends.service.js'

// Claiming a profile with the RuneLite plugin, the automatic alternative to sending a code in game. How the proof works is explained in
// utils/runelitePlugin.js; this is the database and hiscores side. One row per attempt in runelite_claim_proofs.

// How long the hiscores must keep showing the old xp before a proof counts. Without this, someone could see a change that has already been
// published somewhere and send it in while our copy was still stale.
export const HOLD_SECONDS = 120
const START_WITHIN_MINUTES = 15
const LOG_OUT_WITHIN_MINUTES = 60
const PER_PLAYER_PER_USER_PER_DAY = 6
const PER_USER_PER_DAY = 15
const PER_PLAYER_PER_DAY = 30
const MAX_OWNED_PER_USER = 5

const published = async (username, fetchStats) => rankedXp(await fetchStats(username, 'main'))

async function ownerOf(playerId) {
  const { rows } = await pool.query(
    `SELECT c.id, c.user_id, c.provisional_until FROM profile_claims c JOIN players p ON p.id = c.player_id
     WHERE c.status = 'verified' AND p.username = (SELECT username FROM players WHERE id = $1) LIMIT 1`,
    [playerId],
  )
  return rows[0] || null
}

/** Step 1, from `::tickgains claim`: remembers the unpublished xp. Returns { id, waitSeconds, name }. */
export async function beginProof(userId, { accountKey, name, xp }, { fetchStats = fetchHiscores } = {}) {
  const player = await getPlayerByUsername(name)
  if (!player) throw new ProofError(`Look up ${name} on tickgains.com first, then type ::tickgains claim again.`, 404)

  const owner = await ownerOf(player.id)
  if (owner && owner.user_id === userId && !owner.provisional_until) throw new ProofError(`${player.displayName} is already yours on TickGains.`, 409)
  if (owner && owner.user_id !== userId) throw new ProofError(`${player.displayName} is already claimed by another TickGains account. If that is not right, contact us on the site.`, 409)
  const { rows: owned } = await pool.query(`SELECT count(*)::int AS n FROM profile_claims WHERE user_id = $1 AND status = 'verified'`, [userId])
  if (!owner && owned[0].n >= MAX_OWNED_PER_USER) throw new ProofError(`An account can own up to ${MAX_OWNED_PER_USER} profiles.`)

  const { rows: tries } = await pool.query(
    `SELECT count(*) FILTER (WHERE user_id = $1 AND player_id = $2)::int AS mine_here,
            count(*) FILTER (WHERE user_id = $1)::int AS mine,
            count(*) FILTER (WHERE player_id = $2)::int AS here
     FROM runelite_claim_proofs WHERE (user_id = $1 OR player_id = $2) AND created_at > now() - interval '1 day'`,
    [userId, player.id],
  )
  if (tries[0].mine_here >= PER_PLAYER_PER_USER_PER_DAY || tries[0].mine >= PER_USER_PER_DAY || tries[0].here >= PER_PLAYER_PER_DAY) {
    throw new ProofError('That is a lot of tries for one day. Try again tomorrow, or claim with a code on tickgains.com.', 429)
  }

  const now = await published(player.username, fetchStats)
  checkCanStart(xp, now)

  // Starting again replaces an attempt that had not finished.
  await pool.query(`UPDATE runelite_claim_proofs SET status = 'failed', message = 'Replaced by a newer attempt.' WHERE user_id = $1 AND player_id = $2 AND status IN ('waiting', 'armed')`, [userId, player.id])
  const { rows } = await pool.query(
    `INSERT INTO runelite_claim_proofs (user_id, player_id, account_key, xp, baseline) VALUES ($1, $2, $3, $4::jsonb, $5::jsonb) RETURNING id`,
    [userId, player.id, accountKey, JSON.stringify(xp), JSON.stringify(now)],
  )
  return { id: rows[0].id, waitSeconds: HOLD_SECONDS, name: player.displayName }
}

const fail = (id, message) => pool.query(`UPDATE runelite_claim_proofs SET status = 'failed', message = $2 WHERE id = $1 AND status IN ('waiting', 'armed')`, [id, message])

/** Step 2, sent by the plugin by itself two minutes later: the hiscores must not have moved yet. After this the player is told to log out. */
export async function confirmProof(userId, id, { fetchStats = fetchHiscores } = {}) {
  const { rows } = await pool.query(
    `SELECT r.*, p.username, extract(epoch FROM now() - r.created_at) AS age FROM runelite_claim_proofs r JOIN players p ON p.id = r.player_id
     WHERE r.id = $1 AND r.user_id = $2 AND r.status = 'waiting'`,
    [id, userId],
  )
  const proof = rows[0]
  if (!proof) throw new ProofError('That claim is not waiting any more. Type ::tickgains claim to start again.', 404)
  if (proof.age < HOLD_SECONDS - 5) throw new ProofError('Give it a little longer before you log out.', 425)
  if (proof.age > START_WITHIN_MINUTES * 60) {
    await fail(id, 'It took too long to finish.')
    throw new ProofError('That took too long. Type ::tickgains claim to start again.')
  }
  if (!unchanged(proof.baseline, await published(proof.username, fetchStats))) {
    await fail(id, 'Your hiscores updated before the check finished.')
    throw new ProofError('Your hiscores updated while we were checking. Get a bit more XP and type ::tickgains claim again.')
  }
  await pool.query(`UPDATE runelite_claim_proofs SET status = 'armed', armed_at = now() WHERE id = $1 AND status = 'waiting'`, [id])
}

/** Makes the account the profile's verified owner. Returns false when someone else got there first. */
async function award(proof) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const { rows: still } = await client.query(`SELECT 1 FROM runelite_claim_proofs WHERE id = $1 AND status = 'armed' FOR UPDATE`, [proof.id])
    if (!still.length) {
      await client.query('ROLLBACK')
      return false
    }
    // A claim this account already has waiting (a code not sent yet, or temporary access) becomes the verified one; otherwise a new row.
    const { rows: mine } = await client.query(`SELECT id FROM profile_claims WHERE user_id = $1 AND player_id = $2 AND status IN ('pending', 'verified') FOR UPDATE`, [proof.user_id, proof.player_id])
    await client.query(`UPDATE profile_claims SET status = 'rejected', decided_at = now() WHERE player_id = $1 AND status = 'pending' AND user_id <> $2`, [proof.player_id, proof.user_id])
    if (mine[0]) await client.query(`UPDATE profile_claims SET status = 'verified', provisional_until = NULL, decided_at = now(), method = 'runelite' WHERE id = $1`, [mine[0].id])
    else await client.query(`INSERT INTO profile_claims (user_id, player_id, code, status, expires_at, decided_at, method) VALUES ($1, $2, $3, 'verified', now(), now(), 'runelite')`, [proof.user_id, proof.player_id, generateClaimCode()])
    await client.query(`UPDATE runelite_claim_proofs SET status = 'verified', message = '' WHERE id = $1`, [proof.id])
    await client.query('COMMIT')
    // If this account came from a friend's invite, the two now follow each other (never awaited, never throws).
    onInviteeClaimed(proof.user_id)
    return true
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {})
    if (err.code === '23505') return false
    throw err
  } finally {
    client.release()
  }
}

async function announce(proof) {
  const link = `/player/${encodeURIComponent(proof.username)}`
  await addNotification(proof.user_id, { type: 'claim_approved', text: `Your claim on ${proof.display_name} was verified with RuneLite. It is now your profile.`, link, dedupeKey: `claim-runelite:${proof.id}`, subject: proof.username })
  // The site owner hears about every one, so a claim that looks wrong can be revoked.
  const { rows } = await pool.query(`SELECT id FROM users WHERE roles && ARRAY['admin', 'owner']::text[] AND id <> $1`, [proof.user_id])
  for (const u of rows) await addNotification(u.id, { type: 'claim_ping', text: `${proof.display_name} was claimed with RuneLite`, link: '/admin/claims', dedupeKey: `claim-runelite-owner:${proof.id}` })
  postToDiscord(`${proof.display_name} was claimed automatically with the RuneLite plugin.`).catch(() => {})
}

/** Looks at the hiscores for one armed proof and settles it if they have moved. */
export async function checkProof(id, { fetchStats = fetchHiscores } = {}) {
  const { rows } = await pool.query(
    `UPDATE runelite_claim_proofs r SET checked_at = now() FROM players p
     WHERE r.id = $1 AND p.id = r.player_id AND r.status = 'armed'
     RETURNING r.*, p.username, p.display_name, extract(epoch FROM now() - r.armed_at) AS armed_for`,
    [id],
  )
  const proof = rows[0]
  if (!proof) return
  const verdict = judge(proof, await published(proof.username, fetchStats))
  if (verdict === 'proved') {
    if (await award(proof)) await announce(proof)
    else await fail(id, 'This profile was claimed by someone else first.')
  } else if (verdict === 'mismatch') {
    await fail(id, 'Your hiscores updated, but not to the XP you had when you typed the command. Try again, and log out without training after you type it.')
  } else if (proof.armed_for > LOG_OUT_WITHIN_MINUTES * 60) {
    await fail(id, 'We did not see your hiscores update within an hour. Try again.')
  }
}

const CHECKS_AFTER_LOGOUT_MS = [15_000, 45_000, 120_000, 300_000, 600_000]

/** A character logged out: any proof of theirs that is waiting on it gets checked over the next ten minutes. Never throws. */
export function checkProofsFor(userId, accountKey) {
  pool
    .query(`SELECT id FROM runelite_claim_proofs WHERE user_id = $1 AND account_key = $2 AND status = 'armed'`, [userId, accountKey])
    .then(({ rows }) => {
      for (const { id } of rows) for (const delay of CHECKS_AFTER_LOGOUT_MS) setTimeout(() => checkProof(id).catch((err) => console.error('[runelite] claim check failed:', err.message)), delay).unref()
    })
    .catch(() => {})
}

/** Where the account's latest attempt at a profile stands, for the claim window on the site. Looks at the hiscores again if it has been a while. */
export async function proofStatus(userId, playerId, deps = {}) {
  const latest = () => pool.query(`SELECT id, status, message, created_at, checked_at FROM runelite_claim_proofs WHERE user_id = $1 AND player_id = $2 AND created_at > now() - interval '1 day' ORDER BY id DESC LIMIT 1`, [userId, playerId])
  let { rows } = await latest()
  let p = rows[0]
  if (p?.status === 'armed' && (!p.checked_at || Date.now() - new Date(p.checked_at).getTime() > 30_000)) {
    await checkProof(p.id, deps).catch(() => {})
    ;({ rows } = await latest())
    p = rows[0]
  }
  if (p?.status === 'waiting' && Date.now() - new Date(p.created_at).getTime() > START_WITHIN_MINUTES * 60_000) {
    await fail(p.id, 'It took too long to finish.')
    return { status: 'failed', message: 'It took too long to finish.' }
  }
  return p ? { status: p.status, message: p.message } : { status: 'none', message: '' }
}
