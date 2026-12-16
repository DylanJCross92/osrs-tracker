import { describe, expect, it } from 'vitest'
import { PLUGIN_TIMERS, ProofError, accountKeyOf, checkCanStart, cleanXp, judge, rankedXp, timerFor, unchanged } from '../../server/src/utils/runelitePlugin.js'
import { withTimer } from '../../server/src/services/runelitePlugin.service.js'
import { SKILL_NAMES } from '../../server/src/services/osrsHiscores.service.js'
import { TIMER_PRESETS } from '../../src/utils/quickTools.js'

describe('who an event is about', () => {
  it('hashes the account hash, so the raw number is never used', () => {
    const key = accountKeyOf({ v: 1, accountHash: '12345' })
    expect(key).toMatch(/^[a-f0-9]{64}$/)
    expect(key).not.toContain('12345')
  })

  it.each([null, { v: 2, accountHash: '1' }, { v: 1 }, { v: 1, accountHash: '-1' }, { v: 1, accountHash: 'abc' }])('refuses %j', (body) => {
    expect(() => accountKeyOf(body)).toThrow()
  })
})

describe('timers from the game', () => {
  it('are the same presets the site offers, with the same names and lengths', () => {
    for (const [id, t] of Object.entries(PLUGIN_TIMERS)) {
      const preset = TIMER_PRESETS.find((p) => p.id === id)
      expect(preset, id).toBeTruthy()
      expect({ id, label: t.label, seconds: t.seconds }).toEqual({ id, label: preset.label, seconds: preset.seconds })
    }
  })

  it.each([
    ['Ranarr seed', 'herbs'],
    ['Potato seed', 'allotment'],
    ['Magic sapling', 'magic'],
    ['Papaya sapling', 'fruit-tree'],
    ['Seaweed spore', 'seaweed'],
    ['Limpwurt seed', 'flowers'],
  ])('planting a %s starts %s', (item, id) => {
    expect(timerFor({ type: 'plant', item }).id).toBe(id)
  })

  it('starts the bird house timer for a filled bird house', () => {
    expect(timerFor({ type: 'birdhouse' })).toEqual({ id: 'birdhouses', label: 'Bird houses', seconds: 3000 })
  })

  it.each(['Coins', '', 'constructor', '__proto__', undefined])('starts nothing for %s', (item) => {
    expect(timerFor({ type: 'plant', item })).toBeNull()
  })
})

describe('adding a timer to the account', () => {
  const now = Date.parse('2026-12-16T12:00:00Z')
  const timer = { id: 'herbs', label: 'Herb patch', seconds: 4800 }
  const running = (id) => ({ id, label: id, startedAt: new Date(now - 60_000).toISOString(), endsAt: new Date(now + 3_600_000).toISOString() })
  const done = (id) => ({ id, label: id, startedAt: new Date(now - 7_200_000).toISOString(), endsAt: new Date(now - 3_600_000).toISOString() })

  it('starts it from now, for an account that has never used timers', () => {
    expect(withTimer(undefined, timer, now).timers).toEqual([{ id: 'herbs', label: 'Herb patch', startedAt: '2026-12-16T12:00:00.000Z', endsAt: '2026-12-16T13:20:00.000Z' }])
  })

  it('restarts it rather than adding a second, and leaves the others alone', () => {
    const out = withTimer({ timers: [running('herbs'), running('oak')] }, timer, now)
    expect(out.timers.map((t) => t.id).sort()).toEqual(['herbs', 'oak'])
    expect(out.timers.find((t) => t.id === 'herbs').endsAt).toBe('2026-12-16T13:20:00.000Z')
  })

  it('starts again even when the person had removed it before', () => {
    const out = withTimer({ timers: [], gone: { herbs: new Date(now - 5000).toISOString() } }, timer, now)
    expect(out.timers.map((t) => t.id)).toEqual(['herbs'])
  })

  it('keeps pins', () => {
    expect(withTimer({ pins: [{ path: '/items', label: 'Items' }] }, timer, now).pins).toEqual([{ path: '/items', label: 'Items' }])
  })

  it('makes room by dropping a finished timer, never a running one', () => {
    const full = [...Array.from({ length: 11 }, (_, i) => running(`t-${i}`)), done('old')]
    const out = withTimer({ timers: full }, timer, now)
    expect(out.timers.map((t) => t.id)).toContain('herbs')
    expect(out.timers.map((t) => t.id)).not.toContain('old')
    expect(withTimer({ timers: Array.from({ length: 12 }, (_, i) => running(`t-${i}`)) }, timer, now)).toBeNull()
  })
})

describe('proving a character is yours', () => {
  const published = { Attack: 100_000, Woodcutting: 250_000, Fishing: 80_000 }
  const live = { ...published, Woodcutting: 250_175 }
  const proof = { xp: live, baseline: published }

  it('can start when the player has xp the hiscores do not show yet', () => {
    expect(() => checkCanStart(live, published)).not.toThrow()
  })

  it('cannot start with numbers that are already public', () => {
    expect(() => checkCanStart(published, published)).toThrow(/Get a little XP first/)
  })

  it('cannot start with less xp than the hiscores show', () => {
    expect(() => checkCanStart({ ...live, Attack: 99_999 }, published)).toThrow(/does not line up/)
  })

  it('cannot start when a ranked skill is missing from what was sent', () => {
    const { Fishing: _, ...partial } = live
    expect(() => checkCanStart(partial, published)).toThrow(/does not line up/)
  })

  it('cannot start for a character the hiscores do not rank at all', () => {
    expect(() => checkCanStart(live, {})).toThrow(/not on the hiscores/)
  })

  it('only compares skills the hiscores rank', () => {
    expect(rankedXp({ skills: { Attack: { xp: 5, rank: 10 }, Sailing: { xp: 0, rank: null } } })).toEqual({ Attack: 5 })
  })

  it('is not held up by gains in a skill that is not ranked', () => {
    expect(() => checkCanStart({ ...published, Sailing: 500 }, published)).toThrow(/Get a little XP first/)
  })

  it('waits while the hiscores show what they showed at the start', () => {
    expect(judge(proof, published)).toBe('waiting')
    expect(unchanged(published, published)).toBe(true)
  })

  it('is proved when the hiscores become exactly the committed xp', () => {
    expect(judge(proof, { ...live })).toBe('proved')
  })

  it.each([
    ['one xp short', { ...live, Woodcutting: 250_174 }],
    ['one xp over', { ...live, Woodcutting: 250_176 }],
    ['the right gain plus another', { ...live, Fishing: 80_010 }],
    ['a different skill entirely', { ...published, Attack: 100_040 }],
  ])('is refused when the hiscores come out %s', (_label, result) => {
    expect(judge(proof, result)).toBe('mismatch')
  })
})

describe('reading xp from the plugin', () => {
  const all = Object.fromEntries(SKILL_NAMES.map((s) => [s.toLowerCase(), 1000]))

  it('takes skill names in any case and ignores anything that is not a skill', () => {
    const xp = cleanXp({ ...all, overall: 999, nonsense: 1 })
    expect(Object.keys(xp).sort()).toEqual([...SKILL_NAMES].sort())
  })

  it.each([-1, 1.5, '1000', 200_000_001, null])('refuses %s as xp', (bad) => {
    expect(() => cleanXp({ ...all, attack: bad })).toThrow(ProofError)
  })

  it('refuses a handful of skills', () => {
    expect(() => cleanXp({ attack: 5, magic: 5 })).toThrow(/all your skills/)
  })
})
