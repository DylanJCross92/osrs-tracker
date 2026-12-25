import { describe, expect, it } from 'vitest'
import { cleanGroup, mapRole, parseGroupRef } from '../../server/src/utils/womGroupImport.js'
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
    expect(g.members).toEqual([{ rsn: 'Woox', role: 'mod' }, { rsn: 'Lynx Titan', role: 'mod' }, { rsn: 'Zezima', role: 'member' }])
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

