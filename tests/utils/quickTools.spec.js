import { describe, expect, it } from 'vitest'
import {
  COMBAT_DEFAULTS, MAX_PINS, MAX_TIMERS, TIMER_GROUPS, TIMER_PRESETS, TOOL_IDS, secondsToDailyReset,
  cleanTools, combatSkillsFor, combatStyle, dropIndex, formatLeft, levelInfo, nextCombat, parseAmount, parseSeconds, parseLevel, formatLength, shortLeft, clockLeft, pinLabel, xpBetween, xpInfo,
} from '../../src/utils/quickTools.js'
import { combatLevel } from '../../src/utils/combat.js'

describe('parseAmount', () => {
  it('reads plain numbers, commas and suffixes', () => {
    expect(parseAmount('13,034,431')).toBe(13034431)
    expect(parseAmount('13 034 431')).toBe(13034431)
    expect(parseAmount('13m')).toBe(13000000)
    expect(parseAmount('1.2M')).toBe(1200000)
    expect(parseAmount('250k')).toBe(250000)
    expect(parseAmount('2b')).toBe(2000000000)
  })
  it('rejects anything else', () => {
    for (const bad of ['', 'abc', '12x', '-5', '1..2', null, undefined]) expect(parseAmount(bad)).toBeNull()
  })
})

describe('parseLevel', () => {
  it('accepts 1 to 126 and nothing else', () => {
    expect(parseLevel('1')).toBe(1)
    expect(parseLevel('99')).toBe(99)
    expect(parseLevel(' 126 ')).toBe(126)
    for (const bad of ['0', '127', '-3', '7.5', 'ab', '']) expect(parseLevel(bad)).toBeNull()
  })
  it('respects a lower maximum', () => {
    expect(parseLevel('100', 99)).toBeNull()
  })
})

describe('the XP table', () => {
  it('matches the known XP for the usual levels', () => {
    expect(levelInfo(2).xp).toBe(83)
    expect(levelInfo(50).xp).toBe(101333)
    expect(levelInfo(75).xp).toBe(1210421)
    expect(levelInfo(99).xp).toBe(13034431)
    expect(levelInfo(126).xp).toBe(188884740)
  })
  it('gives the gap to the next level and none at the top', () => {
    expect(levelInfo(99).toNext).toBe(levelInfo(100).xp - levelInfo(99).xp)
    expect(levelInfo(126).toNext).toBeNull()
  })
  it('finds the level for XP, including the exact boundary', () => {
    expect(xpInfo(13034430).level).toBe(98)
    expect(xpInfo(13034431).level).toBe(99)
    expect(xpInfo(200_000_000).level).toBe(126)
    expect(xpInfo(0).level).toBe(1)
  })
  it('says how far through a level someone is', () => {
    const half = Math.round((levelInfo(80).xp + levelInfo(81).xp) / 2)
    expect(xpInfo(half).progress).toBeCloseTo(0.5, 2)
    expect(xpInfo(200_000_000).nextXp).toBeNull()
  })
  it('works out the XP between two levels in either order', () => {
    expect(xpBetween(75, 80)).toEqual({ from: 75, to: 80, xp: 1986068 - 1210421 })
    expect(xpBetween(80, 75).xp).toBe(775647)
    expect(xpBetween(60, 60).xp).toBe(0)
  })
})

describe('combat', () => {
  it('gives level 3 to a new account and agrees with the game for a maxed melee', () => {
    expect(combatLevel(COMBAT_DEFAULTS)).toBe(3)
    expect(combatLevel({ Attack: 99, Strength: 99, Defence: 99, Hitpoints: 99, Ranged: 99, Prayer: 99, Magic: 99 })).toBe(126)
  })
  it('names the strongest style', () => {
    expect(combatStyle({ ...COMBAT_DEFAULTS, Attack: 80, Strength: 80 })).toBe('melee')
    expect(combatStyle({ ...COMBAT_DEFAULTS, Ranged: 90 })).toBe('ranged')
    expect(combatStyle({ ...COMBAT_DEFAULTS, Magic: 90 })).toBe('magic')
  })
  it('finds how many levels reach the next combat level', () => {
    const levels = { Attack: 60, Strength: 60, Defence: 60, Hitpoints: 60, Ranged: 1, Prayer: 40, Magic: 1 }
    const res = nextCombat(levels)
    expect(res.next).toBe(res.level + 1)
    expect(res.options.length).toBeGreaterThan(0)
    for (const o of res.options) {
      expect(combatLevel({ ...levels, [o.skill]: levels[o.skill] + o.add })).toBeGreaterThan(res.level)
      if (o.add > 1) expect(combatLevel({ ...levels, [o.skill]: levels[o.skill] + o.add - 1 })).toBe(res.level)
    }
    expect(res.options.map((o) => o.add)).toEqual([...res.options.map((o) => o.add)].sort((a, b) => a - b))
  })
  it('includes Prayer, Hitpoints and Defence, not only the closest skills', () => {
    // Dylanz297: melee 43, where Prayer is a real route to level 44 (every two Prayer levels add to combat).
    const levels = { Attack: 44, Strength: 50, Defence: 10, Hitpoints: 41, Ranged: 1, Prayer: 2, Magic: 4 }
    const res = nextCombat(levels)
    expect(res.level).toBe(43)
    expect(res.options.map((o) => o.skill).sort()).toEqual(['Attack', 'Defence', 'Hitpoints', 'Prayer', 'Strength'])
    expect(res.options.find((o) => o.skill === 'Prayer').add).toBe(4)
    expect(combatLevel({ ...levels, Prayer: 6 })).toBe(44)
    expect(combatLevel({ ...levels, Prayer: 5 })).toBe(43)
    expect(res.options.map((o) => o.add)).toEqual([...res.options.map((o) => o.add)].sort((a, b) => a - b))
  })
  it('only offers the skills of the style that counts, plus the base skills', () => {
    expect(combatSkillsFor({ ...COMBAT_DEFAULTS, Attack: 80, Strength: 80 })).toEqual(['Attack', 'Strength', 'Defence', 'Hitpoints', 'Prayer'])
    expect(combatSkillsFor({ ...COMBAT_DEFAULTS, Ranged: 90 })).toEqual(['Defence', 'Hitpoints', 'Ranged', 'Prayer'])
    expect(combatSkillsFor({ ...COMBAT_DEFAULTS, Magic: 90 })).toEqual(['Defence', 'Hitpoints', 'Prayer', 'Magic'])
  })
  it('has nothing left to reach at the top', () => {
    const max = { Attack: 99, Strength: 99, Defence: 99, Hitpoints: 99, Ranged: 99, Prayer: 99, Magic: 99 }
    expect(nextCombat(max).next).toBeNull()
  })
})

describe('timers', () => {
  it('has the verified presets', () => {
    for (const [id, seconds] of [['herbs', 4800], ['birdhouses', 3000], ['fruit', 2400], ['oak', 9600], ['magic', 28800]]) expect(TIMER_PRESETS.find((p) => p.id === id).seconds).toBe(seconds)
    expect(TIMER_PRESETS.every((p) => TIMER_GROUPS.some((g) => g.id === p.group))).toBe(true)
    expect(new Set(TIMER_PRESETS.map((p) => p.id)).size).toBe(TIMER_PRESETS.length)
    expect(TIMER_PRESETS.every((p) => /^[a-z0-9-]{1,40}$/.test(p.id))).toBe(true)
    // The daily reset counts to the next 00:00 UTC
    expect(secondsToDailyReset(Date.UTC(2026, 10, 29, 23, 0, 0))).toBe(3600)
    expect(secondsToDailyReset(Date.UTC(2026, 10, 29, 0, 0, 0))).toBe(86400)
  })
  it('formats the time left', () => {
    expect(formatLeft(0)).toBe('Ready')
    expect(formatLeft(-5000)).toBe('Ready')
    expect(formatLeft(30_000)).toBe('30 s')
    expect(formatLeft(45 * 60_000)).toBe('45 min')
    expect(formatLeft(80 * 60_000)).toBe('1 h 20 min')
    expect(formatLeft(26 * 3_600_000)).toBe('1 d 2 h')
  })
  it('reads a typed duration', () => {
    expect(parseSeconds('90')).toBe(5400)
    expect(parseSeconds('45m')).toBe(2700)
    expect(parseSeconds('1h30')).toBe(5400)
    expect(parseSeconds('1h 30m')).toBe(5400)
    expect(parseSeconds('2h')).toBe(7200)
    expect(parseSeconds('1:30')).toBe(5400)
  })
  it('writes a length without trailing zeros', () => {
    expect([2400, 4800, 60, 330, 30, 0, 6400 * 60].map(formatLength)).toEqual(['40 min', '1 h 20 min', '1 min', '5 min 30 s', '30 s', '0 s', '4 d 10 h'])
  })
  it('shows no seconds on a timer until less than two minutes remain', () => {
    // Before then whole minutes, rounded up so it never reads as nothing left
    expect(formatLeft(2 * 60_000)).toBe('2 min')
    expect(formatLeft(2 * 60_000 + 1000)).toBe('3 min')
    expect(formatLeft(754_000)).toBe('13 min')
    expect(formatLeft(5_340_000 + 30_000)).toBe('1 h 30 min')
    // In the last two minutes the seconds count
    expect(formatLeft(119_000)).toBe('1 min 59 s')
    expect(formatLeft(61_000)).toBe('1 min 01 s')
    expect(formatLeft(60_000)).toBe('1 min 00 s')
    expect([754_000, 120_000].map(clockLeft)).toEqual(['13 min', '2 min'])
    expect([119_000, 45_000, 0].map(clockLeft)).toEqual(['1:59', '0:45', '0:00'])
    expect(clockLeft(5_340_000)).toBe('1 h 29 min')
    expect(clockLeft(90_000_000)).toBe('1 d 1 h')
  })
  it('says the time left in the fewest characters', () => {
    expect([45_000, 119_000, 120_000, 330_000, 754_000, 3_600_000, 5_340_000, 90_000_000, 0].map(shortLeft)).toEqual(['0:45', '1:59', '2m', '6m', '13m', '1h 0m', '1h 29m', '1d 1h', '0:00'])
  })
  it('reads seconds', () => {
    expect(parseSeconds('90s')).toBe(90)
    expect(parseSeconds('30 sec')).toBe(30)
    expect(parseSeconds('5m 30s')).toBe(330)
    expect(parseSeconds('5m30s')).toBe(330)
    expect(parseSeconds('1h30m15s')).toBe(5415)
    expect(parseSeconds('1:30:15')).toBe(5415)
    expect(parseSeconds('1.5m')).toBe(90)
    expect(parseSeconds('2d')).toBe(172800)
    expect(parseSeconds('4 d 10 h')).toBe(4 * 86400 + 10 * 3600)
    expect(parseSeconds('5 min 30 s')).toBe(330)
    for (const bad of ['', '0', '0s', 'soon', '-5', '5 30', 's', '99999', '10081m']) expect(parseSeconds(bad)).toBeNull()
  })
})

describe('cleanTools', () => {
  it('gives a safe empty state for anything odd', () => {
    for (const bad of [null, undefined, 5, 'x', [], {}]) expect(cleanTools(bad)).toEqual({ pins: [], tool: 'xp', timers: [], recent: [], gone: {}, order: TOOL_IDS, hidden: [] })
  })
  it('keeps recent timers once each, newest first, up to six, and drops odd ones', () => {
    const recent = [{ label: 'Oak', seconds: 5400 }, { label: 'Oak', seconds: 5400 }, { label: 'Zero', seconds: 0 }, { label: 'Huge', seconds: 99999999 }, null, ...Array.from({ length: 8 }, (_, i) => ({ label: `T${i}`, seconds: (i + 1) * 60 }))]
    const out = cleanTools({ recent }).recent
    expect(out).toHaveLength(6)
    expect(out[0]).toEqual({ label: 'Oak', seconds: 5400 })
    expect(out.map((r) => r.label)).not.toContain('Zero')
    expect(out.map((r) => r.label)).not.toContain('Huge')
  })
  it('keeps a known tool and drops an unknown one', () => {
    expect(cleanTools({ tool: 'combat' }).tool).toBe('combat')
    expect(cleanTools({ tool: 'nope' }).tool).toBe('xp')
    expect(TOOL_IDS).toContain('pinned')
  })
  it('keeps only same-site pin paths, once each, up to the limit', () => {
    const pins = cleanTools({ pins: [
      { path: '/quests', label: 'Quests' }, { path: '/quests', label: 'again' }, { path: 'https://evil.example', label: 'x' },
      { path: '//evil.example', label: 'x' }, { path: '/player/Zezima', label: 'Zezima' }, { path: '/bad path', label: 'x' }, { label: 'no path' },
    ] }).pins
    expect(pins).toEqual([{ path: '/quests', label: 'Quests' }, { path: '/player/Zezima', label: 'Zezima' }])
    const many = cleanTools({ pins: Array.from({ length: 30 }, (_, i) => ({ path: `/p/${i}`, label: String(i) })) }).pins
    expect(many).toHaveLength(MAX_PINS)
  })
  it('keeps valid timers, with the end time as ISO, up to the limit', () => {
    const ok = cleanTools({ timers: [{ id: 'herbs', label: 'Herb patch', endsAt: '2026-11-30T10:00:00Z' }, { id: 'Bad Id', label: 'x', endsAt: '2026-11-30T10:00:00Z' }, { id: 'x', label: 'y', endsAt: 'soon' }] }).timers
    expect(ok).toEqual([{ id: 'herbs', label: 'Herb patch', endsAt: '2026-11-30T10:00:00.000Z' }])
    const many = cleanTools({ timers: Array.from({ length: 30 }, (_, i) => ({ id: `t${i}`, label: 'x', endsAt: '2026-11-30T10:00:00Z' })) }).timers
    expect(many).toHaveLength(MAX_TIMERS)
  })
  it('keeps a chosen order, with any tool left out added at the end', () => {
    expect(cleanTools({ order: ['pinned', 'timers', 'xp'] }).order).toEqual(['pinned', 'timers', 'xp', 'combat', 'prices', 'quests', 'players'])
    expect(cleanTools({ order: ['xp', 'xp', 'nope', 'combat'] }).order).toEqual(['xp', 'combat', 'prices', 'quests', 'timers', 'players', 'pinned'])
  })
  it('keeps hidden tools but never hides all of them, and the tool in use is one that is shown', () => {
    expect(cleanTools({ hidden: ['prices', 'nope', 'prices'] }).hidden).toEqual(['prices'])
    const all = cleanTools({ hidden: TOOL_IDS, order: ['quests', ...TOOL_IDS.filter((i) => i !== 'quests')] })
    expect(all.hidden).not.toContain('quests')
    expect(all.hidden).toHaveLength(TOOL_IDS.length - 1)
    expect(all.tool).toBe('quests')
    expect(cleanTools({ tool: 'combat', hidden: ['combat'] }).tool).toBe('xp')
    expect(cleanTools({ tool: 'combat', hidden: ['xp'], order: ['xp', 'combat'] }).tool).toBe('combat')
  })
  it('shortens long labels', () => {
    expect(cleanTools({ pins: [{ path: '/a', label: 'x'.repeat(200) }] }).pins[0].label).toHaveLength(60)
  })
})

describe('pinLabel', () => {
  it('drops the site name from a page title', () => {
    expect(pinLabel('Quest and Diary Tracker | TickGains', '/quests')).toBe('Quest and Diary Tracker')
    expect(pinLabel('', '/quests')).toBe('/quests')
  })
})

describe('dropIndex', () => {
  it('moves by whole rows, rounding to the nearest', () => {
    expect(dropIndex({ count: 7, height: 40, from: 2, offset: 0 })).toBe(2)
    expect(dropIndex({ count: 7, height: 40, from: 2, offset: 18 })).toBe(2)
    expect(dropIndex({ count: 7, height: 40, from: 2, offset: 22 })).toBe(3)
    expect(dropIndex({ count: 7, height: 40, from: 2, offset: 85 })).toBe(4)
    expect(dropIndex({ count: 7, height: 40, from: 2, offset: -85 })).toBe(0)
  })
  it('stays inside the list', () => {
    expect(dropIndex({ count: 7, height: 40, from: 5, offset: 900 })).toBe(6)
    expect(dropIndex({ count: 7, height: 40, from: 1, offset: -900 })).toBe(0)
  })
  it('stays put when the size is unknown', () => {
    expect(dropIndex({ count: 7, height: 0, from: 3, offset: 100 })).toBe(3)
    expect(dropIndex({ count: 0, height: 40, from: 0, offset: 100 })).toBe(0)
  })
})
