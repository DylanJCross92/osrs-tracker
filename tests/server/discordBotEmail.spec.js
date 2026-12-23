// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { ANNOUNCEMENTS, DISCORD_BOT_KEY, DISCORD_BOT_URL, discordBotEmail } from '../../server/src/utils/announcementEmail.js'

describe('the Discord bot announcement email', () => {
  const mail = discordBotEmail({ unsubscribeUrl: 'https://tickgains.com/unsubscribe?t=abc' })

  it('is one of the announcements the owner can preview and send', () => {
    expect(ANNOUNCEMENTS[DISCORD_BOT_KEY].build).toBe(discordBotEmail)
    expect(Object.keys(ANNOUNCEMENTS)).toContain('themes-2026-12')
  })

  it('names every command and has an Add to Discord button to the real install link', () => {
    expect(mail.subject).toBe('New: the TickGains Discord bot')
    for (const c of ['/gains', '/stats and /compare', '/plan', '/wrapped', '/quest', '/price', '/xp', '/me set']) {
      expect(mail.html).toContain(c)
      expect(mail.text).toContain(c)
    }
    expect(DISCORD_BOT_URL).toBe('https://discord.com/oauth2/authorize?client_id=1585129808944431258')
    expect(mail.html).toContain(`href="${DISCORD_BOT_URL}"`)
    expect(mail.text).toContain(DISCORD_BOT_URL)
    expect(mail.html).toContain('Add to Discord')
  })

  it('has an unsubscribe link and carries nothing about the reader', () => {
    expect(mail.html).toContain('https://tickgains.com/unsubscribe?t=abc')
    expect(mail.text).toContain('Unsubscribe from news emails')
    expect(mail.html).not.toMatch(/@[a-z0-9-]+\.[a-z]{2,}/i)
  })
})
