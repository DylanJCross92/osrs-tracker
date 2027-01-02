// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_SETTINGS, bingoFinishedMessage, bingoStartedMessage, cleanSettings, clanBingoReply, clanCompetitionReply, clanInfoReply, clanTopReply, competitionFinishedMessage, detectMilestones, messagesFor, milestonesMessage, packWebhook, parseWebhookUrl, settingOf, testMessage, unpackWebhook, weeklyRecapMessage } from '../../server/src/utils/clanDiscord.js'

const TOKEN = 'abcDEF_123-abcDEF_123-abcDEF_123-abcDEF_123'
const clan = { slug: 'iron-clan', name: 'Iron Clan' }

describe('the pasted webhook address', () => {
  it('reads the id and token from a Discord webhook address', () => {
    expect(parseWebhookUrl(`https://discord.com/api/webhooks/123456789012345678/${TOKEN}`)).toEqual({ id: '123456789012345678', token: TOKEN })
    expect(parseWebhookUrl(` https://discordapp.com/api/v10/webhooks/123456789012345678/${TOKEN}/ `)).toEqual({ id: '123456789012345678', token: TOKEN })
    expect(parseWebhookUrl(`https://ptb.discord.com/api/webhooks/123456789012345678/${TOKEN}`)).not.toBeNull()
  })
  it('refuses any other address, so the server can never be pointed elsewhere', () => {
    for (const bad of [
      '',
      'hello',
      `http://discord.com/api/webhooks/123456789012345678/${TOKEN}`,
      `https://discord.com.evil.example/api/webhooks/123456789012345678/${TOKEN}`,
      `https://evil.example/https://discord.com/api/webhooks/123456789012345678/${TOKEN}`,
      `https://discord.com/api/webhooks/123456789012345678/${TOKEN}?thread_id=1`,
      `https://discord.com/api/webhooks/abc/${TOKEN}`,
      'https://discord.com/api/webhooks/123456789012345678/short',
      'http://localhost:4000/api/webhooks/123456789012345678/' + TOKEN,
    ]) expect(parseWebhookUrl(bad)).toBeNull()
  })
  it('is kept as id/token and read back', () => {
    const packed = packWebhook({ id: '123456789012345678', token: TOKEN })
    expect(packed).toBe(`123456789012345678/${TOKEN}`)
    expect(unpackWebhook(packed)).toEqual({ id: '123456789012345678', token: TOKEN })
    expect(unpackWebhook('nonsense')).toBeNull()
    expect(unpackWebhook(null)).toBeNull()
  })
})

describe('settings', () => {
  it('start with everything on, and change only what the body says', () => {
    expect(cleanSettings({})).toEqual(DEFAULT_SETTINGS)
    expect(cleanSettings({ milestones: false })).toEqual({ competitions: true, milestones: false, weekly: true, calendar: true })
    expect(cleanSettings({ weekly: false, nonsense: true, competitions: 'no' }, { competitions: true, milestones: false, weekly: true })).toEqual({ competitions: true, milestones: false, weekly: false, calendar: true })
  })
  it('say which setting an event belongs to', () => {
    expect([settingOf('competition_started'), settingOf('competition_finished'), settingOf('milestone'), settingOf('weekly'), settingOf('other')]).toEqual(['competitions', 'competitions', 'milestones', 'weekly', null])
  })
})

describe('milestones', () => {
  const skills = (level, xp = 0, rest = {}) => ({ skills: { Mining: { level, xp }, Fishing: { level: 50, xp: 100_000 }, ...rest } })
  it('notices reaching 99 and 200m xp', () => {
    expect(detectMilestones(skills(98, 12_000_000), skills(99, 13_100_000))).toEqual([{ type: '99', skill: 'Mining' }])
    expect(detectMilestones(skills(99, 199_999_000), skills(99, 200_000_000))).toEqual([{ type: '200m', skill: 'Mining' }])
    expect(detectMilestones(skills(98, 12_000_000), skills(99, 200_000_000)).map((m) => m.type)).toEqual(['99', '200m'])
  })
  it('says nothing for a skill that was already there, or for no earlier check', () => {
    expect(detectMilestones(skills(99, 14_000_000), skills(99, 15_000_000))).toEqual([])
    expect(detectMilestones(null, skills(99, 14_000_000))).toEqual([])
    expect(detectMilestones(skills(98), { skills: null })).toEqual([])
  })
  it('notices every skill reaching 99', () => {
    const all = (level, except) => ({ skills: Object.fromEntries(['Attack', 'Mining', 'Fishing'].map((s) => [s, { level: s === except ? 98 : level, xp: 1 }])) })
    expect(detectMilestones(all(99, 'Fishing'), all(99)).map((m) => m.type)).toEqual(['99', 'maxed'])
    expect(detectMilestones(all(99), all(99))).toEqual([])
  })
})

describe('the messages', () => {
  it('describe a finished competition with the medals and no way to mention anyone', () => {
    const body = competitionFinishedMessage(clan, { id: 5, title: 'Mining week', metric: 'skill_xp', skill: 'Mining', entrants: 12 }, [
      { rank: 1, displayName: 'Zezima', gain: 2_500_000 },
      { rank: 2, displayName: '@everyone', gain: 1_000_000 },
      { rank: 3, displayName: 'Lynx', gain: 5_000 },
    ])
    const text = body.embeds[0].description
    expect(text).toContain('🥇 **Zezima** +2.5M')
    expect(text).toContain('everyone')
    expect(text).not.toContain('@')
    expect(body.embeds[0].fields[1].value).toBe('12')
    expect(body.embeds[0].url).toContain('/competitions/5')
  })
  it('say so when nobody gained', () => {
    const body = competitionFinishedMessage(clan, { id: 1, title: 'T', metric: 'overall_xp' }, [{ rank: 1, displayName: 'A', gain: 0 }])
    expect(body.embeds[0].description).toBe('Nobody gained any XP this time.')
  })
  it('group milestones, the biggest first, and cut a long list', () => {
    const items = [{ name: 'A', type: '99', skill: 'Mining' }, { name: 'B', type: 'maxed', skill: null }, { name: 'C', type: '200m', skill: 'Slayer' }]
    const lines = milestonesMessage(clan, items).embeds[0].description.split('\n')
    expect(lines[0]).toContain('maxed')
    expect(lines[1]).toContain('200m Slayer')
    const many = Array.from({ length: 30 }, (_, i) => ({ name: `P${i}`, type: '99', skill: 'Mining' }))
    const d = milestonesMessage(clan, many).embeds[0].description
    expect(d.split('\n')).toHaveLength(16)
    expect(d).toContain('and 15 more')
  })
  it('make one message of all the waiting milestones, and one of each other event', () => {
    const events = [
      { id: 1, kind: 'milestone', payload: { name: 'A', type: '99', skill: 'Mining' } },
      { id: 2, kind: 'competition_started', payload: { id: 3, title: 'Race', metric: 'overall_xp', endsAt: '2026-12-30T00:00:00Z' } },
      { id: 3, kind: 'milestone', payload: { name: 'B', type: '99', skill: 'Fishing' } },
      { id: 4, kind: 'mystery', payload: {} },
    ]
    const out = messagesFor(clan, events)
    expect(out.map((m) => m.ids)).toEqual([[2], [4], [1, 3]])
    expect(out[1].body).toBeNull()
    expect(out[0].body.embeds[0].title).toBe('Race has started')
  })
  it('write the weekly recap and the test message', () => {
    const body = weeklyRecapMessage(clan, { top: [{ displayName: 'A', gain: 3_000_000 }], total: 5_000_000, active: 4, members: 10 })
    expect(body.embeds[0].description).toContain('**1.** A +3M')
    expect(body.embeds[0].fields.map((f) => f.value)).toEqual(['5M', '4 of 10'])
    expect(testMessage(clan).embeds[0].title).toContain('connected')
  })
})

describe('the /clan replies', () => {
  it('lists the top gainers and leaves out anyone with no gain', () => {
    const body = clanTopReply(clan, [{ displayName: 'A', weekGain: 3_000_000 }, { displayName: 'B', weekGain: 0 }])
    expect(body.embeds[0].description).toBe('🥇 **A** +3M')
    expect(clanTopReply(clan, []).embeds[0].description).toMatch(/Nobody has gained/)
  })
  it('shows a clan with who runs it and what is on', () => {
    const f = clanInfoReply(clan, { members: 40, owner: 'Zezima', mods: ['A', 'B'], weekTotal: 9_000_000, active: 12, competition: { title: 'Race', status: 'running' } }).embeds[0].fields
    expect(f.map((x) => x.name)).toEqual(['Members', 'XP this week', 'Active', 'Owner', 'Moderators', 'Competition on now'])
    expect(f[2].value).toBe('12 of 40')
  })
  it('shows standings while running, results when over, and a start time when scheduled', () => {
    const table = [{ rank: 1, displayName: 'A', gain: 5_000 }, { rank: 2, displayName: 'B', gain: 0, pending: true }]
    const c = { id: 9, title: 'T', metric: 'overall_xp', status: 'running', startsAt: '2026-12-01T00:00:00Z', endsAt: '2026-12-30T00:00:00Z' }
    expect(clanCompetitionReply(clan, c, table).embeds[0].title).toBe('T: standings')
    expect(clanCompetitionReply(clan, { ...c, status: 'finished' }, table).embeds[0].title).toBe('T: final results')
    expect(clanCompetitionReply(clan, { ...c, status: 'scheduled' }, null).embeds[0].title).toBe('T starts soon')
  })
})

// The service, with a fake database and a fake Discord.
vi.mock('../../server/src/db.js', () => ({ pool: { query: vi.fn() } }))
vi.mock('../../server/src/services/clans.service.js', () => ({ ClanError: class extends Error { constructor(m, status = 400) { super(m); this.status = status } }, loadMembers: vi.fn() }))

describe('connecting a webhook', () => {
  let svc
  let pool
  beforeEach(async () => {
    process.env.DISCORD_API_BASE = 'http://discord.test/api'
    ;({ pool } = await import('../../server/src/db.js'))
    pool.query.mockReset()
    pool.query.mockResolvedValue({ rows: [], rowCount: 0 })
    svc = await import('../../server/src/services/clanDiscord.service.js')
  })
  afterEach(() => {
    delete process.env.DISCORD_API_BASE
    vi.unstubAllGlobals()
  })
  const url = `https://discord.com/api/webhooks/123456789012345678/${TOKEN}`

  it('checks the webhook with Discord, keeps only id/token and the ids, then posts a test', async () => {
    const calls = []
    vi.stubGlobal('fetch', vi.fn(async (u, init) => {
      calls.push([u, init?.method || 'GET', init?.body])
      return init?.method === 'POST' ? { ok: true, status: 204 } : { ok: true, status: 200, json: async () => ({ guild_id: '987654321098765432', channel_id: '111111111111111111', name: 'Captain Hook' }) }
    }))
    const out = await svc.connectWebhook({ id: 7, slug: 'iron-clan', name: 'Iron Clan' }, url)
    expect(out).toEqual({ connected: true, webhookName: 'Captain Hook' })
    // Every request goes to the configured Discord address, built from the id and token.
    expect(calls[0][0]).toBe(`http://discord.test/api/webhooks/123456789012345678/${TOKEN}`)
    expect(calls[1][1]).toBe('POST')
    expect(JSON.parse(calls[1][2]).allowed_mentions).toEqual({ parse: [] })
    const [sql, params] = pool.query.mock.calls[0]
    expect(sql).toContain('UPDATE clans SET discord_webhook')
    expect(params).toEqual([7, `123456789012345678/${TOKEN}`, 'Captain Hook', '987654321098765432', '111111111111111111'])
  })
  it('refuses an address that is not a webhook before calling anyone', async () => {
    const f = vi.fn()
    vi.stubGlobal('fetch', f)
    await expect(svc.connectWebhook({ id: 7 }, 'http://169.254.169.254/latest')).rejects.toThrow(/not a Discord webhook/)
    expect(f).not.toHaveBeenCalled()
  })
  it('says so when Discord does not know the webhook, and saves nothing', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 404 })))
    await expect(svc.connectWebhook({ id: 7 }, url)).rejects.toThrow(/does not know that webhook/)
    expect(pool.query).not.toHaveBeenCalled()
  })
  it('does not leak the token in an error from Discord being unreachable', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error(`connect ECONNREFUSED ${TOKEN}`) }))
    await expect(svc.connectWebhook({ id: 7 }, url)).rejects.toThrow(/Could not reach Discord/)
    await expect(svc.connectWebhook({ id: 7 }, url)).rejects.not.toThrow(new RegExp(TOKEN))
  })
})

describe('bingo messages', () => {
  const b = { id: 9, title: 'Winter bingo', size: 5, mode: 'team', endsAt: '2026-12-31T00:00:00Z' }
  it('follow the competitions setting', () => {
    expect(settingOf('bingo_started')).toBe('competitions')
    expect(settingOf('bingo_tile')).toBe('competitions')
    expect(settingOf('bingo_finished')).toBe('competitions')
  })
  it('announce the start with the board size and a link to it', () => {
    const e = bingoStartedMessage(clan, b).embeds[0]
    expect(e.title).toBe('Winter bingo has started')
    expect(e.description).toContain('5×5')
    expect(e.url).toMatch(/\/clans\/.+\/bingo\/9$/)
  })
  it('group a bingo\'s tiles into one message and cannot be made to mention anyone', () => {
    const msgs = messagesFor(clan, [
      { id: 1, kind: 'bingo_tile', payload: { ...b, team: '@everyone', tile: '25 Zulrah kills' } },
      { id: 2, kind: 'bingo_tile', payload: { ...b, team: 'Blue', tile: 'Get a pet' } },
      { id: 3, kind: 'bingo_tile', payload: { ...b, id: 10, team: 'Red', tile: '500K Mining XP' } },
    ])
    expect(msgs.map((m) => m.ids)).toEqual([[1, 2], [3]])
    const text = msgs[0].body.embeds[0].description
    expect(text).toContain('**everyone** completed 25 Zulrah kills')
    expect(text).not.toContain('@')
    expect(text).toContain('**Blue** completed Get a pet')
  })
  it('announce who won, or that nobody did', () => {
    const won = bingoFinishedMessage(clan, { ...b, winner: { name: 'Red' }, results: [{ rank: 1, name: 'Red', tiles: 25, blackout: true }, { rank: 2, name: 'Blue', tiles: 9, blackout: false }] }).embeds[0]
    expect(won.title).toBe('Winter bingo is over')
    expect(won.description).toContain('🥇 **Red** filled the board')
    expect(won.description).toContain('🥈 **Blue** 9 tiles')
    expect(bingoFinishedMessage(clan, { ...b, winner: null, results: [] }).embeds[0].description).toContain('Nobody completed a tile')
  })
  it('are sent through messagesFor for a start and a finish', () => {
    const msgs = messagesFor(clan, [{ id: 1, kind: 'bingo_started', payload: b }, { id: 2, kind: 'bingo_finished', payload: { ...b, winner: null, results: [] } }])
    expect(msgs).toHaveLength(2)
    expect(msgs.every((m) => m.body)).toBe(true)
  })
})

describe('/clan bingo', () => {
  const clan = { slug: 'iron-clan', name: 'Iron Clan' }
  const b = {
    id: 7, title: 'Winter Bingo', status: 'running', size: 5, startsAt: '2026-12-21T00:00:00Z', endsAt: '2026-12-30T00:00:00Z',
    teams: [
      { name: 'Gold', rank: 1, tiles: 10, lines: 2, blackout: false, xp: 1_650_000, kills: 118 },
      { name: 'Blue', rank: 2, tiles: 8, lines: 1, blackout: false, xp: 0, kills: 20 },
      { name: 'Red', rank: 3, tiles: 0, lines: 0, blackout: false, xp: 0, kills: 0 },
    ],
  }
  it('lists each team with its tiles, lines, xp and kills, and links the board', () => {
    const e = clanBingoReply(clan, b).embeds[0]
    expect(e.title).toBe('Winter Bingo: standings')
    expect(e.url).toContain('/clans/iron-clan/bingo/7')
    expect(e.description).toContain('🥇 **Gold**')
    expect(e.description).toContain('10/25 tiles · 2 lines · 1.65M XP · 118 kills')
    expect(e.description).toContain('8/25 tiles · 1 line · 20 kills')
    expect(e.description).toContain('Ends <t:')
    // A team with nothing yet gets a plain number, not a medal.
    expect(e.description).toContain('**3.** **Red**')
  })
  it('shows final results when over, and a start time when scheduled', () => {
    expect(clanBingoReply(clan, { ...b, status: 'finished' }).embeds[0].title).toBe('Winter Bingo: final results')
    expect(clanBingoReply(clan, { ...b, status: 'finished' }).embeds[0].description).toContain('Ended <t:')
    const soon = clanBingoReply(clan, { ...b, status: 'scheduled' }).embeds[0]
    expect(soon.title).toBe('Winter Bingo starts soon')
    expect(soon.description).toContain('5×5')
  })
  it('marks a full board, keeps team names free of formatting, and caps a long list', () => {
    const many = Array.from({ length: 14 }, (_, i) => ({ name: `T${i}`, rank: i + 1, tiles: 1, lines: 0, blackout: false, xp: 0, kills: 0 }))
    const e = clanBingoReply(clan, { ...b, teams: [{ name: '*Bold* @everyone', rank: 1, tiles: 25, lines: 12, blackout: true, xp: 0, kills: 0 }, ...many] }).embeds[0]
    expect(e.description).toContain('(full board)')
    expect(e.description).not.toContain('@')
    expect(e.description).toContain('and 5 more')
  })
})
