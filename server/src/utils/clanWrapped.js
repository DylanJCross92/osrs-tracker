// A clan's year in review, from numbers the site already keeps. Pure (no database): clanWrapped.service.js gathers the inputs.
//
// Everything is about the people in the clan today, over a calendar year. XP is what they gained from the last saved reading before the year (else
// their first in it) to the last one in it, so it counts the whole year even when a member joined TickGains in March.
//
// It is built to read well for a clan of hundreds: a podium and a top ten, awards that go to different people, achievements the whole clan unlocks
// in tiers, a year at a glance, and a roster anyone can find themselves in.
import { isBoss } from './wrappedActivities.js'

export const CLAN_WRAPPED_MIN_MEMBERS = 2
const TOP_GAINERS = 10
const TOP_SKILLS = 10
const TOP_BOSSES = 6
const NINETY_NINES_SHOWN = 8
const COMPETITIONS_SHOWN = 8
const ROSTER_MAX = 500

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const ALL_CLUES = 'Clue Scrolls (all)'
// What makes a skill "a skill worth counting" for the all-rounder award, and how much XP in one a person needs for the specialist and weekend awards.
const SKILL_COUNTS_AT = 100_000
const AWARD_MIN_XP = 5_000_000
const RISING_MIN_START_XP = 5_000_000
const WEEKEND_MIN_DAYS = 15
// 23 skills at 200M XP each.
export const MAXED_XP = 4_600_000_000

const byXpThenName = (a, b) => b.xp - a.xp || a.displayName.localeCompare(b.displayName)
const dayOfWeek = (day) => new Date(`${day}T12:00:00Z`).getUTCDay() // 0 Sunday .. 6 Saturday

/** Per member, the XP, level-ups and per skill XP from `start` to `end`, each { overallXp, skills: { Name: { xp, level } } } (start may be null: nothing before). */
export function memberGain(start, end) {
  if (!end) return { xp: 0, startXp: 0, levels: 0, skills: {} }
  const base = start || end
  const xp = Math.max((end.overallXp || 0) - (base.overallXp || 0), 0)
  const skills = {}
  let levels = 0
  for (const [name, s] of Object.entries(end.skills || {})) {
    if (name === 'Overall') continue
    const gained = Math.max((s?.xp || 0) - (base.skills?.[name]?.xp || 0), 0)
    if (gained > 0) skills[name] = gained
    levels += Math.max((s?.level || 0) - (base.skills?.[name]?.level || 0), 0)
  }
  return { xp, startXp: base.overallXp || 0, levels, skills }
}

/** What a member killed and solved between two readings of their scores ({ name: [score, rank] }): { kills, clues, bosses: { name: kills } }. */
export function activityGains(base, latest) {
  const bosses = {}
  let kills = 0
  for (const [name, v] of Object.entries(latest || {})) {
    if (!isBoss(name)) continue
    const gained = Math.max((v?.[0] || 0) - (base?.[name]?.[0] || 0), 0)
    if (!gained) continue
    bosses[name] = gained
    kills += gained
  }
  const clues = Math.max((latest?.[ALL_CLUES]?.[0] || 0) - (base?.[ALL_CLUES]?.[0] || 0), 0)
  return { kills, clues, bosses }
}

/** The clan's boss kills over the year: one row per boss with the total and who killed the most. `people` is [{ displayName, base, latest }] of { name: [score, rank] }. */
export function bossTotals(people, limit = TOP_BOSSES) {
  const bosses = new Map()
  for (const p of people) {
    for (const [name, kills] of Object.entries(activityGains(p.base, p.latest).bosses)) {
      const row = bosses.get(name) || { name, kills: 0, top: null }
      row.kills += kills
      if (!row.top || kills > row.top.kills) row.top = { displayName: p.displayName, kills }
      bosses.set(name, row)
    }
  }
  return [...bosses.values()].sort((a, b) => b.kills - a.kills || a.name.localeCompare(b.name)).slice(0, limit)
}

/**
 * How one member's year went day by day, from their days with XP gained ({ day: 'YYYY-MM-DD', xp }):
 * the number of days they gained, their longest run of days in a row, their biggest day and the XP they gained on weekends.
 */
export function memberDayStats(days) {
  const list = [...days].filter((d) => d.xp > 0).sort((a, b) => a.day.localeCompare(b.day))
  let streak = 0
  let run = 0
  let prev = null
  let best = null
  let weekend = 0
  for (const d of list) {
    const gap = prev ? Math.round((Date.parse(`${d.day}T12:00:00Z`) - Date.parse(`${prev}T12:00:00Z`)) / 86_400_000) : 0
    run = prev && gap === 1 ? run + 1 : 1
    streak = Math.max(streak, run)
    prev = d.day
    if (!best || d.xp > best.xp) best = { day: d.day, xp: Math.round(d.xp) }
    const dow = dayOfWeek(d.day)
    if (dow === 0 || dow === 6) weekend += d.xp
  }
  return { active: list.length, streak, best, weekend: Math.round(weekend) }
}

/** The months of the year with their XP, from a list of { day, xp } days: January to December, each { name, xp }. */
function monthsOf(days) {
  const xp = new Array(12).fill(0)
  for (const d of days) xp[Number(d.day.slice(5, 7)) - 1] += d.xp
  return MONTHS.map((name, i) => ({ name, xp: Math.round(xp[i]) }))
}

/** The year's days as a list of XP (January 1 first), 365 or 366 long, for the year at a glance. */
function calendarOf(days, year) {
  const length = new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1 ? 366 : 365
  const out = new Array(length).fill(0)
  const start = Date.UTC(year, 0, 1)
  for (const d of days) {
    const i = Math.round((Date.parse(`${d.day}T00:00:00Z`) - start) / 86_400_000)
    if (i >= 0 && i < length) out[i] += Math.round(d.xp)
  }
  return out
}

/** The XP gained on each day of the week, Monday first. */
function weekdaysOf(days) {
  const xp = new Array(7).fill(0)
  for (const d of days) xp[(dayOfWeek(d.day) + 6) % 7] += d.xp
  return xp.map((n) => Math.round(n))
}

// Which kind of skill the clan trained most.
const CATEGORY_OF = {
  combat: ['Attack', 'Strength', 'Defence', 'Hitpoints', 'Ranged', 'Magic', 'Prayer', 'Slayer'],
  gathering: ['Mining', 'Fishing', 'Woodcutting', 'Farming', 'Hunter'],
  artisan: ['Smithing', 'Crafting', 'Fletching', 'Cooking', 'Herblore', 'Runecraft', 'Construction', 'Firemaking'],
  support: ['Agility', 'Thieving', 'Sailing'],
}
const CATEGORY_NEEDS = 0.5

/** What kind of clan this is, by where the XP went: { key: 'combat' | 'gathering' | 'artisan' | 'support' | 'mixed', share: 0-100 }. */
export function clanIdentity(skillTotals) {
  const total = [...skillTotals.values()].reduce((n, s) => n + s.xp, 0)
  if (!total) return { key: 'mixed', share: 0 }
  let best = { key: 'mixed', share: 0 }
  for (const [key, names] of Object.entries(CATEGORY_OF)) {
    const share = names.reduce((n, name) => n + (skillTotals.get(name)?.xp || 0), 0) / total
    if (share > best.share) best = { key, share }
  }
  return best.share >= CATEGORY_NEEDS ? { key: best.key, share: Math.round(best.share * 100) } : { key: 'mixed', share: Math.round(best.share * 100) }
}

// The achievements the whole clan unlocks, in five tiers each. `of` reads the number from what the year came to.
export const ACHIEVEMENTS = [
  { key: 'xp', tiers: [100e6, 500e6, 1e9, 5e9, 10e9], of: (s) => s.totalXp, fmt: 'xp' },
  { key: 'members', tiers: [10, 25, 50, 100, 250], of: (s) => s.memberCount, fmt: 'num' },
  { key: 'active', tiers: [10, 25, 50, 100, 250], of: (s) => s.activeMembers, fmt: 'num' },
  { key: 'ninetynines', tiers: [1, 5, 15, 40, 100], of: (s) => s.ninetyNines, fmt: 'num' },
  { key: 'kills', tiers: [100, 1_000, 10_000, 50_000, 100_000], of: (s) => s.kills, fmt: 'num' },
  { key: 'clues', tiers: [10, 100, 500, 2_000, 10_000], of: (s) => s.clues, fmt: 'num' },
  { key: 'levels', tiers: [50, 250, 1_000, 5_000, 10_000], of: (s) => s.levels, fmt: 'num' },
  { key: 'events', tiers: [1, 3, 6, 12, 24], of: (s) => s.events, fmt: 'num' },
  { key: 'bigday', tiers: [1e6, 5e6, 10e6, 25e6, 50e6], of: (s) => s.bestDayXp, fmt: 'xp' },
  { key: 'streak', tiers: [7, 30, 60, 100, 200], of: (s) => s.longestStreak, fmt: 'num' },
  { key: 'newcomers', tiers: [1, 5, 15, 30, 60], of: (s) => s.newMembers, fmt: 'num' },
]

/** The clan's achievements with how far each has come: { key, fmt, value, tiers, level (0-5 tiers unlocked), next (the next goal or null) }. */
export function achievementsOf(stats) {
  return ACHIEVEMENTS.map((a) => {
    const value = Math.round(a.of(stats) || 0)
    const level = a.tiers.filter((t) => value >= t).length
    return { key: a.key, fmt: a.fmt, value, tiers: a.tiers, level, next: a.tiers[level] ?? null }
  })
}

const holder = (m) => ({ username: m.username, displayName: m.displayName })
// The first of `list` by `value` (biggest), ties to the name; null when nobody is above `min`. People in `skip` are passed over.
function leader(list, value, min = 0, skip = null) {
  let best = null
  for (const m of list) {
    if (skip && skip.has(m.displayName)) continue
    const v = value(m)
    if (!(v > min)) continue
    if (!best || v > best.v || (v === best.v && m.displayName.localeCompare(best.m.displayName) < 0)) best = { m, v }
  }
  return best
}

/**
 * The awards of the year: one for each thing someone did best, with who and how much. Awards nobody earned are left out.
 * members carry { xp, startXp, levels, skills, kills, clues, days: { active, streak, best, weekend }, joinedAt }.
 */
export function awardsOf(members, { year, wins = [], ninetyNinesBy = new Map() } = {}) {
  const out = []
  // The awards are meant to go round: a person who already has one is passed over for the next, unless nobody else earned it (a very small clan).
  const taken = new Set()
  const award = (key, list, value, min = 0, extraOf = null) => {
    const best = leader(list, value, min, taken) || leader(list, value, min)
    if (!best) return
    taken.add(best.m.displayName)
    out.push({ key, winner: { username: best.m.username || null, displayName: best.m.displayName }, value: Math.round(best.v), ...(extraOf ? { extra: extraOf(best.m) } : {}) })
  }
  const focus = (m) => {
    const top = Object.entries(m.skills || {}).sort((a, b) => b[1] - a[1])[0]
    return top && m.xp >= AWARD_MIN_XP ? { skill: top[0], share: (top[1] / m.xp) * 100 } : { skill: '', share: 0 }
  }
  award('mvp', members, (m) => m.xp)
  award('racer', wins.map((w) => ({ ...w, xp: 0 })), (w) => w.count)
  award('ninetynine', members, (m) => ninetyNinesBy.get(m.username) || 0)
  award('hunter', members, (m) => m.kills)
  award('clues', members, (m) => m.clues)
  award('streak', members, (m) => m.days?.streak || 0, 1)
  award('steady', members, (m) => m.days?.active || 0)
  award('bigday', members, (m) => m.days?.best?.xp || 0, 0, (m) => m.days.best.day)
  award('rising', members.filter((m) => m.startXp >= RISING_MIN_START_XP), (m) => (m.xp / m.startXp) * 100)
  award('levels', members, (m) => m.levels)
  award('allrounder', members, (m) => Object.values(m.skills || {}).filter((xp) => xp >= SKILL_COUNTS_AT).length, 3)
  award('specialist', members, (m) => focus(m).share, 0, (m) => focus(m).skill)
  award('weekend', members.filter((m) => m.xp >= AWARD_MIN_XP && (m.days?.active || 0) >= WEEKEND_MIN_DAYS), (m) => ((m.days.weekend || 0) / m.xp) * 100)
  award('rookie', members.filter((m) => m.joinedAt && String(m.joinedAt).slice(0, 4) === String(year)), (m) => m.xp)
  return out
}

/**
 * The year in numbers, or null when there is not enough to look back on.
 * input: { year, clan: { name, slug }, members: [{ displayName, username, joinedAt, xp, startXp, levels, skills, kills, clues, days }], days: [{ day, xp }],
 *          ninetyNines: [{ displayName, username, skill, at }], bosses: [{ name, kills, top }], competitions: [{ title, entrants, winners: [{ displayName, username, gain }] }],
 *          bingos: [{ title, leader: { name } }] }
 */
export function clanWrapped({ year, clan, members, days = [], ninetyNines = [], bosses = [], competitions = [], bingos = [] }) {
  if (!members || members.length < CLAN_WRAPPED_MIN_MEMBERS) return null
  const totalXp = members.reduce((n, m) => n + m.xp, 0)
  if (totalXp <= 0) return null

  const gainers = members.filter((m) => m.xp > 0)
  const ranked = [...gainers].sort(byXpThenName)
  const topSkillOf = (m) => Object.entries(m.skills || {}).sort((a, b) => b[1] - a[1])[0]?.[0] || null
  const topGainers = ranked.slice(0, TOP_GAINERS).map((m) => ({ username: m.username, displayName: m.displayName, xp: m.xp, skill: topSkillOf(m) }))

  // The skills the clan trained most, and who put the most into each one.
  const skillTotals = new Map()
  for (const m of members) {
    for (const [name, xp] of Object.entries(m.skills || {})) {
      const row = skillTotals.get(name) || { name, xp: 0, top: null }
      row.xp += xp
      if (!row.top || xp > row.top.xp) row.top = { displayName: m.displayName, username: m.username, xp }
      skillTotals.set(name, row)
    }
  }
  const skillXp = [...skillTotals.values()].reduce((n, s) => n + s.xp, 0) || 1
  const skills = [...skillTotals.values()]
    .sort((a, b) => b.xp - a.xp || a.name.localeCompare(b.name))
    .slice(0, TOP_SKILLS)
    .map((s) => ({ ...s, share: Math.round((s.xp / skillXp) * 100) }))

  const bestDay = [...days].sort((a, b) => b.xp - a.xp || a.day.localeCompare(b.day))[0]
  const months = monthsOf(days)
  const bestMonth = days.length ? [...months].sort((a, b) => b.xp - a.xp)[0] : null
  const weekdays = weekdaysOf(days)

  // Race wins by player, from each finished race's winners.
  const wins = new Map()
  for (const c of competitions) {
    for (const w of c.winners || []) {
      const row = wins.get(w.displayName) || { displayName: w.displayName, username: w.username || null, count: 0 }
      row.count++
      wins.set(w.displayName, row)
    }
  }
  const winners = [...wins.values()].sort((a, b) => b.count - a.count || a.displayName.localeCompare(b.displayName))

  const ninetyBy = new Map()
  for (const n of ninetyNines) ninetyBy.set(n.username, (ninetyBy.get(n.username) || 0) + 1)

  const yearStart = `${year}-01-01`
  const newMembers = members.filter((m) => m.joinedAt && String(m.joinedAt).slice(0, 4) === String(year) && String(m.joinedAt).slice(0, 10) >= yearStart).length

  const sums = {
    levels: members.reduce((n, m) => n + (m.levels || 0), 0),
    kills: members.reduce((n, m) => n + (m.kills || 0), 0),
    clues: members.reduce((n, m) => n + (m.clues || 0), 0),
    activeDays: members.reduce((n, m) => n + (m.days?.active || 0), 0),
    longestStreak: members.reduce((n, m) => Math.max(n, m.days?.streak || 0), 0),
  }
  const events = competitions.length + bingos.length

  return {
    year,
    clan: { name: clan.name, slug: clan.slug },
    memberCount: members.length,
    activeMembers: gainers.length,
    newMembers,
    totalXp,
    totals: { ...sums, ninetyNines: ninetyNines.length },
    identity: clanIdentity(skillTotals),
    topGainers,
    skills,
    busiestDay: bestDay && bestDay.xp > 0 ? { day: bestDay.day, xp: Math.round(bestDay.xp) } : null,
    busiestMonth: bestMonth && bestMonth.xp > 0 ? bestMonth : null,
    months,
    weekdays,
    calendar: calendarOf(days, year),
    awards: awardsOf(members, { year, wins: winners, ninetyNinesBy: ninetyBy }),
    achievements: achievementsOf({
      totalXp,
      memberCount: members.length,
      activeMembers: gainers.length,
      ninetyNines: ninetyNines.length,
      kills: sums.kills,
      clues: sums.clues,
      levels: sums.levels,
      events,
      bestDayXp: bestDay ? bestDay.xp : 0,
      longestStreak: sums.longestStreak,
      newMembers,
    }),
    ninetyNines: { count: ninetyNines.length, shown: ninetyNines.slice(0, NINETY_NINES_SHOWN) },
    bosses: bosses.slice(0, TOP_BOSSES),
    competitions: {
      count: competitions.length,
      winners: winners.slice(0, 3),
      list: competitions.slice(0, COMPETITIONS_SHOWN).map((c) => ({ title: c.title, entrants: c.entrants || 0, winner: c.winners?.[0]?.displayName || null, gain: c.winners?.[0]?.gain || 0 })),
    },
    bingos: { count: bingos.length, winners: bingos.filter((b) => b.leader).map((b) => ({ title: b.title, name: b.leader.name })).slice(0, 3) },
    // Everyone who gained, best first, so a member can find themselves: [username, display name, XP, days they gained, longest run, favourite skill].
    roster: ranked.slice(0, ROSTER_MAX).map((m) => [m.username, m.displayName, m.xp, m.days?.active || 0, m.days?.streak || 0, topSkillOf(m)]),
  }
}

/** One line for share text: what the clan did over the year. */
export function clanWrappedLine(w) {
  const xp = w.totalXp >= 1e9 ? `${(w.totalXp / 1e9).toFixed(2).replace(/\.?0+$/, '')}B` : w.totalXp >= 1e6 ? `${(w.totalXp / 1e6).toFixed(1).replace(/\.0$/, '')}M` : `${Math.round(w.totalXp / 1e3)}K`
  return `${w.clan.name} gained ${xp} XP in ${w.year}, with ${w.activeMembers} ${w.activeMembers === 1 ? 'member' : 'members'} on the move.`
}
