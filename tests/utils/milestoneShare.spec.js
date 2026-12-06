import { describe, it, expect } from 'vitest'
import { freshlyReached, MAX_TOTAL, milestoneLabel, milestoneReached, milestoneShareWords, milestoneSlug, parseMilestoneSlug } from '@/utils/milestoneShare'
import * as server from '../../server/src/utils/milestoneShare.js'

const all = [
  { type: 'skill_level', skill: 'Mining', value: 99 },
  { type: 'skill_xp', skill: 'Construction', value: 200_000_000 },
  { type: 'total_level', skill: '', value: 2000 },
  { type: 'total_level', skill: '', value: 2200 },
  { type: 'total_level', skill: '', value: MAX_TOTAL },
  { type: 'total_xp', skill: '', value: 1_000_000_000 },
  { type: 'total_xp', skill: '', value: 2_000_000_000 },
]

describe('short names for big milestones', () => {
  it('give each one a readable name and read it back', () => {
    expect(all.map(milestoneSlug)).toEqual(['99-mining', '200m-construction', 'total-level-2000', 'total-level-2200', `total-level-${MAX_TOTAL}`, 'total-xp-1b', 'total-xp-2b'])
    for (const m of all) expect(parseMilestoneSlug(milestoneSlug(m))).toEqual(m)
  })
  it('have none for the smaller steps, and read nothing odd', () => {
    expect(milestoneSlug({ type: 'skill_level', skill: 'Mining', value: 90 })).toBe('')
    expect(milestoneSlug({ type: 'skill_xp', skill: 'Mining', value: 100_000_000 })).toBe('')
    expect(milestoneSlug({ type: 'total_level', skill: '', value: 1500 })).toBe('')
    expect(milestoneSlug({ type: 'skill_level', skill: 'Nothing', value: 99 })).toBe('')
    for (const bad of ['', 'mining', '99-nothing', 'total-level-1500', 'total-xp-3b', '200m-', undefined]) expect(parseMilestoneSlug(bad)).toBeNull()
  })
  it('are the same on the site and on the server', () => {
    expect(server.MAX_TOTAL).toBe(MAX_TOTAL)
    for (const m of all) {
      expect(server.milestoneSlug(m)).toBe(milestoneSlug(m))
      expect(server.parseMilestoneSlug(milestoneSlug(m))).toEqual(m)
    }
  })
})

describe('the words for a milestone', () => {
  it('name each kind in a button and after "reached"', () => {
    expect(all.map(milestoneLabel)).toEqual(['99 Mining', '200M Construction', '2,000 total', '2,200 total', 'Maxed', '1B XP', '2B XP'])
    expect(all.map(milestoneReached)).toEqual(['99 Mining', '200M Construction XP', '2,000 total level', '2,200 total level', `the max total level, ${MAX_TOTAL.toLocaleString('en-US')}`, '1B total XP', '2B total XP'])
  })
  it('speak in the first person for the owner and by name for everybody else', () => {
    expect(milestoneShareWords(all[0], { name: 'Zezima', mine: true, fresh: true })).toEqual({ heading: 'Share your 99', text: 'I just reached level 99 Mining in OSRS!' })
    expect(milestoneShareWords(all[0], { name: 'Zezima', mine: false, fresh: true })).toEqual({ heading: 'Share Zezima’s 99', text: 'Zezima just reached level 99 Mining in OSRS!' })
    expect(milestoneShareWords(all[1], { name: 'Zezima', mine: true }).text).toBe('I reached 200M Construction XP in OSRS!')
    expect(milestoneShareWords(all[4], { name: 'Zezima', mine: true, fresh: true }).text).toBe(`I just maxed my account in OSRS! ${MAX_TOTAL.toLocaleString('en-US')} total level.`)
    expect(milestoneShareWords(all[4], { name: 'Zezima' }).text).toContain('Zezima maxed their account')
    expect(milestoneShareWords(all[0], { name: 'Zezima', mine: true, count: 3 }).heading).toBe('Share your 99s')
    expect(milestoneShareWords(all[5], { name: 'Zezima', mine: true }).heading).toBe('Share your milestone')
  })
  it('only says "just" while it is news', () => {
    const now = Date.parse('2026-12-05T12:00:00Z')
    expect(freshlyReached('2026-12-03T12:00:00Z', now)).toBe(true)
    expect(freshlyReached('2026-11-20T12:00:00Z', now)).toBe(false)
    expect(freshlyReached(null, now)).toBe(false)
  })
})
