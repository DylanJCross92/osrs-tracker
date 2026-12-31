// @vitest-environment node
import crypto from 'node:crypto'
import { createRequire } from 'node:module'
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import {
  COMMANDS, SKILLS, inviteReply, cleanPlayerName, compact, compareReply, escapeMd, findItem, findQuest, gainsReply, levelGrid, matchItems, matchQuests, percent, planReply, plus, priceReply, questReply, readInteraction, resolutionsReply, resolutionsYear, statsReply, verifyDiscordRequest, wrappedReply, xpReply,
} from '../../server/src/utils/discordBot.js'

// Express lives with the server's own packages.
const express = createRequire(new URL('../../server/package.json', import.meta.url))('express')

vi.mock('../../server/src/services/discordBot.service.js', () => ({
  privateCommands: new Set(['me']),
  runAutocomplete: vi.fn(async () => [{ name: 'Dragon bones', value: 'Dragon bones' }]),
  runCommand: vi.fn(async () => ({ embeds: [{ description: 'hello' }] })),
}))
const service = await import('../../server/src/services/discordBot.service.js')
const { discordRouter } = await import('../../server/src/routes/discord.routes.js')

const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519')
const PUBLIC_HEX = publicKey.export({ format: 'der', type: 'spki' }).subarray(-32).toString('hex')
const sign = (timestamp, body) => crypto.sign(null, Buffer.from(String(timestamp) + body), privateKey).toString('hex')
const nowSec = () => Math.floor(Date.now() / 1000)

describe('checking that a request came from Discord', () => {
  const body = '{"type":1}'
  it('accepts a correct signature', () => {
    const ts = nowSec()
    expect(verifyDiscordRequest({ publicKey: PUBLIC_HEX, signature: sign(ts, body), timestamp: String(ts), rawBody: Buffer.from(body) })).toBe(true)
  })
  it('refuses a changed body, another key, a bad signature and a stale or missing timestamp', () => {
    const ts = nowSec()
    const signature = sign(ts, body)
    const ok = { publicKey: PUBLIC_HEX, signature, timestamp: String(ts), rawBody: Buffer.from(body) }
    expect(verifyDiscordRequest({ ...ok, rawBody: Buffer.from('{"type":2}') })).toBe(false)
    const other = crypto.generateKeyPairSync('ed25519').publicKey.export({ format: 'der', type: 'spki' }).subarray(-32).toString('hex')
    expect(verifyDiscordRequest({ ...ok, publicKey: other })).toBe(false)
    expect(verifyDiscordRequest({ ...ok, signature: 'zz' })).toBe(false)
    expect(verifyDiscordRequest({ ...ok, signature: undefined })).toBe(false)
    expect(verifyDiscordRequest({ ...ok, publicKey: undefined })).toBe(false)
    const old = nowSec() - 3600
    expect(verifyDiscordRequest({ ...ok, timestamp: String(old), signature: sign(old, body) })).toBe(false)
    expect(verifyDiscordRequest({ ...ok, timestamp: undefined })).toBe(false)
  })
})

describe('the command list follows Discord rules', () => {
  const every = (cmds) => cmds.flatMap((c) => [c, ...(c.options || []).flatMap((o) => [o, ...(o.options || [])])])
  it('has valid names and descriptions', () => {
    for (const c of every(COMMANDS)) {
      expect(c.name).toMatch(/^[a-z0-9_-]{1,32}$/)
      expect(c.description.length).toBeGreaterThan(0)
      expect(c.description.length).toBeLessThanOrEqual(100)
    }
  })
  it('puts required options first, with at most 25 choices each', () => {
    for (const c of COMMANDS) {
      const lists = [c.options || [], ...(c.options || []).map((o) => o.options || [])]
      for (const list of lists) {
        const flags = list.filter((o) => o.type !== 1).map((o) => !!o.required)
        expect(flags).toEqual([...flags].sort((a, b) => Number(b) - Number(a)))
        for (const o of list) expect((o.choices || []).length).toBeLessThanOrEqual(25)
      }
    }
  })
  it('can be used in servers and in DMs, installed to a server or to a person', () => {
    for (const c of COMMANDS) {
      expect(c.integration_types).toEqual([0, 1])
      expect(c.contexts).toEqual([0, 1, 2])
    }
  })
  it('offers every skill plus Overall for gains, and a player box with the game limit', () => {
    const gains = COMMANDS.find((c) => c.name === 'gains')
    expect(gains.options.find((o) => o.name === 'skill').choices.map((c) => c.value)).toEqual(['Overall', ...SKILLS])
    expect(gains.options.find((o) => o.name === 'player').max_length).toBe(12)
    expect(COMMANDS.find((c) => c.name === 'clan').options.map((o) => o.name)).toEqual(['top', 'competition', 'bingo', 'info'])
    expect(COMMANDS.map((c) => c.name).sort()).toEqual(['clan', 'compare', 'gains', 'invite', 'me', 'plan', 'price', 'quest', 'resolutions', 'stats', 'wrapped', 'xp'])
  })
})

describe('reading what was typed', () => {
  it('flattens options and subcommands, and notes the box being typed in', () => {
    expect(readInteraction({ name: 'gains', options: [{ name: 'player', type: 3, value: 'Zezima' }, { name: 'period', type: 3, value: 'day' }] })).toMatchObject({ command: 'gains', sub: null, options: { player: 'Zezima', period: 'day' } })
    expect(readInteraction({ name: 'me', options: [{ name: 'set', type: 1, options: [{ name: 'player', type: 3, value: 'Zezima' }] }] })).toMatchObject({ sub: 'set', options: { player: 'Zezima' } })
    expect(readInteraction({ name: 'price', options: [{ name: 'item', type: 3, value: 'drag', focused: true }] }).focused).toEqual({ name: 'item', value: 'drag' })
    expect(readInteraction(undefined).command).toBe('')
  })
  it('accepts game names only', () => {
    expect(cleanPlayerName('  Dylanz297 ')).toBe('Dylanz297')
    expect(cleanPlayerName('Mr  Bob_1-2')).toBe('Mr Bob_1-2')
    expect(cleanPlayerName('two\nlines')).toBe('two lines')
    for (const bad of ['', '   ', 'thirteen chars', '<@123>', 'a/b', 'a\u0000b', null, undefined]) expect(cleanPlayerName(bad)).toBe(null)
  })
})

describe('numbers and words', () => {
  it('shortens XP the way the site does', () => {
    expect([2234905, 893300, 1900, 42, 0, 13034431, 200000000, -446800].map(compact)).toEqual(['2.23M', '893K', '1.9K', '42', '0', '13.03M', '200M', '-447K'])
    expect(plus(5)).toBe('+5')
    expect(plus(0)).toBe('0')
    expect(compact(NaN)).toBe('-')
  })
  it('writes a price change with an arrow', () => {
    expect([percent(2.14), percent(-12.4), percent(0), percent(null)]).toEqual(['▲ 2.1%', '▼ 12%', '0%', 'no change data'])
  })
  it('escapes formatting so a name cannot change a message', () => {
    expect(escapeMd('a_b*c~d`e|f>g\\h')).toBe('a\\_b\\*c\\~d\\`e\\|f\\>g\\\\h')
  })
})

describe('the replies', () => {
  const overall = { username: 'dylanz297', displayName: 'Dylanz297', skill: 'Overall', period: 'week', xpGained: 2234905, overallXp: 21300000, overallLevel: 1900, topSkills: [{ skill: 'Mining', xp: 2234905, levelStart: 92, levelEnd: 93 }] }

  it('/gains: the headline, the top skill with its level change, and the card picture', () => {
    const e = gainsReply(overall, { cacheBust: 7 }).embeds[0]
    expect(e.title).toBe('Dylanz297: +2.23M XP this week')
    expect(e.description).toBe('**Mining** +2.23M XP (level 92 → 93)')
    expect(e.image.url).toContain('/api/players/dylanz297/card/weekly/image.png?skill=Overall&period=week&v=7')
    expect(e.url).toContain('/player/dylanz297')
  })
  it('/gains: a quiet period and one skill', () => {
    expect(gainsReply({ ...overall, xpGained: 0, topSkills: [] }).embeds[0].description).toContain('No XP gained this week')
    const one = gainsReply({ username: 'x', displayName: 'X', skill: 'Mining', period: 'month', xpGained: 100000, level: 93, levelStart: 92, levelGained: 1, rankGained: 120, totalXp: 7944614 }).embeds[0]
    expect(one.title).toBe('X: +100K Mining XP in the last 30 days')
    expect(one.description).toContain('Level 93 (up 1 from 92)')
    expect(one.description).toContain('Rank up 120 places')
    expect(one.description).toContain('to level 94')
  })
  it('/stats: a grid of 24 skills, four to a row', () => {
    const skills = Object.fromEntries(SKILLS.map((s, i) => [s, { level: 50 + i, xp: 1 }]))
    const grid = levelGrid(skills)
    expect(grid.split('\n').filter((l) => /\d/.test(l))).toHaveLength(6)
    const e = statsReply({ username: 'a', displayName: 'A' }, { overallLevel: 1900, overallXp: 21300000, overallRank: 440, skills, capturedAt: '2026-12-22T10:00:00Z' }).embeds[0]
    expect(e.description).toContain('**Overall 1900** · 21,300,000 XP · rank 440')
    expect(e.fields[0].value).toMatch(/^<t:\d+:R>$/)
  })
  it('/price: buy, sell, the moves and the item page', () => {
    const e = priceReply({ name: 'Dragon bones', slug: 'dragon-bones', members: 1, high: 2400, low: 2380, margin: 5, change1: 1.2, change7: -3, change30: null, volume: 120000, limit: 7500 }, '2026-12-22T10:00:00Z').embeds[0]
    expect(e.url).toMatch(/\/items\/dragon-bones$/)
    expect(e.fields.find((f) => f.name === 'Buy').value).toBe('2,400 gp')
    expect(e.fields.find((f) => f.name === 'Moved').value).toBe('1 day ▲ 1.2%\n7 days ▼ 3.0%\n30 days no change data')
    expect(e.description).toContain('Members item')
  })
  it('/xp: the level alone, the time at a pace, nothing to do, and no pace', () => {
    expect(xpReply({ skill: 'Mining', level: 99 }).embeds[0].description).toContain('13,034,431 XP')
    const now = Date.UTC(2026, 11, 22)
    const p = { displayName: 'A' }
    const pace = xpReply({ skill: 'Mining', level: 99, player: p, totalXp: 13034431 - 1000000, pace: { perDay: 300000, offset: 17, dateKey: '2027-01-09', days: 16.6 }, now }).embeds[0].description
    expect(pace).toContain('1,000,000 XP** to go')
    expect(pace).toContain('about 300K XP a day this week')
    expect(pace).toContain('**Sat, Jan 9, 2027**, in 17 days')
    const soon = (offset) => xpReply({ skill: 'Mining', level: 99, player: p, totalXp: 100, pace: { perDay: 1000, offset, dateKey: '2026-12-23', days: 1 } }).embeds[0].description
    expect(soon(0)).toContain(', today.')
    expect(soon(1)).toContain(', tomorrow.')
    expect(xpReply({ skill: 'Mining', level: 99, player: p, totalXp: 14000000, pace: { perDay: 1 } }).embeds[0].description).toContain('Already there')
    expect(xpReply({ skill: 'Mining', level: 99, player: p, totalXp: 100, pace: { perDay: 0 } }).embeds[0].description).toContain('no pace')
    expect(xpReply({ skill: 'Mining', level: 99, player: p, totalXp: 100, pace: { notTrained: true } }).embeds[0].description).toContain('not trained Mining in the last few days')
    expect(xpReply({ skill: 'Mining', level: 99, player: p, totalXp: 100, pace: null }).embeds[0].description).toContain('not tracked them for long enough')
  })
  it('/plan: the featured plan, the goals still to do first, what is reached, and every shown plan', () => {
    const p = { username: 'dylanz297', displayName: 'Dylanz297' }
    const g = (skill, title, percent, extra = {}) => ({ skill, title, percent, remainingXp: 239200, reached: percent === 100, pinned: false, ...extra })
    const data = {
      goals: [g('Mining', '94 Mining', 97), g('Smithing', '35 Smithing', 40, { pinned: true, remainingXp: 1900 }), g('Agility', '99 Agility', 100, { reachedAt: '2026-12-01' })],
      plan: null,
      plans: [
        { planId: 'a', name: 'Mining plan', inHeader: true, isGoal: false, count: 1, percent: 60, reached: 0 },
        { planId: 'b', name: 'Max cape', inHeader: false, isGoal: true, count: 3, percent: 62, reached: 1 },
        { planId: 'c', name: 'Quest cape', inHeader: false, isGoal: false, count: 0, percent: 0, reached: 0 },
      ],
    }
    const e = planReply(p, data).embeds[0]
    expect(e.title).toBe('Dylanz297: Mining plan')
    expect(e.description).toBe('**60%** done · 0 of 1 goals reached')
    const next = e.fields.find((f) => f.name.startsWith('Next up'))
    expect(next.name).toBe('Next up in Max cape')
    const lines = next.value.split('\n')
    expect(lines[0]).toBe('**35 Smithing** ▰▰▰▰▱▱▱▱▱▱ 40%')
    expect(lines[1]).toBe('1.9K XP to go · pinned')
    expect(lines[2]).toContain('**94 Mining** ▰▰▰▰▰▰▰▰▰▰ 97%')
    expect(e.fields.find((f) => f.name === 'Reached (1)').value).toBe('✓ 99 Agility')
    expect(e.fields.find((f) => f.name === 'Plans shown').value.split('\n')).toEqual(['**Mining plan** · 60% · 0 of 1 goals', '**Max cape** · 62% · 1 of 3 goals', '**Quest cape**'])
    expect(e.url).toMatch(/\/player\/dylanz297\?tab=goals$/)
  })
  it('/plan: nothing shown, only reached goals, and one plan whose goals are not public', () => {
    const p = { username: 'a', displayName: 'A_b' }
    expect(planReply(p, { goals: [], plan: null, plans: [] }).embeds[0].description).toContain('A\\_b has no plan or goals shown')
    const done = planReply(p, { goals: [{ skill: 'Mining', title: '99 Mining', percent: 100, reached: true }], plan: null, plans: [] }).embeds[0]
    expect(done.title).toBe('A_b: Goals')
    expect(done.description).toBe('1 of 1 goals reached')
    expect(done.fields[0].name).toBe('Reached (1)')
    const only = planReply(p, { goals: [], plan: null, plans: [{ planId: 'x', name: 'Max', inHeader: true, isGoal: false, count: 24, percent: 5, reached: 1 }] }).embeds[0]
    expect(only.title).toBe('A_b: Max')
    expect(only.fields).toEqual([])
  })
  it('/wrapped: the playstyle, the headline numbers, the top skills, the 99s and the picture', () => {
    const data = {
      year: 2026, username: 'dylanz297', displayName: 'Dylanz297', complete: false, trackedDays: 64, activeDays: 48, totalXp: 19908714, levelsGained: 258,
      totalLevel: { start: 182, end: 440 }, persona: { title: 'The Marathoner', line: '44 days in a row, without a break.' },
      bestDay: { day: '2026-12-16', xp: 893303, skill: 'Mining' }, streak: { days: 44 }, busiestMonth: { label: 'Nov', xp: 9411575 },
      skills: [{ skill: 'Agility', xp: 11582516, share: 0.58, levelStart: 77, levelEnd: 99 }, { skill: 'Mining', xp: 8000000, share: 0.4, levelStart: 90, levelEnd: 90 }],
      ninetyNines: [{ skill: 'Agility', day: '2026-11-28' }], maxed: false,
    }
    const e = wrappedReply(data, { cacheBust: 3 }).embeds[0]
    expect(e.title).toBe('Dylanz297: 2026 Wrapped so far')
    expect(e.description).toBe('**The Marathoner**\n44 days in a row, without a break.')
    const f = (name) => e.fields.find((x) => x.name === name)?.value
    expect(f('XP gained')).toBe('19.91M XP')
    expect(f('Levels gained')).toBe('258 (total 182 → 440)')
    expect(f('Active days')).toBe('48 of 64 tracked')
    expect(f('Best day')).toMatch(/^893K XP in Mining\n<t:\d+:D>$/)
    expect(f('Longest streak')).toBe('44 days')
    expect(f('Busiest month')).toBe('Nov · 9.41M XP')
    expect(f('Top skills').split('\n')).toEqual(['**Agility** 11.58M XP (58%) · 77 → 99', '**Mining** 8M XP (40%)'])
    expect(f('99s this year (1)')).toMatch(/^Agility <t:\d+:D>$/)
    expect(e.image.url).toContain('/api/players/dylanz297/wrapped/image.png?shape=wide&year=2026&v=3')
    expect(e.url).toMatch(/\/player\/dylanz297\/wrapped\?year=2026$/)
    expect(wrappedReply({ ...data, complete: true, maxed: true, streak: { days: 1 }, busiestMonth: null, bestDay: null, persona: null }).embeds[0].title).toBe('Dylanz297: 2026 Wrapped')
  })
  it('/compare: who leads in how many skills', () => {
    const mk = (name, xp, week) => ({ player: { username: name.toLowerCase(), displayName: name }, snap: { overallLevel: 1800, overallXp: 1e7, overallRank: 10, skills: Object.fromEntries(SKILLS.map((s) => [s, { xp }])) }, week })
    const e = compareReply(mk('Alice', 200, 50000), mk('Bob', 100, null)).embeds[0]
    expect(e.title).toBe('Alice vs Bob')
    expect(e.description).toBe('Alice leads in 24 of 24 skills (24 to 0).')
    expect(e.url).toMatch(/\/compare\/alice\/bob$/)
    expect(e.fields[1].value).not.toContain('this week')
    expect(compareReply(mk('A', 5, 0), mk('B', 5, 0)).embeds[0].description).toBe('Level on skills: 0 each.')
  })
})

describe('finding an item', () => {
  const items = [
    { name: 'Dragon bones', slug: 'dragon-bones', price: 1 },
    { name: 'Superior dragon bones', slug: 'superior-dragon-bones', price: 1 },
    { name: 'Dragon bolts', slug: 'dragon-bolts', price: 1 },
    { name: 'Dragon unpriced', slug: 'dragon-unpriced', price: null },
  ]
  it('puts the exact name first, then names that start with it, then names that contain it', () => {
    expect(matchItems(items, 'dragon bones').map((i) => i.name)).toEqual(['Dragon bones', 'Superior dragon bones'])
    expect(matchItems(items, 'dragon').map((i) => i.name)).toEqual(['Dragon bones', 'Dragon bolts', 'Superior dragon bones'])
    expect(matchItems(items, '')).toEqual([])
  })
  it('finds what was meant, skips unpriced items, and gives up cleanly', () => {
    expect(findItem(items, 'DRAGON BONES').slug).toBe('dragon-bones')
    expect(findItem(items, 'dragon-bolts').name).toBe('Dragon bolts')
    expect(findItem(items, 'unpriced')).toBe(null)
    expect(findItem(items, 'zzz')).toBe(null)
  })
})

describe('/quest', () => {
  const pages = [
    { name: 'Dragon Slayer I', slug: 'dragon-slayer-i', path: '/quests/dragon-slayer-i' },
    { name: 'Dragon Slayer II', slug: 'dragon-slayer-ii', path: '/quests/dragon-slayer-ii', kind: 'quest', members: true, difficulty: 'Grandmaster', length: 'Very Long', timeText: '5 h', qp: 5, qpReq: 200, combat: 100, start: 'Talk to Alec Kincade outside the Myths\' Guild.',
      own: [{ skill: 'Magic', level: 75 }, { skill: 'Smithing', level: 70 }],
      before: [{ name: 'Family Crest' }, { name: 'Lost City' }],
      chain: { levels: [{ skill: 'Magic', level: 75 }, { skill: 'Smithing', level: 70 }, { skill: 'Slayer', level: 18 }] },
      other: ['Started the pyre ship portion of the Barbarian Training miniquest'],
      rewards: [{ skill: 'Smithing', xp: 80000, text: '80,000 Smithing XP' }], lamps: [{ text: '25,000 XP four times', skills: '' }] },
    { name: 'The Restless Ghost', slug: 'the-restless-ghost', path: '/quests/the-restless-ghost' },
    { name: 'Cook\'s Assistant', slug: 'cooks-assistant', path: '/quests/cooks-assistant', kind: 'quest', members: false, difficulty: 'Novice', length: 'Short', timeText: '15 min', qp: 1, own: [], before: [], chain: { levels: [] }, other: [], rewards: [{ skill: 'Cooking', xp: 300, text: '300 Cooking XP' }], lamps: [] },
  ]
  it('puts the exact name first, then names that start with it, then names that contain it', () => {
    expect(matchQuests(pages, 'dragon slayer ii').map((p) => p.name)).toEqual(['Dragon Slayer II'])
    expect(matchQuests(pages, 'dragon slayer').map((p) => p.name)).toEqual(['Dragon Slayer I', 'Dragon Slayer II'])
    expect(matchQuests(pages, 'ghost').map((p) => p.name)).toEqual(['The Restless Ghost'])
    expect(matchQuests(pages, 'restless').map((p) => p.name)).toEqual(['The Restless Ghost'])
    expect(matchQuests(pages, '')).toEqual([])
    expect(findQuest(pages, 'DRAGON-SLAYER-II').name).toBe('Dragon Slayer II')
    expect(findQuest(pages, 'zzz')).toBe(null)
  })
  it('lists what the quest needs, with a link to its page', () => {
    const e = questReply(pages[1]).embeds[0]
    expect(e.title).toBe('Dragon Slayer II')
    expect(e.url).toBe('https://tickgains.com/quests/dragon-slayer-ii')
    expect(e.description).toContain('Grandmaster · Members · Very Long · about 5 h')
    expect(e.description).toContain('Talk to Alec Kincade')
    const field = (n) => e.fields.find((f) => f.name.startsWith(n))?.value
    expect(field('Skill levels')).toBe('**75** Magic\n**70** Smithing')
    expect(field('Quests to finish first (2)')).toBe('Family Crest, Lost City')
    expect(field('Skill levels for the whole chain')).toBe('**18** Slayer')
    expect(field('Also needed')).toContain('200 quest points')
    expect(field('Also needed')).toContain('pyre ship')
    expect(field('Recommended combat')).toBe('100')
    expect(field('Rewards')).toContain('80,000 Smithing XP')
    expect(field('Rewards')).toContain('25,000 XP four times lamp')
    expect(field('Rewards')).toContain('5 quest points')
  })
  it('marks each skill level as met or short when it knows a player\'s levels', () => {
    const e = questReply(pages[1], { player: { displayName: 'Zezima' }, levels: { Magic: 80, Smithing: 60 } }).embeds[0]
    expect(e.fields[0].value).toBe('✅ **75** Magic\n❌ **70** Smithing (you: 60)')
    expect(e.fields.find((f) => f.name.startsWith('Skill levels for')).value).toBe('❌ **18** Slayer (you: -)')
    expect(e.footer.text).toContain('Zezima')
    expect(e.footer.text).toContain('Quest progress is not tracked')
  })
  it('says so when a quest asks for nothing', () => {
    const e = questReply(pages[3]).embeds[0]
    expect(e.fields[0].value).toBe('None')
    expect(e.fields.some((f) => f.name.startsWith('Quests to finish first'))).toBe(false)
    expect(e.description).toContain('Free to play')
  })
  it('never goes past Discord\'s size limits', () => {
    const big = { ...pages[1], own: Array.from({ length: 60 }, (_, i) => ({ skill: `Skill number ${i}`, level: 50 })), before: Array.from({ length: 80 }, (_, i) => ({ name: `Quest with a long name ${i}` })) }
    const e = questReply(big).embeds[0]
    for (const f of e.fields) expect(f.value.length).toBeLessThanOrEqual(1024)
  })
})

describe('the address Discord calls', () => {
  let server
  let base
  beforeAll(async () => {
    process.env.DISCORD_APP_PUBLIC_KEY = PUBLIC_HEX
    const app = express()
    app.use('/api/discord', discordRouter)
    await new Promise((r) => (server = app.listen(0, r)))
    base = `http://127.0.0.1:${server.address().port}/api/discord/interactions`
  })
  afterAll(() => {
    delete process.env.DISCORD_APP_PUBLIC_KEY
    server.close()
  })

  const post = (payload, { sig = true, ts = nowSec() } = {}) => {
    const body = JSON.stringify(payload)
    return fetch(base, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(sig ? { 'X-Signature-Ed25519': sign(ts, body), 'X-Signature-Timestamp': String(ts) } : {}) }, body })
  }

  it('answers Discord is-it-there checks, and refuses anything unsigned or forged', async () => {
    expect(await (await post({ type: 1 })).json()).toEqual({ type: 1 })
    expect((await post({ type: 1 }, { sig: false })).status).toBe(401)
    const forged = await fetch(base, { method: 'POST', headers: { 'X-Signature-Ed25519': 'ab'.repeat(64), 'X-Signature-Timestamp': String(nowSec()) }, body: '{"type":1}' })
    expect(forged.status).toBe(401)
  })

  it('is switched off until the key is set', async () => {
    const key = process.env.DISCORD_APP_PUBLIC_KEY
    delete process.env.DISCORD_APP_PUBLIC_KEY
    expect((await post({ type: 1 })).status).toBe(503)
    process.env.DISCORD_APP_PUBLIC_KEY = key
  })

  it('answers a command at once with "thinking", private for /me, and runs it', async () => {
    const cmd = (name, id) => ({ type: 2, application_id: '123456789012345678', token: 'x'.repeat(40), member: { user: { id } }, data: { name } })
    const fetchSpy = vi.spyOn(globalThis, 'fetch')
    const gains = await (await post(cmd('gains', '111111111111111111'))).json()
    expect(gains).toEqual({ type: 5, data: {} })
    const me = await (await post(cmd('me', '222222222222222222'))).json()
    expect(me).toEqual({ type: 5, data: { flags: 64 } })
    await vi.waitFor(() => expect(service.runCommand).toHaveBeenCalledTimes(2))
    expect(service.runCommand.mock.calls[0][1]).toBe('111111111111111111')
    // The reply goes to the interaction's own address, and can mention nobody.
    await vi.waitFor(() => expect(fetchSpy.mock.calls.some(([u, o]) => String(u).startsWith('https://discord.com/api/v10/webhooks/123456789012345678/') && o?.method === 'PATCH' && JSON.parse(o.body).allowed_mentions.parse.length === 0)).toBe(true))
    fetchSpy.mockRestore()
  })

  it('suggests items while someone types, and slows one person who sends too many', async () => {
    const ac = await (await post({ type: 4, data: { name: 'price', options: [{ name: 'item', type: 3, value: 'drag', focused: true }] } })).json()
    expect(ac).toEqual({ type: 8, data: { choices: [{ name: 'Dragon bones', value: 'Dragon bones' }] } })
    const spam = { type: 2, application_id: '123456789012345678', token: 'y'.repeat(40), member: { user: { id: '333333333333333333' } }, data: { name: 'stats' } }
    const results = []
    for (let i = 0; i < 10; i++) results.push((await (await post(spam)).json()).type)
    expect(results.filter((t) => t === 5)).toHaveLength(8)
    expect(results.filter((t) => t === 4)).toHaveLength(2)
  })
})

describe('/resolutions', () => {
  const dec = new Date(2026, 11, 26)
  it('is for next year from November on, this year before that', () => {
    expect(resolutionsYear(new Date(2026, 10, 1))).toBe(2027)
    expect(resolutionsYear(dec)).toBe(2027)
    expect(resolutionsYear(new Date(2027, 2, 1))).toBe(2027)
    expect(resolutionsYear(new Date(2026, 9, 31))).toBe(2026)
  })
  it('links the page, opened on the player when there is one', () => {
    const e = resolutionsReply({ displayName: 'Zezima' }, { now: dec }).embeds[0]
    expect(e.title).toBe("Zezima's 2027 OSRS resolutions")
    expect(e.url).toBe('https://tickgains.com/resolutions?u=Zezima')
    expect(e.description).toContain('https://tickgains.com/resolutions?u=Zezima')
  })
  it('shows the page\'s own preview picture under the plain link', () => {
    expect(resolutionsReply({ displayName: 'Zezima' }, { now: dec }).embeds[0].image.url).toBe('https://tickgains.com/api/og/resolutions.png?v=2027')
  })
  it('still answers with no player', () => {
    const e = resolutionsReply(null, { now: dec }).embeds[0]
    expect(e.title).toBe('Your 2027 OSRS resolutions')
    expect(e.url).toBe('https://tickgains.com/resolutions')
  })
  it('never puts an odd name in the link', () => {
    expect(resolutionsReply({ displayName: 'a&b=c#' }, { now: dec }).embeds[0].url).toBe('https://tickgains.com/resolutions')
  })
  it('brings in the goals saved on the site as a plain overview: no months, no ticks, with the link that reopens them', () => {
    const saved = { ids: ['max-cape'], hoursPerWeek: 15, year: 2027, query: 'u=Zezima&r=max-cape&h=15', summary: { headline: 'All of it fits in 2027.', pace: '15 h a week', rows: [{ title: 'Max cape', when: 'By Mar 2027', tone: 'fits' }, { title: '99 Mining', when: 'Already done', tone: 'done' }, { title: 'Twisted bow', when: 'About 3 in 10 in 2027', tone: 'short' }] } }
    const e = resolutionsReply({ displayName: 'Zezima' }, { now: dec, saved }).embeds[0]
    expect(e.title).toBe("Zezima's 2027 OSRS resolutions")
    expect(e.url).toBe('https://tickgains.com/resolutions?u=Zezima&r=max-cape&h=15')
    expect(e.description).toBe('3 resolutions for 2027\n\n• **Max cape**\n• **99 Mining**\n• **Twisted bow**\n\n[See the hours and dates on TickGains](https://tickgains.com/resolutions?u=Zezima&r=max-cape&h=15)')
    expect(e.description).not.toMatch(/✅|⚠️|Mar|fits/)
    expect(e.fields).toBeUndefined()
    expect(e.image.url).toBe('https://tickgains.com/api/og/resolutions-me.png?u=Zezima&r=max-cape')
  })
  it('falls back to the plain link when what was saved has no summary yet, or there is no player', () => {
    const saved = { ids: ['max-cape'], hoursPerWeek: 10, discord: true }
    expect(resolutionsReply({ displayName: 'Zezima' }, { now: dec, saved }).embeds[0].url).toBe('https://tickgains.com/resolutions?u=Zezima')
    const withSummary = { ...saved, summary: { headline: '', pace: '', rows: [{ title: 'Max cape', when: '', tone: 'fits' }] } }
    expect(resolutionsReply(null, { now: dec, saved: withSummary }).embeds[0].title).toBe('Your 2027 OSRS resolutions')
  })
})

describe('/invite', () => {
  it('is a message to post, with the link that opens the head-to-head and connects the two once a friend joins', () => {
    const e = inviteReply({ username: 'Zezima', displayName: 'Zezima', mode: 'main' }, { weekXp: 1_500_000 }).embeds[0]
    expect(e.title).toBe('Zezima invited you to TickGains')
    expect(e.url).toBe('https://tickgains.com/invite/Zezima')
    expect(e.description).toContain('[Join Zezima on TickGains](https://tickgains.com/invite/Zezima)')
    expect(e.description).toContain('1.5M XP')
    expect(e.description).toContain('claim your profile and you follow each other')
    expect(e.image.url).toBe('https://tickgains.com/api/players/Zezima/challenge/image.png')
  })
  it('leaves out the week and the picture when there is nothing gained, and points a Hardcore Worlds character at its world', () => {
    const e = inviteReply({ username: 'a b', displayName: 'a b', mode: 'hardcore' }).embeds[0]
    expect(e.image).toBeUndefined()
    expect(e.description).not.toContain('gained')
    expect(e.url).toBe('https://tickgains.com/invite/a%20b?world=hardcore')
  })
})

