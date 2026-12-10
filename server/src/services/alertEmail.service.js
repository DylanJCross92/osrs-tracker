import { pool } from '../db.js'
import { renderEmail } from '../utils/emailTemplate.js'
import { mailConfigured, sendMail } from '../utils/mailer.js'

// Email alerts: an account that has turned them on (the `emailAlerts` setting) gets an email when it reaches a goal or a milestone, or a price it set an alert on is reached, the same
// moments that appear in its notification inbox. Opt-in, only to a confirmed address, and never more than a few a day. Nothing in here can
// throw into the request that caused the notice: a failed email is logged and forgotten.

export const ALERT_TYPES = ['goal_reached', 'milestone', 'price_alert']
export const MAX_ALERTS_PER_DAY = 5
const DAY_MS = 86_400_000
const sent = new Map()

/** Whether this account wants an email for a notice of `type`: it asked for alerts, the address is confirmed, and the type is one we email about. */
export const alertWanted = (type, row) => ALERT_TYPES.includes(type) && !!row && row.settings?.emailAlerts === true && !!row.email_verified_at && !!row.email

/** At most MAX_ALERTS_PER_DAY a day per account (counted in memory, so a restart starts the count again). Records the send when it allows it. */
export function underDailyCap(userId, now = Date.now()) {
  const recent = (sent.get(userId) || []).filter((t) => t > now - DAY_MS)
  if (recent.length >= MAX_ALERTS_PER_DAY) {
    sent.set(userId, recent)
    return false
  }
  recent.push(now)
  sent.set(userId, recent)
  return true
}
export const resetAlertCap = () => sent.clear()

/** The email for one notice: { subject, html, text }. */
export function alertMessage(type, text, link = '') {
  const site = process.env.SITE_URL || 'https://tickgains.com'
  const path = typeof link === 'string' && link.startsWith('/') ? link : '/'
  const title = type === 'goal_reached' ? 'You reached a goal' : type === 'price_alert' ? 'A price you watch has moved' : 'You hit a milestone'
  const message = renderEmail({
    preheader: text,
    title,
    paragraphs: [text],
    button: { label: type === 'price_alert' ? 'See the item' : type === 'goal_reached' ? 'See your goals' : /[?&]share=/.test(path) ? 'Share your milestone' : 'See your profile', url: `${site}${path}` },
    note: 'You get this because you turned on email alerts. You can turn them off any time in your account settings.',
  })
  return { subject: `TickGains: ${text}`.slice(0, 120), ...message }
}

/** Emails a notice to the account that was just told about it, when it asked for that. Never throws. */
export async function emailNoticeIfWanted(userId, { type, text, link = '' }) {
  try {
    if (!ALERT_TYPES.includes(type) || !mailConfigured()) return false
    const { rows } = await pool.query(`SELECT email, settings, email_verified_at FROM users WHERE id = $1`, [userId])
    if (!alertWanted(type, rows[0])) return false
    if (!underDailyCap(userId)) return false
    return await sendMail({ to: rows[0].email, ...alertMessage(type, text, link) })
  } catch (err) {
    console.error('[alerts] could not email a notice:', err.message)
    return false
  }
}
