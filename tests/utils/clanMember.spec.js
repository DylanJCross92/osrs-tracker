import { describe, it, expect } from 'vitest'
import { accountText, clanLinks, importedFacts } from '@/utils/clanMember'

describe('what an import tells about a member', () => {
  it('says the account type and build in a few words, and nothing for an ordinary main', () => {
    expect(accountText({ accountType: 'ironman', build: 'f2p' })).toBe('Ironman, F2P')
    expect(accountText({ accountType: 'hardcore', build: 'main' })).toBe('Hardcore ironman')
    expect(accountText({ accountType: 'regular', build: 'main' })).toBe('')
    expect(accountText({ accountType: '', build: 'zerker' })).toBe('Zerker')
    expect(accountText(null)).toBe('')
  })
  it('lists the small facts, leaving out what is missing', () => {
    expect(importedFacts({ accountType: 'ironman', build: 'main', ehp: 1195.8, ehb: 397.7 })).toEqual(['Ironman', '1,196 EHP', '398 EHB'])
    expect(importedFacts({ accountType: 'regular', build: 'main', ehp: null, ehb: 0 })).toEqual([])
    expect(importedFacts({})).toEqual([])
  })
  it('orders the clan links and drops anything that is not https', () => {
    expect(clanLinks({ youtube: 'https://youtube.com/c', discord: 'https://discord.gg/a', website: 'http://x.org', twitch: 5 })).toEqual([
      { kind: 'discord', label: 'Discord', href: 'https://discord.gg/a' },
      { kind: 'youtube', label: 'YouTube', href: 'https://youtube.com/c' },
    ])
    expect(clanLinks(undefined)).toEqual([])
  })
})
