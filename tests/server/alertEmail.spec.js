import { beforeEach, describe, expect, it, vi } from 'vitest'

const query = vi.hoisted(() => vi.fn())
const sendMail = vi.hoisted(() => vi.fn())
const configured = vi.hoisted(() => ({ on: true }))
vi.mock('../../server/src/db.js', () => ({ pool: { query } }))
vi.mock('../../server/src/utils/mailer.js', () => ({ sendMail, mailConfigured: () => configured.on }))
const { alertMessage, alertWanted, emailNoticeIfWanted, MAX_ALERTS_PER_DAY, resetAlertCap, underDailyCap } = await import('../../server/src/services/alertEmail.service.js')
const { sanitizeSettings } = await import('../../server/src/utils/settings.js')

const row = (over = {}) => ({ email: 'player@example.com', settings: { emailAlerts: true }, email_verified_at: '2026-11-01T00:00:00Z', ...over })

beforeEach(() => {
  query.mockReset()
  sendMail.mockReset().mockResolvedValue(true)
  configured.on = true
  resetAlertCap()
})

describe('who gets an email alert', () => {
  it('needs the setting on, a confirmed address, and a goal or milestone notice', () => {
    expect(alertWanted('goal_reached', row())).toBe(true)
    expect(alertWanted('milestone', row())).toBe(true)
    expect(alertWanted('goal_reached', row({ settings: {} }))).toBe(false)
    expect(alertWanted('goal_reached', row({ settings: { emailAlerts: false } }))).toBe(false)
    expect(alertWanted('goal_reached', row({ email_verified_at: null }))).toBe(false)
    expect(alertWanted('new_follower', row())).toBe(false)
    expect(alertWanted('record', row())).toBe(false)
    expect(alertWanted('milestone', null)).toBe(false)
  })

  it('is a setting an account can save, and only as true or false', () => {
    expect(sanitizeSettings({ emailAlerts: true })).toEqual({ emailAlerts: true })
    expect(sanitizeSettings({ emailAlerts: false })).toEqual({ emailAlerts: false })
    expect(sanitizeSettings({ emailAlerts: 'yes' })).toEqual({})
  })
})

describe('the daily cap', () => {
  it('allows a few a day per account, then stops, and counts each account on its own', () => {
    const now = Date.now()
    for (let i = 0; i < MAX_ALERTS_PER_DAY; i++) expect(underDailyCap(1, now)).toBe(true)
    expect(underDailyCap(1, now)).toBe(false)
    expect(underDailyCap(2, now)).toBe(true)
    // A day later it starts again
    expect(underDailyCap(1, now + 86_400_001)).toBe(true)
  })
})

describe('the email', () => {
  it('says what happened, links to the right page on the site, and says why it was sent', () => {
    const m = alertMessage('goal_reached', 'You reached your 99 Slayer goal', '/player/yza?tab=goals')
    expect(m.subject).toBe('TickGains: You reached your 99 Slayer goal')
    expect(m.text).toContain('You reached your 99 Slayer goal')
    expect(m.text).toContain('/player/yza?tab=goals')
    expect(m.text).toContain('turned on email alerts')
    expect(alertMessage('milestone', 'x', 'https://evil.example').html).not.toContain('evil.example')
  })
})

describe('emailNoticeIfWanted', () => {
  it('sends to the account\'s address when it asked for alerts', async () => {
    query.mockResolvedValueOnce({ rows: [row()] })
    expect(await emailNoticeIfWanted(7, { type: 'milestone', text: 'New 99 Magic', link: '/player/yza' })).toBe(true)
    expect(sendMail).toHaveBeenCalledTimes(1)
    expect(sendMail.mock.calls[0][0].to).toBe('player@example.com')
    expect(sendMail.mock.calls[0][0].subject).toContain('New 99 Magic')
  })

  it('sends nothing when it did not ask, the address is unconfirmed, the type is other, mail is off, or the cap is reached', async () => {
    query.mockResolvedValueOnce({ rows: [row({ settings: {} })] })
    expect(await emailNoticeIfWanted(7, { type: 'milestone', text: 'a' })).toBe(false)
    query.mockResolvedValueOnce({ rows: [row({ email_verified_at: null })] })
    expect(await emailNoticeIfWanted(7, { type: 'milestone', text: 'a' })).toBe(false)
    expect(await emailNoticeIfWanted(7, { type: 'new_follower', text: 'a' })).toBe(false)
    configured.on = false
    expect(await emailNoticeIfWanted(7, { type: 'milestone', text: 'a' })).toBe(false)
    configured.on = true
    for (let i = 0; i < MAX_ALERTS_PER_DAY; i++) underDailyCap(7)
    query.mockResolvedValueOnce({ rows: [row()] })
    expect(await emailNoticeIfWanted(7, { type: 'milestone', text: 'a' })).toBe(false)
    expect(sendMail).not.toHaveBeenCalled()
  })

  it('never throws, even when the database or the mailer fails', async () => {
    query.mockRejectedValueOnce(new Error('db down'))
    expect(await emailNoticeIfWanted(7, { type: 'milestone', text: 'a' })).toBe(false)
  })
})

describe('a milestone email that opens the share window', () => {
  it('says so on its button, and leaves other notices alone', () => {
    const shared = alertMessage('milestone', 'You reached 99 Mining!', '/player/zezima?share=99-mining')
    expect(shared.html).toContain('Share your milestone')
    expect(shared.html).toContain('/player/zezima?share=99-mining')
    expect(alertMessage('milestone', 'You reached 90 Mining!', '/player/zezima').html).toContain('See your profile')
  })
})
