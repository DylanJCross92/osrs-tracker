import { pool } from '../db.js'
import { mailConfigured, sendMail } from '../utils/mailer.js'
import { ANNOUNCEMENTS } from '../utils/announcementEmail.js'
import { buildAudience } from '../utils/announcementAudience.js'
import { unsubscribeUrlFor } from './claimNudge.service.js'
import { AuthError } from './auth.service.js'

// The owner's announcement emails (see utils/announcementEmail.js for what they say): a look at one, a test to the owner's own address, and
// the send to the list.
//  - Goes to confirmed accounts and to people who asked for news, never to anyone who unsubscribed, never to the team, once per address.
//  - Each success is recorded (announcement_sends), so pressing send again, or after a restart part way through, carries on where it
//    stopped and never repeats anyone.
//  - Sends one message at a time with a short pause (the mail service allows about two a second) and stops if the mail service keeps
//    refusing, instead of working through the whole list failing.
//  - Refuses to start until the site's own sending address is set (NOTIFY_FROM): Resend's shared address only delivers to the owner.
//  - Once it has gone out it is marked done (announcement_done): it cannot be sent again and the owner's panel for it goes away. If some
//    addresses failed, it stays for one more try at those and is done after that either way.

const PAUSE_MS = 600
const STOP_AFTER_FAILURES_IN_A_ROW = 5
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const site = () => process.env.SITE_URL || 'https://tickgains.com'

// What the running send is up to (this server instance only; the sent list is in the database).
const runs = new Map()

function announcement(key) {
  if (!Object.hasOwn(ANNOUNCEMENTS, key)) throw new AuthError('No such announcement.', 404)
  return ANNOUNCEMENTS[key]
}

// A preview or a test has nobody to unsubscribe, so its link is the bare page.
const sample = (key) => announcement(key).build({ unsubscribeUrl: `${site()}/unsubscribe` })

async function lists(key) {
  const [users, subscribers, excluded, sent, done] = await Promise.all([
    pool.query(
      `SELECT u.id, u.email FROM users u
       WHERE u.email_verified_at IS NOT NULL AND u.email_optout_at IS NULL AND NOT (u.roles && ARRAY['admin', 'owner'])
       ORDER BY u.id`,
    ),
    pool.query('SELECT email, unsub_token FROM email_subscribers WHERE unsubscribed_at IS NULL ORDER BY id'),
    pool.query(
      `SELECT email FROM users WHERE email_optout_at IS NOT NULL OR roles && ARRAY['admin', 'owner']
       UNION ALL SELECT email FROM email_subscribers WHERE unsubscribed_at IS NOT NULL`,
    ),
    pool.query('SELECT email FROM announcement_sends WHERE key = $1', [key]),
    pool.query('SELECT 1 FROM announcement_done WHERE key = $1', [key]),
  ])
  const everyone = { users: users.rows, subscribers: subscribers.rows, excluded: excluded.rows.map((r) => r.email) }
  const alreadySent = sent.rows.map((r) => r.email)
  return {
    everyone: buildAudience(everyone),
    left: buildAudience({ ...everyone, alreadySent }),
    sentCount: alreadySent.length,
    done: done.rows.length > 0,
  }
}

const markDone = (key) => pool.query('INSERT INTO announcement_done (key) VALUES ($1) ON CONFLICT DO NOTHING', [key])

const readiness = () => ({ configured: mailConfigured(), ownSender: Boolean(process.env.NOTIFY_FROM) })

/** What the owner sees: the email as it will arrive, who it goes to, how many have had it, whether a send is running, and whether it is done. */
export async function announcementStatus(key) {
  const email = sample(key)
  const l = await lists(key)
  const run = runs.get(key)
  const accounts = l.everyone.filter((r) => r.kind === 'user').length
  return {
    key,
    subject: email.subject,
    html: email.html,
    audience: { accounts, subscribers: l.everyone.length - accounts, total: l.everyone.length },
    alreadySent: l.sentCount,
    remaining: l.left.length,
    done: l.done || (!run?.running && l.sentCount > 0 && l.left.length === 0),
    ...readiness(),
    run: run ? { ...run } : null,
  }
}

/** Sends the email to one address (the owner's own, to check it), marked as a test and not recorded. */
export async function sendAnnouncementTest(key, to) {
  const email = sample(key)
  if (!to) throw new AuthError('Your account has no email address to send the test to.', 409)
  if (!mailConfigured()) throw new AuthError('Email is not set up on this server (no RESEND_API_KEY).', 503)
  const ok = await sendMail({ to, subject: `[Test] ${email.subject}`, text: email.text, html: email.html })
  if (!ok) throw new AuthError('The test email could not be sent.', 502)
  return { ok: true, sentTo: to }
}

/**
 * Works through `recipients` one at a time. `send(recipient)` resolves true when the message was accepted; `record(recipient)` saves it as
 * sent; `finish(state)` runs when the whole list has been worked through (not after stopping early). Pure of the database and the mail
 * service so it can be tested. Updates `state` as it goes and returns it.
 */
export async function runAnnouncement({ recipients, send, record, finish, state = {}, pause = PAUSE_MS, wait = sleep, stopAfter = STOP_AFTER_FAILURES_IN_A_ROW }) {
  Object.assign(state, { running: true, total: recipients.length, sent: 0, failed: 0, stoppedReason: '' })
  let inARow = 0
  for (const recipient of recipients) {
    if (state.sent + state.failed) await wait(pause)
    let ok = false
    try {
      ok = await send(recipient)
    } catch {
      ok = false
    }
    if (ok) {
      state.sent++
      inARow = 0
      await record(recipient).catch((err) => console.error('Could not record an announcement send:', err.message))
    } else {
      state.failed++
      inARow++
      if (inARow >= stopAfter) {
        state.stoppedReason = `Stopped after ${stopAfter} failures in a row. Check the mail service, then press send again to carry on.`
        break
      }
    }
  }
  if (finish && !state.stoppedReason) await finish(state).catch((err) => console.error('Could not close off an announcement:', err.message))
  state.running = false
  return state
}

/** Starts sending to everyone who has not had it yet. Answers at once; the work carries on in the background (see announcementStatus). */
export async function startAnnouncement(key) {
  announcement(key)
  const { configured, ownSender } = readiness()
  if (!configured) throw new AuthError('Email is not set up on this server (no RESEND_API_KEY).', 503)
  if (!ownSender) throw new AuthError('The site\'s own sending address is not set (NOTIFY_FROM). Until it is, only your own address can receive email, so nothing was sent.', 503)
  if (runs.get(key)?.running) throw new AuthError('This announcement is already being sent.', 409)

  // Taken before anything is awaited, so two quick presses cannot both start.
  const state = { running: true, total: 0, sent: 0, failed: 0, stoppedReason: '' }
  runs.set(key, state)
  let l
  try {
    l = await lists(key)
    if (l.done) throw new AuthError('This announcement has already been sent.', 409)
    if (!l.left.length && l.sentCount) await markDone(key)
  } catch (err) {
    runs.delete(key)
    throw err
  }
  if (!l.left.length) {
    runs.delete(key)
    return { started: false, remaining: 0 }
  }

  const secondTry = l.sentCount > 0
  // Not awaited: sending a long list takes minutes (a short pause between messages).
  runAnnouncement({
    recipients: l.left,
    state,
    send: async (r) => {
      const unsubscribeUrl = r.kind === 'user' ? await unsubscribeUrlFor(r.userId) : `${site()}/unsubscribe?t=${r.token}`
      const m = announcement(key).build({ unsubscribeUrl })
      return sendMail({ to: r.email, subject: m.subject, text: m.text, html: m.html, headers: { 'List-Unsubscribe': `<${unsubscribeUrl}>` } })
    },
    record: (r) => pool.query('INSERT INTO announcement_sends (key, email) VALUES ($1, $2) ON CONFLICT DO NOTHING', [key, r.email.toLowerCase()]),
    finish: async (s) => {
      if (!s.failed || secondTry) await markDone(key)
    },
  }).catch((err) => {
    state.running = false
    state.stoppedReason = `Stopped: ${err.message}`
  })
  return { started: true, remaining: l.left.length }
}
