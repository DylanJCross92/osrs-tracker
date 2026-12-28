import { describe, expect, it } from 'vitest'
import { cleanDate, cleanGroup, importPermission, cleanLink, cleanLinks, mapRole, parseGroupRef, rankTitle } from '../../server/src/utils/womGroupImport.js'
import { WOM_LIMITS, createWomBudget } from '../../server/src/utils/womBudget.js'
import { MAX_MEMBERS } from '../../server/src/utils/clans.js'

const member = (name, role = 'member') => ({ role, player: { username: name.toLowerCase(), displayName: name } })

describe('reading a Wise Old Man group reference', () => {
  it('takes a number or a group link', () => {
    expect(parseGroupRef('1234')).toBe(1234)
    expect(parseGroupRef(' https://wiseoldman.net/groups/4321 ')).toBe(4321)
    expect(parseGroupRef('wiseoldman.net/groups/77/hiscores?metric=overall')).toBe(77)
    expect(parseGroupRef('https://www.wiseoldman.net/groups/9')).toBe(9)
  })
  it('refuses anything else, including other sites', () => {
    for (const bad of ['', 'abc', '12abc', 'https://evil.example/groups/12', 'https://wiseoldman.net.evil.com/groups/12', '-5', '1234567890']) expect(parseGroupRef(bad)).toBeNull()
  })
})

describe('roles', () => {
  it('turns leaders, administrators and moderators into moderators and the rest into members', () => {
    expect(['leader', 'administrator', 'moderator', 'Leader'].map(mapRole)).toEqual(['mod', 'mod', 'mod', 'mod'])
    expect(['member', 'artisan', 'zamorakian', '', undefined].map(mapRole)).toEqual(['member', 'member', 'member', 'member', 'member'])
  })
})

describe('cleaning a group', () => {
  it('keeps the name and description, and the members with their roles, moderators first', () => {
    const g = cleanGroup({ name: 'The Iron  Clan', description: 'Weekly races', memberships: [member('Zezima'), member('Woox', 'leader'), member('Lynx Titan', 'moderator')] })
    expect(g.name).toBe('The Iron Clan')
    expect(g.description).toBe('Weekly races')
    expect(g.members.map((m) => ({ rsn: m.rsn, role: m.role }))).toEqual([{ rsn: 'Woox', role: 'mod' }, { rsn: 'Lynx Titan', role: 'mod' }, { rsn: 'Zezima', role: 'member' }])
    expect(g.total).toBe(3)
  })
  it('prefers the display name and falls back to the username', () => {
    const g = cleanGroup({ name: 'Clan one', memberships: [{ role: 'member', player: { username: 'solo guy' } }, member('Proper Case')] })
    expect(g.members.map((m) => m.rsn)).toEqual(['solo guy', 'Proper Case'])
  })
  it('skips invalid and repeated names with a reason', () => {
    const g = cleanGroup({ name: 'Clan one', memberships: [member('Good One'), member('good one'), member('Way Too Long Name Here'), member('Bad<Name>'), { role: 'member', player: {} }] })
    expect(g.members).toHaveLength(1)
    expect(g.skipped.map((s) => s.reason)).toEqual(['Listed twice', 'Not a valid RuneScape name', 'Not a valid RuneScape name', 'Not a valid RuneScape name'])
  })
  it('falls back to a plain name, and drops a link from the description, rather than failing', () => {
    expect(cleanGroup({ name: 'ab', memberships: [member('A')] }).name).toBe('Imported clan')
    const g = cleanGroup({ name: 'Real Clan', description: 'Join us at discord.gg/abc or http://x.com', memberships: [member('A')] })
    expect(g.name).toBe('Real Clan')
    expect(g.description).toBe('')
    expect(cleanGroup({ name: 'https://evil.com', memberships: [] }).name).toBe('Imported clan')
  })
  it('keeps the moderators when the group is bigger than a clan may be', () => {
    const many = Array.from({ length: MAX_MEMBERS + 20 }, (_, i) => member(`P${i}`, i === MAX_MEMBERS + 10 ? 'leader' : 'member'))
    const g = cleanGroup({ name: 'Huge clan', memberships: many })
    expect(g.members).toHaveLength(MAX_MEMBERS)
    expect(g.members[0].rsn).toBe(`P${MAX_MEMBERS + 10}`)
    expect(g.skipped).toHaveLength(20)
    expect(g.skipped[0].reason).toContain(String(MAX_MEMBERS))
  })
  it('copes with a group that has no member list', () => {
    expect(cleanGroup({ name: 'Empty clan' })).toMatchObject({ members: [], skipped: [], total: 0 })
    expect(cleanGroup(null).name).toBe('Imported clan')
  })
})

describe('the Wise Old Man call budget', () => {
  const MIN = 60_000
  it('allows calls until the minute is used, then says how long to wait', () => {
    const b = createWomBudget({ perMinute: 3, perHour: 100, perDay: 1000 })
    const t = 1_000_000
    for (let i = 0; i < 3; i++) {
      expect(b.waitMs(t + i)).toBe(0)
      b.record(t + i)
    }
    expect(b.waitMs(t + 10)).toBe(MIN - 10)
    expect(b.waitMs(t + MIN)).toBe(0)
  })
  it('lets the hour and the day limits hold too', () => {
    const b = createWomBudget({ perMinute: 100, perHour: 4, perDay: 1000 })
    const t = 0
    for (let i = 0; i < 4; i++) b.record(t + i * 10_000)
    expect(b.waitMs(t + 50_000)).toBe(3_600_000 - 50_000)
  })
  it('lets a call someone waits for use the reserve, and ignores a missing hourly limit with a key', () => {
    const b = createWomBudget({ perMinute: 2, perHour: 100, perDay: 1000 })
    b.record(0)
    b.record(1)
    expect(b.waitMs(2)).toBeGreaterThan(0)
    expect(b.waitMs(2, { priority: true })).toBe(0)
    const keyed = createWomBudget(WOM_LIMITS.keyed)
    for (let i = 0; i < 80; i++) keyed.record(i)
    expect(keyed.waitMs(100)).toBe(0)
  })
  it('counts the calls made in the last minute, hour and day, and says the limits', () => {
    const b = createWomBudget({ perMinute: 18, perHour: 440, perDay: 2800 })
    b.record(0)
    b.record(30 * 60_000)
    b.record(30 * 60_000 + 50_000)
    expect(b.usage(30 * 60_000 + 55_000)).toEqual({ minute: 2, hour: 3, day: 3, limits: { minute: 18, hour: 440, day: 2800 } })
    expect(b.usage(2 * 3_600_000).hour).toBe(0)
    expect(createWomBudget(WOM_LIMITS.keyed).usage().limits.hour).toBeNull()
  })
  it('forgets calls older than a day', () => {
    const b = createWomBudget({ perMinute: 100, perHour: 100, perDay: 2 })
    b.record(0)
    b.record(10)
    expect(b.waitMs(20)).toBeGreaterThan(0)
    expect(b.waitMs(86_400_000 + 5)).toBe(0)
    expect(b.used).toBe(1)
  })
})

describe('clan chat and homeworld from Wise Old Man', () => {
  it('carries a valid clan chat and world over', () => {
    const g = cleanGroup({ name: 'The Iron Clan', clanChat: 'IronClan', homeworld: 508, memberships: [member('Zezima')] })
    expect(g).toMatchObject({ clanChat: 'IronClan', homeworld: 508 })
  })
  it('leaves out ones that do not fit instead of stopping', () => {
    const g = cleanGroup({ name: 'The Iron Clan', clanChat: 'much too long a name', homeworld: 12, memberships: [member('Zezima')] })
    expect(g).toMatchObject({ clanChat: '', homeworld: 0 })
  })
})

describe('the links, dates and member details that come with a group', () => {
  it('keeps a link only when it is https and on the right site', () => {
    expect(cleanLink('discord', 'https://discord.gg/abc123')).toBe('https://discord.gg/abc123')
    expect(cleanLink('discord', 'discord.gg/abc123')).toBe('https://discord.gg/abc123')
    expect(cleanLink('twitter', 'https://x.com/clan')).toBe('https://x.com/clan')
    expect(cleanLink('youtube', 'https://www.youtube.com/@clan')).toBe('https://www.youtube.com/@clan')
    expect(cleanLink('twitch', 'https://twitch.tv/clan')).toBe('https://twitch.tv/clan')
    expect(cleanLink('website', 'https://example.org/clan')).toBe('https://example.org/clan')
    // another site, a plain http link, a script, a sign-in part, an address of numbers and a port are all refused
    expect(cleanLink('discord', 'https://evil.example/discord.gg')).toBe('')
    expect(cleanLink('discord', 'https://notdiscord.gg/abc')).toBe('')
    expect(cleanLink('website', 'http://example.org')).toBe('')
    expect(cleanLink('website', 'javascript:alert(1)')).toBe('')
    expect(cleanLink('website', 'https://user:pass@example.org')).toBe('')
    expect(cleanLink('website', 'https://127.0.0.1/x')).toBe('')
    expect(cleanLink('website', 'https://example.org:8443/x')).toBe('')
    expect(cleanLink('website', 'https://example.org/a b')).toBe('')
    expect(cleanLink('website', `https://example.org/${'a'.repeat(300)}`)).toBe('')
    expect(cleanLink('website', null)).toBe('')
    expect(cleanLink('nope', 'https://example.org')).toBe('')
  })
  it('gives only the valid links of a group', () => {
    expect(cleanLinks({ website: null, discord: 'https://discord.gg/x', twitter: 'https://example.org', youtube: '', twitch: undefined })).toEqual({ discord: 'https://discord.gg/x' })
    expect(cleanLinks(null)).toEqual({})
  })
  it('accepts real dates and rejects the rest', () => {
    const now = Date.UTC(2026, 11, 27)
    expect(cleanDate('2021-06-30T22:11:59.862Z', now)).toBe('2021-06-30T22:11:59.862Z')
    expect(cleanDate('2030-01-01T00:00:00Z', now)).toBeNull()
    expect(cleanDate('1999-01-01T00:00:00Z', now)).toBeNull()
    expect(cleanDate('not a date', now)).toBeNull()
    expect(cleanDate(null, now)).toBeNull()
  })
  it('writes a rank as words, and leaves plain members without one', () => {
    expect(rankTitle('deputy_owner')).toBe('Deputy owner')
    expect(rankTitle('Captain')).toBe('Captain')
    expect(rankTitle('member')).toBe('')
    expect(rankTitle('')).toBe('')
    expect(rankTitle('<script>')).toBe('')
  })
  it("carries the links, the founded date and each member's details through", () => {
    const group = cleanGroup({
      name: 'Grass Punks',
      createdAt: '2021-06-30T22:11:59.862Z',
      socialLinks: { discord: 'https://discord.gg/abc', website: 'javascript:alert(1)' },
      memberships: [
        { role: 'leader', createdAt: '2021-06-30T22:12:00.112Z', player: { username: 'andoiii', displayName: 'Andoiii', type: 'ironman', build: 'f2p', ehp: 1195.81034, ehb: 397.66338 } },
        { role: 'captain', createdAt: 'nonsense', player: { username: 'zed', displayName: 'Zed', type: 'weird', build: 'weird', ehp: -5, ehb: 'lots' } },
        { role: 'member', player: { username: 'plain', displayName: 'Plain', type: 'regular', build: 'main', ehp: 0, ehb: 0 } },
      ],
    })
    expect(group.links).toEqual({ discord: 'https://discord.gg/abc' })
    expect(group.foundedAt).toBe('2021-06-30T22:11:59.862Z')
    const by = Object.fromEntries(group.members.map((m) => [m.rsn, m]))
    expect(by.Andoiii).toMatchObject({ role: 'mod', rankTitle: 'Leader', joinedAt: '2021-06-30T22:12:00.112Z', ehp: 1195.8, ehb: 397.7, accountType: 'ironman', build: 'f2p' })
    // a rank that is not a moderator still shows as its own name; bad values are left out
    expect(by.Zed).toMatchObject({ role: 'member', rankTitle: 'Captain', joinedAt: null, ehp: null, ehb: null, accountType: '', build: '' })
    expect(by.Plain).toMatchObject({ rankTitle: '', accountType: 'regular', build: 'main', ehp: 0 })
  })
  it('copes with a group that has none of it', () => {
    const group = cleanGroup({ name: 'Plain clan', memberships: [member('Someone')] })
    expect(group.links).toEqual({})
    expect(group.foundedAt).toBeNull()
    expect(group.members[0]).toMatchObject({ rankTitle: '', joinedAt: null, ehp: null, accountType: '' })
  })
})

describe('a group with no homeworld', () => {
  it('can still become a clan', async () => {
    const { cleanClanInput, cleanWorld } = await import('../../server/src/utils/clans.js')
    const g = cleanGroup({ name: 'No world clan', homeworld: null, memberships: [member('Someone')] })
    expect(g.homeworld).toBe(0)
    expect(cleanWorld(0)).toBe(0)
    expect(cleanClanInput({ name: g.name, description: '', clanChat: '', homeworld: g.homeworld }).ok).toBe(true)
  })
})

describe('who may import a group', () => {
  const group = cleanGroup({
    name: 'Test clan',
    memberships: [member('Boss Man', 'owner'), member('Deputy_Dee', 'deputy_owner'), member('Mod Max', 'moderator'), member('Captain Cat', 'captain'), member('Plain Pete', 'member')],
  })
  const claimed = (...names) => names.map((n) => ({ username: n.toLowerCase(), displayName: n }))

  it('lets a claimed owner, deputy owner, administrator or moderator in, whatever the spelling', () => {
    expect(importPermission(group, claimed('boss man'))).toMatchObject({ allowed: true, as: 'Boss Man' })
    expect(importPermission(group, claimed('deputy dee'))).toMatchObject({ allowed: true, as: 'Deputy_Dee' })
    expect(importPermission(group, claimed('Mod-Max'))).toMatchObject({ allowed: true, as: 'Mod Max' })
  })

  it('turns away someone with no claimed player, and says to claim one', () => {
    expect(importPermission(group, [])).toMatchObject({ allowed: false, reason: 'claim', leaders: ['Boss Man', 'Deputy_Dee', 'Mod Max'] })
  })

  it('turns away a claimed player that is only an ordinary or cosmetic rank, and names them', () => {
    expect(importPermission(group, claimed('Plain Pete'))).toMatchObject({ allowed: false, reason: 'role', memberOf: ['Plain Pete'] })
    expect(importPermission(group, claimed('Captain Cat'))).toMatchObject({ allowed: false, reason: 'role', memberOf: ['Captain Cat'] })
  })

  it('turns away someone whose claimed players are not in the group at all', () => {
    expect(importPermission(group, claimed('Somebody Else'))).toMatchObject({ allowed: false, reason: 'role', memberOf: [] })
  })
})
