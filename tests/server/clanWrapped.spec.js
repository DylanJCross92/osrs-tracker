import { describe, expect, it } from 'vitest'
import { achievementsOf, activityGains, awardsOf, bossTotals, clanIdentity, clanWrapped, clanWrappedLine, memberDayStats, memberGain } from '../../server/src/utils/clanWrapped.js'

const member = (name, xp, skills = {}, joinedAt = '2025-03-01T00:00:00Z') => ({ username: name.toLowerCase(), displayName: name, joinedAt, xp, skills })
const clan = { name: 'The Killer Clan', slug: 'the-killer-clan' }

describe('memberGain', () => {
  it('measures XP and per skill XP from the start reading to the end one', () => {
    const start = { overallXp: 1000, skills: { Overall: { xp: 1000 }, Mining: { xp: 600 }, Slayer: { xp: 400 } } }
    const end = { overallXp: 5000, skills: { Overall: { xp: 5000 }, Mining: { xp: 3600 }, Slayer: { xp: 400 }, Fishing: { xp: 1000 } } }
    expect(memberGain(start, end)).toEqual({ xp: 4000, startXp: 1000, levels: 0, skills: { Mining: 3000, Fishing: 1000 } })
  })
  it('counts nothing without an end reading, and never a negative gain', () => {
    expect(memberGain({ overallXp: 10, skills: {} }, null)).toEqual({ xp: 0, startXp: 0, levels: 0, skills: {} })
    expect(memberGain({ overallXp: 100, skills: {} }, { overallXp: 50, skills: {} }).xp).toBe(0)
  })
})

describe('memberGain levels', () => {
  it('adds up the levels gained across skills', () => {
    const start = { overallXp: 10, skills: { Mining: { xp: 1, level: 50 }, Slayer: { xp: 1, level: 70 } } }
    const end = { overallXp: 20, skills: { Mining: { xp: 9, level: 55 }, Slayer: { xp: 9, level: 70 }, Fishing: { xp: 9, level: 3 } } }
    expect(memberGain(start, end).levels).toBe(8)
  })
})

describe('activityGains', () => {
  it('counts boss kills and clue scrolls gained, not the points tables or other scores', () => {
    const out = activityGains({ Zulrah: [10, 1], 'Clue Scrolls (all)': [4, 1] }, { Zulrah: [25, 1], Vorkath: [3, 1], 'Clue Scrolls (all)': [14, 1], 'Collections Logged': [90, 1] })
    expect(out).toEqual({ kills: 18, clues: 10, bosses: { Zulrah: 15, Vorkath: 3 } })
  })
})

describe('memberDayStats', () => {
  it('counts days gained, the longest run in a row, the biggest day and weekend XP', () => {
    const out = memberDayStats([
      { day: '2026-03-02', xp: 100 }, // Monday
      { day: '2026-03-03', xp: 300 },
      { day: '2026-03-04', xp: 50 },
      { day: '2026-03-07', xp: 200 }, // Saturday
      { day: '2026-03-08', xp: 80 }, // Sunday
      { day: '2026-03-09', xp: 0 },
    ])
    expect(out).toEqual({ active: 5, streak: 3, best: { day: '2026-03-03', xp: 300 }, weekend: 280 })
  })
  it('is empty for a member who gained nothing', () => {
    expect(memberDayStats([])).toEqual({ active: 0, streak: 0, best: null, weekend: 0 })
  })
})

describe('clanIdentity', () => {
  const skills = (o) => new Map(Object.entries(o).map(([name, xp]) => [name, { name, xp }]))
  it('calls a clan by the kind of skill most of its XP went into', () => {
    expect(clanIdentity(skills({ Slayer: 70, Mining: 30 }))).toEqual({ key: 'combat', share: 70 })
    expect(clanIdentity(skills({ Mining: 60, Fishing: 10, Slayer: 30 })).key).toBe('gathering')
  })
  it('is well rounded when no kind has half of it', () => {
    expect(clanIdentity(skills({ Slayer: 40, Mining: 30, Cooking: 30 })).key).toBe('mixed')
  })
})

describe('achievementsOf', () => {
  const stats = { totalXp: 1.2e9, memberCount: 8, activeMembers: 8, ninetyNines: 0, kills: 150, clues: 0, levels: 60, events: 1, bestDayXp: 0, longestStreak: 8, newMembers: 0 }
  it('says how many tiers each is at and what the next one is', () => {
    const by = Object.fromEntries(achievementsOf(stats).map((a) => [a.key, a]))
    expect(by.xp).toMatchObject({ level: 3, next: 5e9, value: 1.2e9 })
    expect(by.kills).toMatchObject({ level: 1, next: 1000 })
    expect(by.ninetynines).toMatchObject({ level: 0, next: 1 })
    expect(by.levels).toMatchObject({ level: 1, next: 250 })
    expect(by.streak).toMatchObject({ level: 1, next: 30 })
  })
  it('has no next goal once every tier is unlocked', () => {
    const by = achievementsOf({ ...stats, memberCount: 500 }).find((a) => a.key === 'members')
    expect(by).toMatchObject({ level: 5, next: null })
  })
})

describe('awardsOf', () => {
  const m = (name, o = {}) => ({ username: name.toLowerCase(), displayName: name, joinedAt: '2025-01-01', xp: 0, startXp: 0, levels: 0, skills: {}, kills: 0, clues: 0, days: { active: 0, streak: 0, best: null, weekend: 0 }, ...o })
  it('gives each award to a different member when there are enough of them', () => {
    const members = [
      m('Ann', { xp: 9e6, kills: 50, days: { active: 50, streak: 20, best: { day: '2026-03-03', xp: 900 }, weekend: 0 } }),
      m('Bob', { xp: 6e6, kills: 40, days: { active: 40, streak: 10, best: { day: '2026-04-04', xp: 500 }, weekend: 0 } }),
    ]
    const out = awardsOf(members, { year: 2026 })
    const by = Object.fromEntries(out.map((a) => [a.key, a.winner.displayName]))
    expect(by.mvp).toBe('Ann')
    expect(by.hunter).toBe('Bob')
    expect(by.streak).toBe('Ann')
    expect(out.find((a) => a.key === 'bigday').extra).toBeDefined()
  })
  it('leaves out an award nobody earned, and names a rookie only if someone joined this year', () => {
    const keys = awardsOf([m('Ann', { xp: 5 }), m('Bob', { xp: 3 })], { year: 2026 }).map((a) => a.key)
    expect(keys).toContain('mvp')
    expect(keys).not.toContain('clues')
    expect(keys).not.toContain('rookie')
    expect(awardsOf([m('Ann', { xp: 5, joinedAt: '2026-02-01' }), m('Bob', { xp: 3 })], { year: 2026 }).find((a) => a.key === 'rookie').winner.displayName).toBe('Ann')
  })
  it('keeps the specialist and rising star to people with enough XP behind them', () => {
    const out = awardsOf([m('Ann', { xp: 1000, startXp: 10, skills: { Mining: 1000 } }), m('Bob', { xp: 9e6, startXp: 6e6, skills: { Slayer: 8e6, Mining: 1e6 } })], { year: 2026 })
    expect(out.find((a) => a.key === 'specialist')).toMatchObject({ winner: { displayName: 'Bob' }, extra: 'Slayer' })
    expect(out.find((a) => a.key === 'rising').winner.displayName).toBe('Bob')
  })
})

describe('bossTotals', () => {
  it('adds up kills over the year, skips clues and non-bosses, and names the top killer', () => {
    const out = bossTotals([
      { displayName: 'A', base: { Zulrah: [100, 1] }, latest: { Zulrah: [160, 1], 'Clue Scrolls (all)': [50, 1], 'Collections Logged': [9, 1] } },
      { displayName: 'B', base: {}, latest: { Zulrah: [30, 1], Vorkath: [10, 1] } },
    ])
    expect(out).toEqual([
      { name: 'Zulrah', kills: 90, top: { displayName: 'A', kills: 60 } },
      { name: 'Vorkath', kills: 10, top: { displayName: 'B', kills: 10 } },
    ])
  })
})

describe('clanWrapped', () => {
  const base = {
    year: 2026,
    clan,
    members: [member('Ann', 5_000_000, { Mining: 3_500_000, Slayer: 1_500_000 }), member('Bob', 3_000_000, { Slayer: 3_000_000 }, '2026-04-02T00:00:00Z'), member('Cy', 0)],
    days: [{ day: '2026-03-01', xp: 100 }, { day: '2026-03-02', xp: 900 }, { day: '2026-07-04', xp: 400 }],
    ninetyNines: [{ displayName: 'Ann', skill: 'Mining', at: '2026-05-01' }],
  }

  it('is null with too few members or no XP', () => {
    expect(clanWrapped({ ...base, members: [member('Ann', 10)] })).toBeNull()
    expect(clanWrapped({ ...base, members: [member('Ann', 0), member('Bob', 0)] })).toBeNull()
  })

  it('tells the year: totals, who gained most, the skills, the busiest day and month, new members', () => {
    const w = clanWrapped(base)
    expect(w.totalXp).toBe(8_000_000)
    expect(w.memberCount).toBe(3)
    expect(w.activeMembers).toBe(2)
    expect(w.topGainers.map((g) => g.displayName)).toEqual(['Ann', 'Bob'])
    expect(w.skills[0]).toMatchObject({ name: 'Slayer', xp: 4_500_000, top: { displayName: 'Bob', xp: 3_000_000 } })
    expect(w.busiestDay).toEqual({ day: '2026-03-02', xp: 900 })
    expect(w.busiestMonth).toEqual({ name: 'March', xp: 1000 })
    expect(w.newMembers).toBe(1)
    expect(w.ninetyNines.count).toBe(1)
  })

  it('tells the year at a glance: months, weekdays and a day by day calendar', () => {
    const w = clanWrapped(base)
    expect(w.months).toHaveLength(12)
    expect(w.months[2]).toEqual({ name: 'March', xp: 1000 })
    expect(w.calendar).toHaveLength(365)
    expect(w.calendar[59]).toBe(100) // March 1
    expect(w.calendar[60]).toBe(900) // March 2
    // 2026-03-01 is a Sunday, the 2nd a Monday, July 4 a Saturday.
    expect(w.weekdays).toEqual([900, 0, 0, 0, 0, 400, 100])
  })

  it('lists everyone who gained, best first, and the top ten with their best skill', () => {
    const many = Array.from({ length: 30 }, (_, i) => member(`P${i}`, (i + 1) * 1_000_000, { Mining: (i + 1) * 1_000_000 }))
    const w = clanWrapped({ ...base, members: many })
    expect(w.topGainers).toHaveLength(10)
    expect(w.topGainers[0]).toMatchObject({ displayName: 'P29', skill: 'Mining' })
    expect(w.roster).toHaveLength(30)
    expect(w.roster[0].slice(0, 3)).toEqual(['p29', 'P29', 30_000_000])
    expect(w.identity.key).toBe('gathering')
    expect(w.skills[0].share).toBe(100)
  })

  it('totals levels, kills, clues and days, and carries the awards and achievements', () => {
    const members = [
      { ...member('Ann', 5_000_000, { Mining: 5_000_000 }), levels: 10, kills: 20, clues: 3, days: { active: 5, streak: 3, best: { day: '2026-03-02', xp: 900 }, weekend: 0 } },
      { ...member('Bob', 3_000_000, { Slayer: 3_000_000 }), levels: 5, kills: 7, clues: 0, days: { active: 2, streak: 2, best: null, weekend: 0 } },
    ]
    const w = clanWrapped({ ...base, members })
    expect(w.totals).toMatchObject({ levels: 15, kills: 27, clues: 3, activeDays: 7, longestStreak: 3, ninetyNines: 1 })
    expect(w.awards.find((a) => a.key === 'mvp').winner.displayName).toBe('Ann')
    expect(w.achievements.find((a) => a.key === 'levels')).toMatchObject({ value: 15, level: 0 })
  })

  it('has no busiest day without day by day data', () => {
    const w = clanWrapped({ ...base, days: [] })
    expect(w.busiestDay).toBeNull()
    expect(w.busiestMonth).toBeNull()
  })

  it('counts race wins and bingo winners', () => {
    const w = clanWrapped({
      ...base,
      competitions: [{ winners: [{ displayName: 'Ann' }] }, { winners: [{ displayName: 'Ann' }] }, { winners: [{ displayName: 'Bob' }] }],
      bingos: [{ title: 'Winter', leader: { name: 'Gold team' } }, { title: 'No winner', leader: null }],
    })
    expect(w.competitions.count).toBe(3)
    expect(w.competitions.winners.map((x) => [x.displayName, x.count])).toEqual([['Ann', 2], ['Bob', 1]])
    expect(w.bingos.winners).toEqual([{ title: 'Winter', name: 'Gold team' }])
  })

  it('words one line for sharing', () => {
    expect(clanWrappedLine(clanWrapped(base))).toBe('The Killer Clan gained 8M XP in 2026, with 2 members on the move.')
  })
})
