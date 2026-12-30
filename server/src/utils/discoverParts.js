import { createHash } from 'node:crypto'

/*
 * What the Discover and Leaderboard pages download, cut from the one kept Discover payload so neither takes more than it shows:
 *  - hero: the few numbers and the top gainer the top of the page shows, small enough to arrive well before the player list;
 *  - top and card: everything above Discover's champions (the figures, faces and latest activity, and one player's rank), a few KB in all so
 *    it is on screen long before the player list;
 *  - slim: everyone's name and overall numbers, without per-skill figures;
 *  - feed: the live activity, which is all an open Discover page asks for again every 30 seconds;
 *  - one skill: everyone's level, XP and gains in it, asked for when a skill is looked at.
 */
const PERIODS = ['h24', 'day', 'week', 'month']
// The periods the page's champions, skill champions and rank card can show.
const BOARD_PERIODS = ['day', 'week', 'month']
// How many places at the top of a board are shown with their skill icons.
const PODIUM = 3

const normName = (s) => String(s ?? '').toLowerCase().replace(/[\s_-]+/g, ' ').trim()

/** The best gainer in each skill, per period: { day: [[skill, playerId, xp]], week, month }, biggest gain first. */
export function skillChampions(players) {
  return Object.fromEntries(
    BOARD_PERIODS.map((k) => {
      const top = new Map()
      for (const p of players) {
        for (const [skill, xp] of Object.entries(p.skillGains?.[k] || {})) {
          if (skill !== 'Overall' && xp > (top.get(skill)?.[2] || 0)) top.set(skill, [skill, p.id, xp])
        }
      }
      return [k, [...top.values()].sort((a, b) => b[2] - a[2])]
    }),
  )
}

/**
 * Where one player stands in the skill they rank best in, per period: { found, username, best: { day: { skill, rank, of, xp } | null, ... } }.
 * Ranked among everyone tracked who gained XP in that skill. (Their overall rank the page works out from the players it already has.)
 */
export function discoverRank(full, name) {
  const players = full.players || []
  const key = normName(name)
  const me = key ? players.find((p) => normName(p.username) === key || normName(p.displayName) === key) : null
  if (!me) return { found: false }
  const best = {}
  for (const k of BOARD_PERIODS) {
    let top = null
    for (const [skill, xp] of Object.entries(me.skillGains?.[k] || {})) {
      if (skill === 'Overall' || !(xp > 0)) continue
      let ahead = 0
      let of = 0
      for (const p of players) {
        const theirs = p.skillGains?.[k]?.[skill] || 0
        if (theirs > 0) of++
        if (theirs > xp) ahead++
      }
      const row = { skill, rank: ahead + 1, of, xp }
      // Two skills at the same place: the one with more people in it says more.
      if (!top || row.rank < top.rank || (row.rank === top.rank && row.of > top.of)) top = row
    }
    best[k] = top
  }
  return { found: true, username: me.username, best }
}

export function slimDiscover(full) {
  const players = full.players || []
  // The champions' cards list their top skills; only the top few of a period need them.
  const cut = Object.fromEntries(PERIODS.map((k) => [k, players.map((p) => p.gains?.[k]?.xp || 0).sort((a, b) => b - a)[PODIUM - 1] || 0]))
  const weekBySkill = new Map()
  const slim = players.map((p) => {
    for (const [skill, xp] of Object.entries(p.skillGains?.week || {})) weekBySkill.set(skill, (weekBySkill.get(skill) || 0) + xp)
    const gains = {}
    for (const k of PERIODS) {
      const g = p.gains?.[k]
      if (!(g?.xp > 0)) continue
      gains[k] = { xp: g.xp, topSkill: g.topSkill, topSkillXp: g.topSkillXp, ...(g.xp >= cut[k] ? { topSkills: g.topSkills } : {}) }
    }
    return {
      id: p.id,
      username: p.username,
      displayName: p.displayName,
      mode: p.mode,
      badge: p.badge,
      claimed: p.claimed,
      // Left out when it is the usual thing, which it is for most.
      ...(p.accountType && p.accountType !== 'regular' ? { accountType: p.accountType } : {}),
      ...(p.build && p.build !== 'main' ? { build: p.build } : {}),
      ...(p.freeToPlay ? { freeToPlay: true } : {}),
      overallLevel: p.overallLevel,
      combatLevel: p.combatLevel,
      overallXp: p.overallXp,
      gains,
    }
  })
  // The skill with the most XP this week, where "Explore by skill" starts.
  const topSkillWeek = [...weekBySkill].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null
  return { ...full, players: slim, topSkillWeek, skillChampions: skillChampions(players) }
}

/** The slim players together with the busiest skill's figures, so a page that starts on that skill needs no second request. */
export function slimWithTop(full) {
  const slim = slimDiscover(full)
  return slim.topSkillWeek ? { ...slim, topSkill: discoverSkill(full, slim.topSkillWeek) } : slim
}

/** What the top of Discover shows: how many were active, the XP they gained, and the top gainer with their record. */
export function discoverHero(full) {
  const players = full.players || []
  const gained = (p, k) => p.gains?.[k]?.xp || 0
  const total = (k) => players.reduce((s, p) => s + Math.max(gained(p, k), 0), 0)
  const active = (k) => players.filter((p) => gained(p, k) > 0).length
  // The top gainer over the last 24 hours, or over a longer stretch on a quiet day.
  let spotlight = null
  for (const period of ['h24', 'week', 'month']) {
    let top = null
    for (const p of players) if (gained(p, period) > (top ? gained(top, period) : 0)) top = p
    if (!top) continue
    const g = top.gains[period]
    spotlight = {
      period,
      xp: g.xp,
      topSkills: g.topSkills || [],
      p: { username: top.username, displayName: top.displayName, badge: top.badge, claimed: top.claimed, combatLevel: top.combatLevel },
    }
    break
  }
  return {
    generatedAt: full.generatedAt,
    trackedTotal: full.trackedTotal,
    trackedToday: full.trackedToday,
    totalToday: total('h24'),
    totalWeek: total('week'),
    active: active('h24') ? { count: active('h24'), label: '24 hours' } : { count: active('week'), label: '7 days' },
    spotlight,
    topGainer: full.topGainer ?? null,
  }
}

// How far back the "Just happened" line can reach: it shows three players' newest, so a busy player does not leave it short.
const TOP_EVENTS = 30

/** Discover's header: the figures, the faces of the biggest gainers and the newest activity. */
export function discoverTop(full) {
  const players = full.players || []
  const { generatedAt, trackedTotal, trackedToday, totalToday, totalWeek, active, topGainer } = discoverHero(full)
  const key = players.some((p) => p.gains?.h24?.xp > 0) ? 'h24' : 'week'
  const faces = players
    .filter((p) => p.gains?.[key]?.xp > 0)
    .sort((a, b) => b.gains[key].xp - a.gains[key].xp)
    .slice(0, 5)
    .map((p) => ({ id: p.id, username: p.username, displayName: p.displayName }))
  // Nobody has gained anything yet today: the page starts on the 7-day view instead of an empty board.
  const quietDay = !players.some((p) => p.gains?.day?.xp > 0)
  return { generatedAt, trackedTotal, trackedToday, totalToday, totalWeek, active, topGainer, faces, quietDay, activity: (full.activity || []).slice(0, TOP_EVENTS) }
}

// The places worth aiming for, the highest first. The top three have none, only how far first place is (`crownGap`, 0 for the leader).
const GOALS = [
  { place: 100, from: 101, say: 'puts you in the top 100' },
  { place: 10, from: 11, say: 'gets you into the top 10' },
  { place: 3, from: 4, say: 'puts you in the top three' },
]

function standing(players, me, period) {
  const gained = (p) => p.gains?.[period]?.xp || 0
  const xp = gained(me)
  if (!(xp > 0)) return null
  const list = players.filter((p) => gained(p) > 0).sort((a, b) => gained(b) - gained(a) || (b.overallXp || 0) - (a.overallXp || 0))
  const rank = list.findIndex((p) => p.id === me.id) + 1
  const target = rank <= 3 ? null : GOALS.find((g) => rank >= g.from)
  const mark = target ? gained(list[target.place - 1]) : 0
  return {
    rank,
    of: list.length,
    xp,
    goal: target ? { need: mark - xp + 1, pct: Math.min(100, Math.round((xp / mark) * 100)), say: target.say } : null,
    crownGap: rank === 1 ? 0 : gained(list[0]) - xp + 1,
  }
}

/** One player's rank card: where they stand overall and in their best skill, per period. */
export function discoverCard(full, name) {
  const players = full.players || []
  const { found, best } = discoverRank(full, name)
  if (!found) return { found: false }
  const key = normName(name)
  const me = players.find((p) => normName(p.username) === key || normName(p.displayName) === key)
  return {
    found: true,
    username: me.username,
    displayName: me.displayName,
    claimed: !!me.claimed,
    standing: Object.fromEntries(BOARD_PERIODS.map((k) => [k, standing(players, me, k)])),
    best,
  }
}

export function discoverFeed(full) {
  const { generatedAt, trackedTotal, trackedToday, activity, olderActivity, recentlyTracked } = full
  return { generatedAt, trackedTotal, trackedToday, activity, olderActivity, recentlyTracked }
}

/** Everyone in one skill: { skill, players: { id: [level, xp, gained in 24h, today, 7 days, 30 days] } }. */
export function discoverSkill(full, skill) {
  const players = {}
  for (const p of full.players || []) {
    const now = p.skillLevels?.[skill]
    if (!now) continue
    players[p.id] = [now.level, now.xp, ...PERIODS.map((k) => p.skillGains?.[k]?.[skill] || 0)]
  }
  return { generatedAt: full.generatedAt, skill, players }
}

// The copy last made by withTrackedCounts: the same object for as long as nothing changed, so the parts worked out from it (partBody, below) are kept too.
let counted = null

/** The payload with the player count and today's new players ({ n, today }) set to these figures. Returns the payload itself when they already match. */
export function withTrackedCounts(full, { n, today }) {
  if (full.trackedTotal === n && full.trackedToday === today) return full
  if (!counted || counted.of !== full || counted.n !== n || counted.today !== today) {
    counted = { of: full, n, today, value: { ...full, trackedTotal: n, trackedToday: today } }
  }
  return counted.value
}

const made = new WeakMap() // payload -> Map(part -> { json, etag })

/** A part of this payload as JSON with its ETag, worked out once however many ask. */
export function partBody(full, key, make) {
  let parts = made.get(full)
  if (!parts) made.set(full, (parts = new Map()))
  let body = parts.get(key)
  if (!body) {
    const json = JSON.stringify(make(full))
    parts.set(key, (body = { json, etag: `W/"${createHash('sha1').update(json).digest('base64url')}"` }))
  }
  return body
}
