import { describe, expect, it } from 'vitest'
import { firstTab, mineEntries, progressOf, skillOf, skillsIn, withSkill } from '@/utils/exploreCompetitions'

const DAY = 86_400_000
const at = (ms) => new Date(ms).toISOString()
const base = Date.parse('2026-12-01T12:00:00Z')

describe('skillOf', () => {
  it('uses the skill, or reads it from the label, or says Overall', () => {
    expect(skillOf({ skill: 'Mining', label: 'Mining XP' })).toBe('Mining')
    expect(skillOf({ skill: '', label: 'Runecraft XP' })).toBe('Runecraft')
    expect(skillOf({ skill: '', label: 'Overall XP' })).toBe('Overall')
    expect(skillOf({})).toBe('Overall')
  })
})

describe('progressOf', () => {
  const c = { startsAt: at(base), endsAt: at(base + 4 * DAY) }
  it('is how far through the window it is', () => {
    expect(progressOf(c, base + DAY)).toBe(0.25)
  })
  it('stays between nothing and everything', () => {
    expect(progressOf(c, base - DAY)).toBe(0)
    expect(progressOf(c, base + 9 * DAY)).toBe(1)
  })
  it('is nothing for a window with no length', () => {
    expect(progressOf({ startsAt: at(base), endsAt: at(base) }, base)).toBe(0)
  })
})

describe('skillsIn and withSkill', () => {
  const list = [{ label: 'Mining XP' }, { label: 'Overall XP' }, { skill: 'Mining', label: 'Mining XP' }]
  it('lists each skill once, in the order met', () => {
    expect(skillsIn(list)).toEqual(['Mining', 'Overall'])
  })
  it('narrows to one skill, or keeps all', () => {
    expect(withSkill(list, 'Mining')).toHaveLength(2)
    expect(withSkill(list, '')).toHaveLength(3)
  })
})

describe('mineEntries', () => {
  const clan = (slug, competitions) => ({ slug, name: slug.toUpperCase(), competitions })
  const comp = (id, status, startDays, endDays, extra = {}) => ({ id, title: `C${id}`, label: 'Mining XP', status, startsAt: at(base + startDays * DAY), endsAt: at(base + endDays * DAY), entrants: 4, ...extra })

  it('lists the open competitions of the visitor\'s clans, running ones first (the soonest to end), then the ones starting soonest', () => {
    const out = mineEntries([clan('a', [comp(1, 'scheduled', 2, 9), comp(2, 'running', -1, 6)]), clan('b', [comp(3, 'running', -2, 3)])], null)
    expect(out.map((c) => c.id)).toEqual([3, 2, 1])
    expect(out[0].clan).toEqual({ slug: 'b', name: 'B' })
  })
  it('keeps where the visitor stands', () => {
    const out = mineEntries([clan('a', [comp(1, 'running', -1, 6, { my: { rank: 2, of: 4, gain: 500 } })])], null)
    expect(out[0].my).toEqual({ rank: 2, of: 4, gain: 500 })
  })
  it('adds this week\'s race when the loaded player is racing, with their place', () => {
    const weekly = { clan: { slug: 'tickgains-weekly', name: 'TickGains Weekly' }, current: { id: 9, title: 'Weekly', status: 'running', startsAt: at(base - DAY), endsAt: at(base + 5 * DAY), entrants: 30 }, members: ['dylanz297'], top: [{ rank: 1, username: 'Other', displayName: 'Other', gain: 9 }, { rank: 2, username: 'Dylanz297', displayName: 'Dylanz297', gain: 5 }] }
    const out = mineEntries([], weekly, 'dylanz297')
    expect(out).toHaveLength(1)
    expect(out[0]).toMatchObject({ id: 9, label: 'Overall XP', my: { rank: 2, gain: 5, of: 30 } })
    expect(mineEntries([], weekly, 'someone-else')).toEqual([])
    expect(mineEntries([], weekly, '')).toEqual([])
  })
})

describe('firstTab', () => {
  it('opens on the first tab that has something', () => {
    expect(firstTab({ live: 2, upcoming: 1, completed: 3, mine: 0 })).toBe('live')
    expect(firstTab({ live: 0, upcoming: 1, completed: 3, mine: 0 })).toBe('upcoming')
    expect(firstTab({ live: 0, upcoming: 0, completed: 3, mine: 0 })).toBe('completed')
    expect(firstTab({ live: 0, upcoming: 0, completed: 0, mine: 0 })).toBe('live')
  })
  it('opens on the visitor\'s own when they are in one and nothing else is on', () => {
    expect(firstTab({ live: 0, upcoming: 4, completed: 3, mine: 1 })).toBe('mine')
    expect(firstTab({ live: 2, upcoming: 4, completed: 3, mine: 1 })).toBe('live')
  })
})

describe('bingos in the list', () => {
  const bingo = { id: 5, isBingo: true, title: 'Winter Bingo', label: 'Bingo', status: 'running', startsAt: '2026-12-20T00:00:00Z', endsAt: '2026-12-30T00:00:00Z' }
  it('are not a skill to filter by, and drop out when a skill is picked', () => {
    const list = [{ id: 1, skill: 'Mining', label: 'Mining XP' }, bingo]
    expect(skillsIn(list)).toEqual(['Mining'])
    expect(withSkill(list, 'Mining').map((c) => c.id)).toEqual([1])
    expect(withSkill(list, '')).toHaveLength(2)
  })
  it('are in the visitor\'s own when their clan has one on', () => {
    const out = mineEntries([{ slug: 'iron', name: 'Iron', competitions: [], bingos: [{ id: 5, title: 'Winter Bingo', status: 'running', startsAt: bingo.startsAt, endsAt: bingo.endsAt, teams: 3, size: 5, leader: { name: 'Gold', tiles: 4 } }] }], null)
    expect(out).toHaveLength(1)
    expect(out[0]).toMatchObject({ id: 5, isBingo: true, entrants: 3, clan: { slug: 'iron', name: 'Iron' }, leader: { name: 'Gold' } })
  })
})
