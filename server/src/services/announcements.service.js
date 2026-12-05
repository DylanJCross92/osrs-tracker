import { mailConfigured, sendMail } from '../utils/mailer.js'
import { ANNOUNCEMENTS } from '../utils/announcementEmail.js'
import { AuthError } from './auth.service.js'

// The owner's look at an announcement email before it goes anywhere (see utils/announcementEmail.js for what it says): the email as it will
// arrive, and a test copy to the owner's own address. Nothing here emails anyone else.

const site = () => process.env.SITE_URL || 'https://tickgains.com'

// A preview or a test has nobody to unsubscribe, so its link is the bare page.
function build(key) {
  if (!Object.hasOwn(ANNOUNCEMENTS, key)) throw new AuthError('No such announcement.', 404)
  return ANNOUNCEMENTS[key].build({ unsubscribeUrl: `${site()}/unsubscribe` })
}

/** { key, subject, html, configured }: configured says whether this server can send email at all. */
export function announcementPreview(key) {
  const email = build(key)
  return { key, subject: email.subject, html: email.html, configured: mailConfigured() }
}

/** Sends the email to one address (the owner's own, to check it), marked as a test. */
export async function sendAnnouncementTest(key, to) {
  const email = build(key)
  if (!to) throw new AuthError('Your account has no email address to send the test to.', 409)
  if (!mailConfigured()) throw new AuthError('Email is not set up on this server (no RESEND_API_KEY).', 503)
  const ok = await sendMail({ to, subject: `[Test] ${email.subject}`, text: email.text, html: email.html })
  if (!ok) throw new AuthError('The test email could not be sent.', 502)
  return { ok: true, sentTo: to }
}
