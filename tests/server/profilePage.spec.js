import { describe, it, expect } from 'vitest'
import { sanitizeProfilePage, sniffImageType, MAX_BIO } from '../../server/src/utils/profilePage.js'

describe('sanitizeProfilePage', () => {
  it('flattens the bio to one paragraph and enforces its limit', () => {
    const out = sanitizeProfilePage({ bio: `  Hello\n\nworld\t${'x'.repeat(400)} ` })
    expect(out.bio.startsWith('Hello world x')).toBe(true)
    expect(out.bio.length).toBe(MAX_BIO)
    expect(out.bio).not.toContain('\n')
  })
  it('takes no links: profiles do not carry any', () => {
    expect(sanitizeProfilePage({ links: [{ kind: 'discord', url: 'https://discord.gg/abc123' }] })).toEqual({})
  })
  it('leaves missing fields out so a partial save cannot wipe the rest', () => {
    expect(sanitizeProfilePage({ bio: 'Hi' })).toEqual({ bio: 'Hi' })
    expect(sanitizeProfilePage({ status: 'ignored now' })).toEqual({})
    for (const bad of [null, undefined, 5, 'x', []]) expect(sanitizeProfilePage(bad)).toEqual({})
  })
})

describe('sniffImageType', () => {
  const pad = (b) => Buffer.concat([Buffer.from(b), Buffer.alloc(20)])
  it('recognises real images by their first bytes', () => {
    expect(sniffImageType(pad([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg')
    expect(sniffImageType(pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe('image/png')
    expect(sniffImageType(Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP'), Buffer.alloc(8)]))).toBe('image/webp')
  })
  it('rejects everything else, whatever the filename or header said', () => {
    expect(sniffImageType(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'))).toBeNull()
    expect(sniffImageType(Buffer.from('GIF89a......'))).toBeNull()
    expect(sniffImageType(Buffer.from('short'))).toBeNull()
    expect(sniffImageType(null)).toBeNull()
  })
})

describe('pinned achievement', () => {
  it('keeps a well-formed achievement key and clears anything else', async () => {
    const { sanitizeProfilePage } = await import('../../server/src/utils/profilePage.js')
    expect(sanitizeProfilePage({ pinnedAchievement: 'skill_level:Mining:99' })).toEqual({ pinnedAchievement: 'skill_level:Mining:99' })
    expect(sanitizeProfilePage({ pinnedAchievement: 'total_level::2000' })).toEqual({ pinnedAchievement: 'total_level::2000' })
    expect(sanitizeProfilePage({ pinnedAchievement: 'skill_xp:Fishing:200000000' })).toEqual({ pinnedAchievement: 'skill_xp:Fishing:200000000' })
    expect(sanitizeProfilePage({ pinnedAchievement: '' })).toEqual({ pinnedAchievement: '' })
    expect(sanitizeProfilePage({ pinnedAchievement: '<script>alert(1)</script>' })).toEqual({ pinnedAchievement: '' })
    expect(sanitizeProfilePage({ pinnedAchievement: 42 })).toEqual({ pinnedAchievement: '' })
  })
  it('leaves the pin alone when the field is not sent', async () => {
    const { sanitizeProfilePage } = await import('../../server/src/utils/profilePage.js')
    expect('pinnedAchievement' in sanitizeProfilePage({ bio: 'hi' })).toBe(false)
  })
})

describe('the account kind on a profile page', () => {
  it('keeps a known build and ironman kind, and nothing else', () => {
    expect(sanitizeProfilePage({ build: 'skiller', ironKind: 'hardcore' })).toEqual({ build: 'skiller', ironKind: 'hardcore' })
    expect(sanitizeProfilePage({ build: 'wizard', ironKind: '<b>' })).toEqual({ build: 'main', ironKind: null })
    expect(sanitizeProfilePage({ ironKind: null })).toEqual({ ironKind: null })
  })
  it('leaves them out when they were not sent, so saving a bio never changes them', () => {
    const out = sanitizeProfilePage({ bio: 'hi' })
    expect('build' in out).toBe(false)
    expect('ironKind' in out).toBe(false)
  })
})
