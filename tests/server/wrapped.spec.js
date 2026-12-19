import { describe, it, expect } from 'vitest'
import { computeWrapped, personaFor, rowsForYear, wrappedSlides } from '../../server/src/utils/wrapped.js'

const at = (day) => `${day}T17:00:00Z`
const snap = (day, overallXp, skills, overallLevel = 100) => ({
  capturedAt: at(day),
  overallXp,
  overallLevel,
  skills: Object.fromEntries(Object.entries(skills).map(([k, [xp, level]]) => [k, { xp, level }])),
})
const localDayOf = (r) => r.capturedAt.slice(0, 10)
const NOW = Date.parse(at('2026-12-02'))

// A player who was here before the year began: the last snapshot of 2025 is what 2026 is measured from.
const ROWS = [
  snap('2025-12-31', 10_000, { Attack: [5000, 40], Mining: [5000, 40] }),
  snap('2026-01-02', 11_000, { Attack: [5000, 40], Mining: [6000, 40] }),
  snap('2026-01-03', 15_000, { Attack: [5000, 40], Mining: [10_000, 41] }),
  snap('2026-01-04', 15_500, { Attack: [5500, 40], Mining: [10_000, 41] }),
  snap('2026-01-05', 16_000, { Attack: [6000, 41], Mining: [10_000, 41] }),
  snap('2026-01-06', 20_000, { Attack: [6000, 41], Mining: [14_000, 42] }),
]

describe('rowsForYear', () => {
  it('starts from the last snapshot before the year and stops at its end', () => {
    const rows = [snap('2025-06-01', 1, {}), snap('2025-12-31', 2, {}), snap('2026-01-05', 3, {}), snap('2027-01-02', 4, {})]
    const { list, fullYear } = rowsForYear(rows, 2026)
    expect(fullYear).toBe(true)
    expect(list.map((r) => r.overallXp)).toEqual([2, 3])
  })
  it('does not measure from a snapshot long before the year, which would count the time in between', () => {
    const { list, fullYear } = rowsForYear([snap('2025-03-01', 1, {}), snap('2026-05-05', 3, {})], 2026)
    expect(fullYear).toBe(false)
    expect(list.map((r) => r.overallXp)).toEqual([3])
  })
  it('is not a full year for a player who started during it', () => {
    expect(rowsForYear([snap('2026-04-01', 1, {}), snap('2026-04-02', 2, {})], 2026).fullYear).toBe(false)
  })
})

describe('computeWrapped', () => {
  const w = computeWrapped(ROWS, { year: 2026, now: NOW })

  it('adds up the year from where it began', () => {
    expect(w.fullYear).toBe(true)
    expect(w.from).toBe('2026-01-01')
    expect(w.totalXp).toBe(10_000)
    expect(w.activeDays).toBe(5)
    expect(w.levelsGained).toBe(3)
    expect(w.skills[0]).toMatchObject({ skill: 'Mining', xp: 9000, levelStart: 40, levelEnd: 42 })
    expect(w.skills[1]).toMatchObject({ skill: 'Attack', xp: 1000, levelEnd: 41 })
    expect(w.skills[0].share).toBeCloseTo(0.9, 5)
  })
  it('finds the biggest day, the longest run and the busiest month', () => {
    expect(w.bestDay).toMatchObject({ day: '2026-01-03', xp: 4000, skill: 'Mining', skillXp: 4000 })
    expect(w.streak).toEqual({ days: 5, start: '2026-01-02', end: '2026-01-06' })
    expect(w.busiestMonth.label).toBe('Jan')
    expect(w.busiestMonth.xp).toBe(10_000)
    expect(w.busiestWeekday.weekday).toBe('Saturday')
  })
  it('is only a year once it is over', () => {
    expect(w.complete).toBe(false)
    expect(computeWrapped(ROWS, { year: 2026, now: Date.parse(at('2027-01-03')) }).complete).toBe(true)
  })
  it('measures a player who started part-way through from their first snapshot', () => {
    const rows = [snap('2026-06-01', 100, { Attack: [100, 5] }), snap('2026-06-02', 300, { Attack: [300, 6] }), snap('2026-06-03', 600, { Attack: [600, 8] }), snap('2026-06-04', 700, { Attack: [700, 8] })]
    const p = computeWrapped(rows, { year: 2026, now: NOW })
    expect(p.fullYear).toBe(false)
    expect(p.from).toBe('2026-06-01')
    expect(p.totalXp).toBe(600)
    expect(p.levelsGained).toBe(3)
  })
  it('lists the skills that reached 99, with the day', () => {
    const rows = [snap('2026-01-01', 0, { Mining: [13_000_000, 98] }), snap('2026-02-01', 100, { Mining: [13_040_000, 99] }), snap('2026-02-02', 200, { Mining: [13_050_000, 99] }), snap('2026-02-03', 300, { Mining: [13_060_000, 99] })]
    expect(computeWrapped(rows, { year: 2026, now: NOW }).ninetyNines).toEqual([{ skill: 'Mining', day: '2026-02-01' }])
  })
  it('has nothing to say about a year with no gains or hardly any days', () => {
    expect(computeWrapped([snap('2026-01-01', 5, {}), snap('2026-01-02', 5, {})], { year: 2026, now: NOW })).toBeNull()
    expect(computeWrapped([snap('2026-01-01', 5, {}), snap('2026-01-02', 9, {})], { year: 2026, now: NOW })).toBeNull()
    expect(computeWrapped([], { year: 2026, now: NOW })).toBeNull()
    expect(computeWrapped(ROWS, { year: 2024, now: NOW })).toBeNull()
  })
})

describe('personaFor and the slides', () => {
  const base = { totalXp: 1000, trackedDays: 100, activeDays: 20, skills: [{ skill: 'Mining', share: 0.4 }], skillCount: 3, bestDay: { xp: 50 }, streak: { days: 3 }, ninetyNines: [], levelsGained: 4 }
  it('picks the first rule that fits', () => {
    expect(personaFor({ ...base, ninetyNines: [1, 2, 3] }).key).toBe('maxer')
    expect(personaFor({ ...base, streak: { days: 40 } }).key).toBe('marathoner')
    expect(personaFor({ ...base, activeDays: 80 }).key).toBe('grinder')
    expect(personaFor({ ...base, skills: [{ skill: 'Mining', share: 0.7 }] }).key).toBe('specialist')
    expect(personaFor({ ...base, bestDay: { xp: 300 } }).key).toBe('sprinter')
    expect(personaFor({ ...base, skillCount: 12, skills: [{ skill: 'Mining', share: 0.2 }] }).key).toBe('allrounder')
    expect(personaFor(base).key).toBe('adventurer')
  })
  it('leaves out a slide with nothing in it', () => {
    expect(wrappedSlides(null)).toEqual([])
    expect(wrappedSlides({ bestDay: null, streak: { days: 1 }, levelsGained: 0 })).toEqual(['summary', 'xp', 'skill', 'persona'])
    expect(wrappedSlides({ bestDay: {}, streak: { days: 5 }, levelsGained: 2 })).toEqual(['summary', 'xp', 'skill', 'day', 'streak', 'levels', 'persona'])
  })
})

describe('history from before the player was added', () => {
  const days = (from, n) => Array.from({ length: n }, (_, i) => new Date(Date.parse(`${from}T17:00:00Z`) + i * 86_400_000).toISOString().slice(0, 10))
  // Imported: a snapshot every day from March; our own tracking starts on the 1st of May.
  const imported = days('2026-03-01', 61).map((d, i) => snap(d, 1000 + i * 100, { Mining: [1000 + i * 100, 40] }))
  const own = days('2026-05-01', 5).map((d, i) => snap(d, 7100 + i * 100, { Mining: [7100 + i * 100, 40] }))
  const created = '2026-05-01T16:00:00Z'

  it('uses imported snapshots that run on daily up to where tracking began', () => {
    const w = computeWrapped([...imported, ...own], { year: 2026, createdAt: created, now: NOW })
    expect(w.usedHistory).toBe(true)
    expect(w.from).toBe('2026-03-01')
    expect(w.activeDays).toBeGreaterThan(60)
    expect(w.totalXp).toBe(own.at(-1).overallXp - imported[0].overallXp)
  })
  it('uses history that was only tracked now and then for the totals, but not for the days', () => {
    const sparse = [snap('2026-02-01', 100, { Mining: [100, 40] }), snap('2026-03-20', 900, { Mining: [900, 40] })]
    const w = computeWrapped([...sparse, ...own], { year: 2026, createdAt: created, now: NOW })
    expect(w.usedHistory).toBe(true)
    expect(w.daily).toBe(false)
    expect(w.from).toBe('2026-02-01')
    expect(w.totalXp).toBe(own.at(-1).overallXp - 100)
    expect(w.skills[0].skill).toBe('Mining')
    // No day by day numbers when the days are not known.
    expect(w.activeDays).toBe(0)
    expect(w.bestDay).toBeNull()
    expect(w.streak.days).toBe(0)
    expect(w.slides ?? wrappedSlides(w)).not.toContain('day')
  })
  it('shares a stretch with no snapshots over the months it covers', () => {
    const rows = [snap('2026-01-20', 0, { Mining: [0, 1] }), snap('2026-03-20', 2000, { Mining: [2000, 30] })]
    const w = computeWrapped(rows, { year: 2026, now: NOW })
    expect(w.daily).toBe(false)
    const [jan, feb, mar] = w.months
    expect(jan.xp + feb.xp + mar.xp).toBeGreaterThan(1900)
    expect(feb.xp).toBeGreaterThan(jan.xp)
  })
  it('has nothing to show for a short stretch with no day by day data', () => {
    expect(computeWrapped([snap('2026-02-01', 0, {}), snap('2026-02-08', 500, {})], { year: 2026, now: NOW })).toBeNull()
  })
})

describe('the big moments', () => {
  it('collects 99s, 200M, a maxed account and the totals passed, in order', () => {
    const all = (xp, level) => Object.fromEntries(Array.from({ length: 23 }, (_, i) => [`S${i}`, [xp, level]]))
    const rows = [
      snap('2026-01-01', 1_990_000_000, { ...all(5_000_000, 97), Mining: [199_000_000, 99] }, 2270),
      snap('2026-01-02', 1_995_000_000, { ...all(13_100_000, 99), Mining: [199_500_000, 99] }, 2276),
      snap('2026-01-03', 1_999_000_000, { ...all(13_100_000, 99), Mining: [200_100_000, 99] }, 2277),
      snap('2026-01-04', 2_000_100_000, { ...all(13_100_000, 99), Mining: [200_200_000, 99] }, 2277),
    ]
    const w = computeWrapped(rows, { year: 2026, now: NOW })
    expect(w.maxed).toBe(true)
    expect(w.persona.key).toBe('completionist')
    expect(w.milestones.filter((m) => m.kind === '99')).toHaveLength(23)
    expect(w.milestones.find((m) => m.kind === '200m')).toMatchObject({ skill: 'Mining', day: '2026-01-03' })
    expect(w.milestones.find((m) => m.kind === 'max')).toMatchObject({ day: '2026-01-02' })
    expect(w.milestones.find((m) => m.kind === 'total' && m.value === 2277)).toBeTruthy()
    expect(w.milestones.find((m) => m.kind === 'xp' && m.value === 2_000_000_000)).toBeTruthy()
    expect(wrappedSlides(w)).toContain('nines')
    expect(wrappedSlides(w)).toContain('milestones')
  })
})

describe('the skill left alone', () => {
  const year = (skills) => computeWrapped([snap('2026-01-01', 1000, skills[0]), snap('2026-02-01', 9000, skills[1])], { year: 2026, now: NOW })
  const is = (xp, level) => [xp, level]

  it('is the one with the least XP, the lowest level first when several got none', () => {
    const w = year([
      { Mining: is(0, 1), Ranged: is(0, 1), Cooking: is(5000, 20), Magic: is(100, 2) },
      { Mining: is(8000, 25), Ranged: is(0, 1), Cooking: is(5000, 20), Magic: is(600, 7) },
    ])
    expect(w.leastSkill).toEqual({ skill: 'Ranged', xp: 0, level: 1 })
  })

  it('is never a skill that is finished, and nothing when they all are', () => {
    const done = is(13_100_000, 99)
    expect(year([{ Mining: is(0, 1), Cooking: done }, { Mining: is(8000, 25), Cooking: done }]).leastSkill.skill).toBe('Mining')
    expect(year([{ Cooking: done }, { Cooking: is(14_000_000, 99) }]).leastSkill).toBeNull()
  })
})
