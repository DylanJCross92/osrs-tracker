import { createHash } from 'node:crypto'

/*
 * What the Discover and Leaderboard pages download, cut from the one kept Discover payload so neither takes more than it shows:
 *  - hero: the few numbers and the top gainer the top of the page shows, small enough to arrive well before the player list;
 *  - slim: everyone's name and overall numbers, without per-skill figures;
 *  - feed: the live activity, which is all an open Discover page asks for again every 30 seconds;
 *  - one skill: everyone's level, XP and gains in it, asked for when a skill is looked at.
 */
const PERIODS = ['h24', 'day', 'week', 'month']

export function slimDiscover(full) {
  const players = full.players || []
  // The hero card also lists the leader's top skills; only whoever leads a period needs them.
  const best = Object.fromEntries(PERIODS.map((k) => [k, Math.max(0, ...players.map((p) => p.gains?.[k]?.xp || 0))]))
  const weekBySkill = new Map()
  const slim = players.map((p) => {
    for (const [skill, xp] of Object.entries(p.skillGains?.week || {})) weekBySkill.set(skill, (weekBySkill.get(skill) || 0) + xp)
    const gains = {}
    for (const k of PERIODS) {
      const g = p.gains?.[k]
      if (!(g?.xp > 0)) continue
      gains[k] = { xp: g.xp, topSkill: g.topSkill, topSkillXp: g.topSkillXp, ...(g.xp === best[k] ? { topSkills: g.topSkills } : {}) }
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
  return { ...full, players: slim, topSkillWeek }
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
