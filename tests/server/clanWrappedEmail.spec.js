// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { ANNOUNCEMENTS, CLAN_WRAPPED_KEY, clanWrappedEmail } from '../../server/src/utils/announcementEmail.js'

describe('the Clan Wrapped announcement email', () => {
  const mail = clanWrappedEmail({ unsubscribeUrl: 'https://tickgains.com/unsubscribe?t=abc' })

  it('is one of the announcements the owner can preview and send', () => {
    expect(ANNOUNCEMENTS[CLAN_WRAPPED_KEY].build).toBe(clanWrappedEmail)
  })

  it('says what a clan gets and has a button to the Clan Wrapped page', () => {
    for (const t of ['The podium', '14 awards', '11 clan achievements', 'Every day of the year']) {
      expect(mail.html).toContain(t)
      expect(mail.text).toContain(t)
    }
    expect(mail.html).toContain('href="https://tickgains.com/clan-wrapped"')
    expect(mail.text).toContain('https://tickgains.com/clan-wrapped')
  })

  it('shows the page with pictures, each at a full URL on the site, with a description for when images are off', () => {
    for (const n of ['hero', 'podium', 'awards', 'achievements', 'year']) expect(mail.html).toContain(`src="https://tickgains.com/email/clan-wrapped-${n}.jpg"`)
    expect(mail.html).toContain('made-up names')
    expect([...mail.html.matchAll(/<img [^>]*clan-wrapped-[^>]*alt="([^"]+)"/g)].length).toBe(5)
  })

  it('states the limits the import really has', () => {
    for (const t of ['leaders, administrators and moderators', 'claimed on TickGains', 'Up to 500 members', '1 import an hour', '3 clans per account']) expect(mail.html).toContain(t)
  })

  it('has an unsubscribe link and carries nothing about the reader', () => {
    expect(mail.html).toContain('https://tickgains.com/unsubscribe?t=abc')
    expect(mail.text).toContain('Unsubscribe from news emails')
    expect(mail.html).not.toMatch(/@[a-z0-9-]+\.[a-z]{2,}/i)
  })
})
