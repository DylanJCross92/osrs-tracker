import { pool } from '../db.js'
import { ClaimError, claimContact } from './claims.service.js'
import { addNotification } from './inbox.service.js'
import { sendMail, mailConfigured } from '../utils/mailer.js'
import { renderEmail } from '../utils/emailTemplate.js'
import { postToDiscord } from './discord.service.js'
import { cleanMessage, preview } from '../utils/claimMessage.js'

// Messages between the site owner and someone claiming a profile, so they can agree a time to be in game together. A thread belongs to one
// claim and is open while the claim is waiting for its code or has been let in for now. The claimant can send at most MAX_FROM_CLAIMANT in
// total per claim (a safety net on top of the route's rate limit); the owner has no limit.

const MAX_FROM_CLAIMANT = 60
const MAX_SHOWN = 200
const siteUrl = () => process.env.SITE_URL || 'https://tickgains.com'
const LIVE = `((c.status = 'pending' AND c.expires_at > now()) OR (c.status = 'verified' AND c.provisional_until IS NOT NULL))`
// The owner can also write to a claim that just ran out of time but has not been closed yet, since that is when a new time is needed most.
const OWNER_OPEN = `(c.status = 'pending' OR (c.status = 'verified' AND c.provisional_until IS NOT NULL))`

const shape = (r) => ({ id: r.id, fromOwner: r.from_owner, body: r.body, createdAt: r.created_at, read: Boolean(r.read_at) })

async function thread(claimId, viewerIsOwner) {
  const { rows } = await pool.query(`SELECT * FROM (SELECT * FROM claim_messages WHERE claim_id = $1 ORDER BY id DESC LIMIT $2) t ORDER BY id ASC`, [claimId, MAX_SHOWN])
  // Opening the thread reads what the other side wrote.
  await pool.query(`UPDATE claim_messages SET read_at = now() WHERE claim_id = $1 AND read_at IS NULL AND from_owner = $2`, [claimId, !viewerIsOwner])
  return rows.map(shape)
}

async function claimantClaim(user, player) {
  const { rows } = await pool.query(
    `SELECT c.id, p.display_name, p.username FROM profile_claims c JOIN players p ON p.id = c.player_id
     WHERE c.user_id = $1 AND p.username = $2 AND ${LIVE} ORDER BY c.id DESC LIMIT 1`,
    [user.id, player.username],
  )
  return rows[0] || null
}

/** The thread for the claimant's own claim on a profile, newest last. Empty (not an error) when there is no open claim. */
export async function claimantThread(user, player) {
  const claim = await claimantClaim(user, player)
  if (!claim) return { open: false, messages: [], contact: claimContact() }
  return { open: true, messages: await thread(claim.id, false), contact: claimContact() }
}

/** The claimant writes to the owner. The owner is told in the app and on Discord. */
export async function sendFromClaimant(user, player, rawBody) {
  const body = cleanMessage(rawBody)
  if (!body) throw new ClaimError('Write a message first.', 400)
  const claim = await claimantClaim(user, player)
  if (!claim) throw new ClaimError('Start the claim first, then you can message the owner.', 400)
  const { rows: sent } = await pool.query(`SELECT count(*)::int AS n FROM claim_messages WHERE claim_id = $1 AND NOT from_owner`, [claim.id])
  if (sent[0].n >= MAX_FROM_CLAIMANT) throw new ClaimError('You have sent a lot of messages on this claim. Wait for a reply, or join the Discord.', 429)
  const { rows } = await pool.query(`INSERT INTO claim_messages (claim_id, from_owner, body) VALUES ($1, FALSE, $2) RETURNING *`, [claim.id, body])
  const message = shape(rows[0])
  notifyOwners({ messageId: message.id, name: claim.display_name, body }).catch(() => {})
  return message
}

async function notifyOwners({ messageId, name, body }) {
  const { rows } = await pool.query(`SELECT id FROM users WHERE roles && ARRAY['admin', 'owner']::text[]`)
  await Promise.all(
    rows.map((u) => addNotification(u.id, { type: 'claim_message_in', text: `${name} sent you a message about their claim: "${preview(body)}"`, link: '/admin/claims', dedupeKey: `claim-msg-in:${messageId}` })),
  )
  await postToDiscord(`**${name}** sent a message about their claim: "${preview(body, 300)}"\n${siteUrl()}/admin/claims`)
}

/** The thread on a claim, for the owner. */
export async function ownerThread(claimId) {
  const { rows } = await pool.query(`SELECT c.id FROM profile_claims c WHERE c.id = $1 AND ${OWNER_OPEN}`, [claimId])
  if (!rows[0]) throw new ClaimError('That claim is not waiting any more.', 404)
  return { messages: await thread(claimId, true) }
}

/** The owner writes to the claimant. They get a notice in the app and an email (when email is set up). Returns the message. */
export async function sendFromOwner(claimId, rawBody) {
  const body = cleanMessage(rawBody)
  if (!body) throw new ClaimError('Write a message first.', 400)
  const { rows: found } = await pool.query(
    `SELECT c.id, c.user_id, p.display_name, p.username, u.email FROM profile_claims c JOIN players p ON p.id = c.player_id JOIN users u ON u.id = c.user_id
     WHERE c.id = $1 AND ${OWNER_OPEN}`,
    [claimId],
  )
  const claim = found[0]
  if (!claim) throw new ClaimError('That claim is not waiting any more.', 404)
  const { rows } = await pool.query(`INSERT INTO claim_messages (claim_id, from_owner, body) VALUES ($1, TRUE, $2) RETURNING *`, [claimId, body])
  const message = shape(rows[0])
  const contact = claimContact()
  await addNotification(claim.user_id, {
    type: 'claim_message',
    text: `${contact} sent you a message about ${claim.display_name}: "${preview(body)}"`,
    link: '/',
    dedupeKey: `claim-msg:${message.id}`,
    subject: claim.username,
  }).catch(() => {})
  let emailed = false
  if (mailConfigured() && process.env.NOTIFY_FROM) {
    emailed = await sendMail({
      to: claim.email,
      subject: `A message about your claim on ${claim.display_name}`,
      ...renderEmail({
        preheader: preview(body, 90),
        title: 'You have a message about your claim',
        paragraphs: [{ text: `${contact} wrote to you about claiming ${claim.display_name}:` }, { text: `"${body}"` }, { text: 'Sign in to TickGains to reply and agree a time to meet in game.' }],
        button: { label: 'Open and reply', url: siteUrl() },
      }),
    }).catch(() => false)
  }
  return { ...message, emailed }
}
