import { createHash } from 'node:crypto'

/*
 * What the Discover and Leaderboard pages download, cut from the one kept Discover payload so neither takes more than it shows:
 *  - hero: the few numbers and the top gainer the top of the page shows, small enough to arrive well before the player list;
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
    totalToday: total('h24'),
    totalWeek: total('week'),
    active: active('h24') ? { count: active('h24'), label: '24 hours' } : { count: active('week'), label: '7 days' },
    spotlight,
    topGainer: full.topGainer ?? null,
  }
}

export function discoverFeed(full) {
  const { generatedAt, trackedTotal, activity, olderActivity, recentlyTracked } = full
  return { generatedAt, trackedTotal, activity, olderActivity, recentlyTracked }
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
