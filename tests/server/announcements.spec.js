import { beforeEach, describe, expect, it, vi } from 'vitest'

const mail = vi.hoisted(() => ({ mailConfigured: vi.fn(() => true), sendMail: vi.fn(async () => true) }))
vi.mock('../../server/src/utils/mailer.js', () => mail)
vi.mock('../../server/src/services/auth.service.js', () => ({
  AuthError: class extends Error {
    constructor(message, status) {
      super(message)
      this.status = status
    }
  },
}))
vi.mock('../../server/src/services/claimNudge.service.js', () => ({ unsubscribeUrlFor: vi.fn(async (id) => `https://tickgains.com/unsubscribe?t=user${id}`) }))

// The few tables the send touches, held in memory.
const db = vi.hoisted(() => ({ users: [], subscribers: [], excluded: [], sent: [], done: [] }))
vi.mock('../../server/src/db.js', () => ({
  pool: {
    query: vi.fn(async (sql, params) => {
      if (sql.startsWith('INSERT INTO announcement_sends')) return db.sent.push({ email: params[1] })
      if (sql.startsWith('INSERT INTO announcement_done')) return db.done.includes(params[0]) || db.done.push(params[0])
      if (sql.includes('FROM announcement_sends')) return { rows: db.sent }
      if (sql.includes('FROM announcement_done')) return { rows: db.done.filter((k) => k === params[0]) }
      if (sql.includes('UNION ALL')) return { rows: db.excluded }
      if (sql.includes('FROM email_subscribers')) return { rows: db.subscribers }
      return { rows: db.users }
    }),
  },
}))

import { announcementStatus, runAnnouncement, sendAnnouncementTest, startAnnouncement } from '../../server/src/services/announcements.service.js'
import { buildAudience } from '../../server/src/utils/announcementAudience.js'
import { THEMES_KEY, themesEmail } from '../../server/src/utils/announcementEmail.js'

const noWait = async () => {}
const settled = () => vi.waitFor(async () => expect((await announcementStatus(THEMES_KEY)).run.running).toBe(false), { timeout: 4000 })

beforeEach(() => {
  vi.clearAllMocks()
  vi.unstubAllEnvs()
  vi.stubEnv('NOTIFY_FROM', 'TickGains <news@example.test>')
  Object.assign(db, { users: [{ id: 1, email: 'ann@example.test' }], subscribers: [{ email: 'cy@example.test', unsub_token: 'cytoken' }], excluded: [], sent: [], done: [] })
})

describe('the themes announcement', () => {
  it('says what themes are, links to the site and carries the unsubscribe link given to it', () => {
    const email = themesEmail({ unsubscribeUrl: 'https://tickgains.com/unsubscribe?t=abc' })
    expect(email.subject).toBe('New on TickGains: wear your skill cape on your profile')
    for (const words of ['A cape for every 99', 'Firekeeper', 'press Theme', 'claim your player']) expect(email.text).toContain(words)
    expect(email.html).toContain('href="https://tickgains.com/unsubscribe?t=abc"')
    expect(email.text).toContain('Unsubscribe from news emails: https://tickgains.com/unsubscribe?t=abc')
  })

  it('previews with the numbers, without sending anything', async () => {
    const status = await announcementStatus(THEMES_KEY)
    expect(status).toMatchObject({ key: THEMES_KEY, configured: true, ownSender: true, audience: { accounts: 1, subscribers: 1, total: 2 }, alreadySent: 0, remaining: 2, done: false })
    expect(status.html).toContain('Wear your skill cape on your profile')
    expect(mail.sendMail).not.toHaveBeenCalled()
  })

  it('sends a marked test to the one address asked for, and does not count it', async () => {
    expect(await sendAnnouncementTest(THEMES_KEY, 'owner@example.test')).toEqual({ ok: true, sentTo: 'owner@example.test' })
    expect(mail.sendMail).toHaveBeenCalledTimes(1)
    expect(mail.sendMail.mock.calls[0][0]).toMatchObject({ to: 'owner@example.test', subject: '[Test] New on TickGains: wear your skill cape on your profile' })
    expect(db.sent).toEqual([])
    expect(db.done).toEqual([])
  })

  it('says why when it cannot', async () => {
    await expect(announcementStatus('nothing')).rejects.toMatchObject({ status: 404 })
    await expect(announcementStatus('toString')).rejects.toMatchObject({ status: 404 })
    await expect(sendAnnouncementTest(THEMES_KEY, '')).rejects.toMatchObject({ status: 409 })
    mail.sendMail.mockResolvedValueOnce(false)
    await expect(sendAnnouncementTest(THEMES_KEY, 'owner@example.test')).rejects.toMatchObject({ status: 502 })
    mail.mailConfigured.mockReturnValueOnce(false)
    await expect(sendAnnouncementTest(THEMES_KEY, 'owner@example.test')).rejects.toMatchObject({ status: 503 })
  })
})

describe('sending to the list', () => {
  it('emails each person once with their own unsubscribe link, then is done and cannot be sent again', async () => {
    expect(await startAnnouncement(THEMES_KEY)).toEqual({ started: true, remaining: 2 })
    await settled()
    const sent = mail.sendMail.mock.calls.map(([m]) => [m.to, m.headers['List-Unsubscribe']])
    expect(sent).toEqual([
      ['ann@example.test', '<https://tickgains.com/unsubscribe?t=user1>'],
      ['cy@example.test', '<https://tickgains.com/unsubscribe?t=cytoken>'],
    ])
    expect(await announcementStatus(THEMES_KEY)).toMatchObject({ done: true, alreadySent: 2, remaining: 0 })
    // Someone who signs up afterwards does not bring it back.
    db.users.push({ id: 2, email: 'new@example.test' })
    expect((await announcementStatus(THEMES_KEY)).done).toBe(true)
    await expect(startAnnouncement(THEMES_KEY)).rejects.toMatchObject({ status: 409 })
    expect(mail.sendMail).toHaveBeenCalledTimes(2)
  })

  it('stays after a failure for one more try at those, and is done after that either way', async () => {
    mail.sendMail.mockImplementation(async (m) => m.to !== 'cy@example.test')
    await startAnnouncement(THEMES_KEY)
    await settled()
    expect(await announcementStatus(THEMES_KEY)).toMatchObject({ done: false, alreadySent: 1, remaining: 1, run: { sent: 1, failed: 1 } })
    mail.sendMail.mockClear()
    await startAnnouncement(THEMES_KEY)
    await settled()
    expect(mail.sendMail.mock.calls.map(([m]) => m.to)).toEqual(['cy@example.test'])
    expect(await announcementStatus(THEMES_KEY)).toMatchObject({ done: true, run: { sent: 0, failed: 1 } })
    mail.sendMail.mockImplementation(async () => true)
  })

  it('does not start twice when pressed twice at once', async () => {
    const results = await Promise.allSettled([startAnnouncement(THEMES_KEY), startAnnouncement(THEMES_KEY)])
    expect(results.map((r) => r.status)).toEqual(['fulfilled', 'rejected'])
    expect(results[1].reason.status).toBe(409)
    await settled()
    expect(mail.sendMail).toHaveBeenCalledTimes(2)
  })

  it('sends nothing without a mail service or the site’s own sending address', async () => {
    vi.stubEnv('NOTIFY_FROM', '')
    await expect(startAnnouncement(THEMES_KEY)).rejects.toMatchObject({ status: 503 })
    vi.stubEnv('NOTIFY_FROM', 'TickGains <news@example.test>')
    mail.mailConfigured.mockReturnValueOnce(false)
    await expect(startAnnouncement(THEMES_KEY)).rejects.toMatchObject({ status: 503 })
    expect(mail.sendMail).not.toHaveBeenCalled()
  })
})

describe('buildAudience', () => {
  it('has one entry per address, an account winning over a subscriber, ignoring case and spaces', () => {
    const out = buildAudience({
      users: [{ id: 1, email: 'Ann@Example.com' }, { id: 2, email: 'bob@example.com' }],
      subscribers: [{ email: ' ann@example.com ', unsub_token: 'x' }, { email: 'cy@example.com', unsub_token: 'y' }],
    })
    expect(out.map((r) => [r.email, r.kind])).toEqual([['Ann@Example.com', 'user'], ['bob@example.com', 'user'], ['cy@example.com', 'subscriber']])
    expect(out[0].userId).toBe(1)
    expect(out[2].token).toBe('y')
  })
  it('leaves out anyone excluded or already sent to, on either list, and anything that is not an address', () => {
    const out = buildAudience({
      users: [{ id: 1, email: 'ann@example.com' }, { id: 2, email: '' }, { id: 3, email: 'not-an-email' }, { id: 4, email: 'gone@example.com' }],
      subscribers: [{ email: 'Team@example.com', unsub_token: 't' }, { email: 'cy@example.com', unsub_token: 'y' }],
      excluded: ['GONE@example.com', 'team@example.com'],
      alreadySent: ['ANN@example.com'],
    })
    expect(out.map((r) => r.email)).toEqual(['cy@example.com'])
    expect(buildAudience()).toEqual([])
  })
})

describe('runAnnouncement', () => {
  const folk = ['a', 'b', 'c', 'd'].map((x) => ({ email: `${x}@example.com` }))

  it('records each success, carries on past a failure, and closes off after the whole list', async () => {
    const recorded = []
    const finish = vi.fn(async () => {})
    const state = await runAnnouncement({ recipients: folk, send: async (r) => r.email !== 'b@example.com', record: async (r) => recorded.push(r.email), finish, wait: noWait })
    expect(recorded).toEqual(['a@example.com', 'c@example.com', 'd@example.com'])
    expect(state).toMatchObject({ running: false, total: 4, sent: 3, failed: 1, stoppedReason: '' })
    expect(finish).toHaveBeenCalledTimes(1)
  })
  it('stops after several failures in a row, and does not close off', async () => {
    const many = Array.from({ length: 20 }, (_, i) => ({ email: `p${i}@example.com` }))
    const finish = vi.fn(async () => {})
    let tries = 0
    const state = await runAnnouncement({ recipients: many, send: async () => { tries++; throw new Error('boom') }, record: async () => {}, finish, wait: noWait })
    expect(tries).toBe(5)
    expect(state.stoppedReason).toContain('5 failures in a row')
    expect(finish).not.toHaveBeenCalled()
  })
  it('pauses between messages, not before the first', async () => {
    const waits = []
    await runAnnouncement({ recipients: folk, send: async () => true, record: async () => {}, wait: async (ms) => waits.push(ms), pause: 600 })
    expect(waits).toEqual([600, 600, 600])
  })
})
