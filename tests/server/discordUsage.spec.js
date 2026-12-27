// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

const query = vi.fn()
const state = { fail: false }
vi.mock('../../server/src/db.js', () => ({ pool: { query: (...a) => (state.fail ? Promise.reject(new Error('db down')) : query(...a)) } }))

const { commandLabel, guildKey, outcomeCounts, personCode, SLOW_MS } = await import('../../server/src/utils/discordUsage.js')
const { recordDiscordUse, recordDiscordOutcome, recordPlayerLookup, discordUsage } = await import('../../server/src/services/discordUsage.service.js')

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
      .mockResolvedValueOnce({ rows: [{ command: 'gains', uses: 3, timed: 3, sorries: 1, errors: 0, slow: 1, ms_total: '4500' }, { command: 'clan top', uses: 2, timed: 1, sorries: 0, errors: 1, slow: 0, ms_total: '500' }] })
      .mockResolvedValueOnce({ rows: [{ guild_id: '111111', uses: 4, last_day: '2026-12-24', top_command: 'gains' }] })
      .mockResolvedValueOnce({ rows: [{ guild_id: '111111', name: 'The Killer Clan', slug: 'the-killer-clan' }] })
      .mockResolvedValueOnce({ rows: [{ everyone: 3, dm: 1 }] })
      .mockResolvedValueOnce({ rows: [{ guild_id: '111111', people: 2 }] })
      .mockResolvedValueOnce({ rows: [{ username: 'zezima', display_name: 'Zezima', uses: 6, days: 3 }] })
      .mockResolvedValueOnce({ rows: [{ total: 4, recent: 1, claimed: 2 }] })
      .mockResolvedValueOnce({ rows: [{ username: 'zezima', display_name: 'Zezima', created_at: '2026-12-20T10:00:00Z', claimed: true }] })
    const r = await discordUsage(7)
    expect(r).toMatchObject({ uses: 5, dmUses: 1, servers: 2, people: 3, dmPeople: 1 })
    expect(r.daily).toHaveLength(7)
    expect(r.commands[0]).toMatchObject({ command: 'gains', uses: 3 })
    expect(r.topPlayers).toEqual([{ username: 'zezima', displayName: 'Zezima', uses: 6, days: 3 }])
    expect(r.linked).toEqual({ total: 4, recent: 1, claimed: 2, list: [{ username: 'zezima', displayName: 'Zezima', linkedAt: '2026-12-20T10:00:00Z', claimed: true }] })
    expect(JSON.stringify(r.linked)).not.toMatch(/discord_user|user_id/)
    expect(r.serverList).toEqual([{ guildId: '111111', uses: 4, people: 2, lastDay: '2026-12-24', topCommand: 'gains', clan: { name: 'The Killer Clan', slug: 'the-killer-clan' } }])
  })

  it('adds up what went wrong across the commands', async () => {
    query
      .mockResolvedValueOnce({ rows: [{ uses: 5, dm_uses: 0, servers: 0 }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ command: 'gains', uses: 3, timed: 3, sorries: 1, errors: 0, slow: 1, ms_total: '4500' }, { command: 'clan top', uses: 2, timed: 1, sorries: 0, errors: 1, slow: 0, ms_total: '500' }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ everyone: 1, dm: 0 }] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ total: 0, recent: 0, claimed: 0 }] })
      .mockResolvedValueOnce({ rows: [] })
    const r = await discordUsage(7)
    expect(r.problems).toEqual({ timed: 4, sorries: 1, errors: 1, slow: 1, avgMs: 1250 })
    expect(r.commands[0].avgMs).toBe(1500)
  })
})

describe('outcomes and player lookups', () => {
  beforeEach(() => query.mockReset())

  it('turns how a command ended into counts, with slow ones marked', () => {
    expect(outcomeCounts('ok', 800)).toEqual({ sorries: 0, errors: 0, slow: 0, ms: 800 })
    expect(outcomeCounts('sorry', 1200)).toEqual({ sorries: 1, errors: 0, slow: 0, ms: 1200 })
    expect(outcomeCounts('error', SLOW_MS + 1)).toMatchObject({ errors: 1, slow: 1 })
    expect(outcomeCounts('ok', NaN)).toEqual({ sorries: 0, errors: 0, slow: 0, ms: 0 })
    expect(outcomeCounts('ok', 99_999_999).ms).toBe(600_000)
  })

  it('adds the outcome to the day it started on, for that command and server', async () => {
    query.mockResolvedValue({ rows: [] })
    await recordDiscordOutcome({ name: 'gains' }, '555566667777888899', 'sorry', 1500, '2026-12-27')
    expect(query.mock.calls[0][0]).toContain('INSERT INTO discord_usage')
    expect(query.mock.calls[0][1]).toEqual(['2026-12-27', 'gains', '555566667777888899', 1, 0, 0, 1500])
  })

  it('counts a lookup of a player by id only, and ignores nonsense', async () => {
    query.mockResolvedValue({ rows: [] })
    await recordPlayerLookup(42)
    expect(query.mock.calls[0][0]).toContain('discord_player_lookups')
    expect(query.mock.calls[0][1][1]).toBe(42)
    query.mockClear()
    await recordPlayerLookup('42; drop table players')
    await recordPlayerLookup(0)
    await recordDiscordOutcome({ name: '' }, null, 'ok', 5)
    expect(query).not.toHaveBeenCalled()
  })

  it('never lets a database error reach the caller', async () => {
    state.fail = true
    await expect(recordPlayerLookup(42)).resolves.toBeUndefined()
    await expect(recordDiscordOutcome({ name: 'gains' }, null, 'ok', 5)).resolves.toBeUndefined()
    state.fail = false
  })
})
