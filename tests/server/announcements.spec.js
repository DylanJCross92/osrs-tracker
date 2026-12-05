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

import { announcementPreview, sendAnnouncementTest } from '../../server/src/services/announcements.service.js'
import { THEMES_KEY, themesEmail } from '../../server/src/utils/announcementEmail.js'

describe('the themes announcement', () => {
  beforeEach(() => vi.clearAllMocks())

  it('says what themes are, links to the site and carries the unsubscribe link given to it', () => {
    const email = themesEmail({ unsubscribeUrl: 'https://tickgains.com/unsubscribe?t=abc' })
    expect(email.subject).toBe('New on TickGains: wear your skill cape on your profile')
    for (const words of ['A cape for every 99', 'Firekeeper', 'press Theme', 'claim your player']) expect(email.text).toContain(words)
    expect(email.html).toContain('href="https://tickgains.com/unsubscribe?t=abc"')
    expect(email.text).toContain('Unsubscribe from news emails: https://tickgains.com/unsubscribe?t=abc')
  })

  it('previews without sending anything', () => {
    const preview = announcementPreview(THEMES_KEY)
    expect(preview).toMatchObject({ key: THEMES_KEY, configured: true })
    expect(preview.html).toContain('Wear your skill cape on your profile')
    expect(mail.sendMail).not.toHaveBeenCalled()
  })

  it('sends a marked test to the one address asked for', async () => {
    expect(await sendAnnouncementTest(THEMES_KEY, 'owner@example.test')).toEqual({ ok: true, sentTo: 'owner@example.test' })
    expect(mail.sendMail).toHaveBeenCalledTimes(1)
    expect(mail.sendMail.mock.calls[0][0]).toMatchObject({ to: 'owner@example.test', subject: '[Test] New on TickGains: wear your skill cape on your profile' })
  })

  it('says why when it cannot', async () => {
    expect(() => announcementPreview('nothing')).toThrow('No such announcement.')
    expect(() => announcementPreview('toString')).toThrow('No such announcement.')
    await expect(sendAnnouncementTest(THEMES_KEY, '')).rejects.toMatchObject({ status: 409 })
    mail.sendMail.mockResolvedValueOnce(false)
    await expect(sendAnnouncementTest(THEMES_KEY, 'owner@example.test')).rejects.toMatchObject({ status: 502 })
    mail.mailConfigured.mockReturnValueOnce(false)
    await expect(sendAnnouncementTest(THEMES_KEY, 'owner@example.test')).rejects.toMatchObject({ status: 503 })
  })
})
