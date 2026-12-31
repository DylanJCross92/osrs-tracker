// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'

// The pool answers the claim lookup; the player lookups are stubbed so no database or hiscores is needed.
const claimed = { value: true }
vi.mock('../../server/src/db.js', () => ({
  pool: {
    query: vi.fn(async (sql) => {
      if (String(sql).includes('FROM discord_links')) return { rows: [{ username: 'zezima' }] }
      if (String(sql).includes('FROM profile_claims')) return { rows: claimed.value ? [{ '?column?': 1 }] : [] }
      return { rows: [] }
    }),
  },
}))
vi.mock('../../server/src/services/players.service.js', () => ({
  addPlayer: vi.fn(),
  getLatestSnapshot: vi.fn(),
  getRecentTrackedSnapshots: vi.fn(),
  getPlayerByUsername: vi.fn(async (name) => ({ id: 5, username: String(name).toLowerCase(), displayName: String(name), mode: 'main' })),
}))
const week = { xpGained: 2_000_000 }
vi.mock('../../server/src/services/cards.service.js', () => ({ getWeeklyCardData: vi.fn(async () => week) }))
vi.mock('../../server/src/services/discordUsage.service.js', () => ({ recordPlayerLookup: vi.fn() }))

const { runCommand, privateCommands } = await import('../../server/src/services/discordBot.service.js')

const invite = (options = []) => ({ name: 'invite', options })

describe('/invite in the bot', () => {
  beforeEach(() => {
    claimed.value = true
    week.xpGained = 2_000_000
  })

  it('posts the invite link for the player linked with /me set, for everyone in the channel to see', async () => {
    const out = await runCommand(invite(), '111')
    expect(out.embeds[0].title).toBe('zezima invited you to TickGains')
    expect(out.embeds[0].url).toBe('https://tickgains.com/invite/zezima')
    expect(out.embeds[0].description).toContain('2M XP')
    expect(privateCommands.has('invite')).toBe(false)
  })

  it('uses the player typed, and leaves the week out when nothing was gained', async () => {
    week.xpGained = 0
    const out = await runCommand(invite([{ name: 'player', type: 3, value: 'Mira' }]), '111')
    expect(out.embeds[0].url).toBe('https://tickgains.com/invite/mira')
    expect(out.embeds[0].description).not.toContain('gained')
    expect(out.embeds[0].image).toBeUndefined()
  })

  it('says to claim the profile first when nobody owns it, instead of a link that would connect no one', async () => {
    claimed.value = false
    const out = await runCommand(invite(), '111')
    expect(out.embeds[0].description).toContain('has not been claimed on TickGains yet')
    expect(out.embeds[0].description).toContain('/player/zezima')
    expect(out.embeds[0].url).toBeUndefined()
  })
})
