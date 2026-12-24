// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

const query = vi.fn()
const state = { fail: false }
vi.mock('../../server/src/db.js', () => ({ pool: { query: (...a) => (state.fail ? Promise.reject(new Error('db down')) : query(...a)) } }))

const { commandLabel, guildKey, personCode } = await import('../../server/src/utils/discordUsage.js')
const { recordDiscordUse, discordUsage } = await import('../../server/src/services/discordUsage.service.js')

describe('discord usage helpers', () => {
  it('names a command, with its subcommand when it has one', () => {
    expect(commandLabel({ name: 'gains', options: [{ type: 3, name: 'player', value: 'Zezima' }] })).toBe('gains')
    expect(commandLabel({ name: 'clan', options: [{ type: 1, name: 'top', options: [] }] })).toBe('clan top')
    expect(commandLabel({ name: 'me', options: [{ type: 1, name: 'set' }] })).toBe('me set')
    expect(commandLabel({ name: 'Weird Name!' })).toBeNull()
    expect(commandLabel(undefined)).toBeNull()
  })

  it('keeps only real server ids', () => {
    expect(guildKey('123456789012345678')).toBe('123456789012345678')
    expect(guildKey(null)).toBe('')
    expect(guildKey('abc; drop table')).toBe('')
  })

  it('gives the same short code for the same person and never contains the id', () => {
    const a = personCode('111122223333', 'salt')
    expect(a).toBe(personCode('111122223333', 'salt'))
    expect(a).not.toBe(personCode('111122223334', 'salt'))
    expect(a).toHaveLength(12)
    expect(a).not.toContain('1111')
  })
})

describe('recording and reading usage', () => {
  beforeEach(() => query.mockReset())

  it('counts one use and one person, and never throws', async () => {
    query.mockResolvedValue({ rows: [] })
    await recordDiscordUse({ name: 'clan', options: [{ type: 1, name: 'info' }] }, '999988887777', '555566667777888899')
    const sql = query.mock.calls.map((c) => c[0])
    expect(sql[0]).toContain('INSERT INTO discord_usage')
    expect(query.mock.calls[0][1].slice(1)).toEqual(['clan info', '555566667777888899'])
    expect(sql[1]).toContain('discord_usage_people')
    expect(JSON.stringify(query.mock.calls)).not.toContain('999988887777')
  })

  it('never lets a database error reach the caller', async () => {
    state.fail = true
    let threw = false
    try {
      await recordDiscordUse({ name: 'gains' }, '999988887777', null)
    } catch {
      threw = true
    }
    state.fail = false
    expect(threw).toBe(false)
  })

  it('does nothing for something that is not a command', async () => {
    await recordDiscordUse({ name: '' }, '999988887777', null)
    expect(query).not.toHaveBeenCalled()
  })

  it('shapes the owner view with a clan name where a server is connected', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ uses: 5, dm_uses: 1, servers: 2 }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ command: 'gains', uses: 3 }, { command: 'clan top', uses: 2 }] })
      .mockResolvedValueOnce({ rows: [{ guild_id: '111111', uses: 4, last_day: '2026-12-24', top_command: 'gains' }] })
      .mockResolvedValueOnce({ rows: [{ guild_id: '111111', name: 'The Killer Clan', slug: 'the-killer-clan' }] })
      .mockResolvedValueOnce({ rows: [{ everyone: 3, dm: 1 }] })
      .mockResolvedValueOnce({ rows: [{ guild_id: '111111', people: 2 }] })
    const r = await discordUsage(7)
    expect(r).toMatchObject({ uses: 5, dmUses: 1, servers: 2, people: 3, dmPeople: 1 })
    expect(r.daily).toHaveLength(7)
    expect(r.commands[0]).toEqual({ command: 'gains', uses: 3 })
    expect(r.serverList).toEqual([{ guildId: '111111', uses: 4, people: 2, lastDay: '2026-12-24', topCommand: 'gains', clan: { name: 'The Killer Clan', slug: 'the-killer-clan' } }])
  })
})
