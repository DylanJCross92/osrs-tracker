// The Visitors tab's summary: how many people came, how many came back, and what they did. Pure (no database), so it is easy to test.
// A person is an account, or a browser that is not signed in. Someone who only opened a page and left within seconds without clicking,
// scrolling or typing (see silentVisitor) is counted apart, never as a person.

import { bucketLabels, isHourly, statsHour } from './statsRange.js'
import { INTERACTION_EVENT, silentVisitor } from './journeys.js'
import { KIND_LABELS, PLAYER_KINDS, SOURCE_LABELS, playerOf } from './shareStats.js'

// Recorded events grouped into the things a visitor would say they did. An event can only be in the first group that takes it.
export const ACTION_GROUPS = [
  { key: 'share', label: 'Shared or copied something', test: (n) => /_share$|^plan_shared$|^plan_share_updated$|^share_card$|_link_copy$|_link_copied$|_share_copy$/.test(n) },
  { key: 'signup', label: 'Signed up', test: (n) => n === 'sign_up' },
  { key: 'claim', label: 'Started claiming a player', test: (n) => n === 'claim_started' },
  { key: 'added', label: 'Added a new player to track', test: (n) => n === 'player_added' },
  { key: 'search', label: 'Looked up a player', test: (n) => /^(player_search|player_search_result|search_suggestion_selected|tracker_search_pick)$/.test(n) },
  { key: 'profile', label: 'Dug into a profile (tabs, history, gains)', test: (n) => /^(profile_tab|profile_gain_period|profile_check_history|profile_table_toggle|profile_refresh|day_recap_open)$/.test(n) },
  { key: 'plan', label: 'Built or changed a plan', test: (n) => /^(planner_(build|goal_added|plan_saved|new_plan|plan_start|template_used|smart_used|route_picked|method_changed|custom_started|recommended_used|smart_order_used)|smart_planner_(start|plan_viewed)|profile_plan_use|shared_plan_used)$/.test(n) },
  { key: 'calc', label: 'Used a calculator', test: (n) => /^(calc_(lookup|strategy|method_filter|method_preset|add_to_planner)|quick_planner_(goal|route))$/.test(n) },
  { key: 'prices', label: 'Looked into item prices', test: (n) => /^(item_view|item_modal_open|item_range|items_item_click|items_search|items_period|ge_watch)$/.test(n) },
  { key: 'quests', label: 'Used the quest and diary tracker', test: (n) => /^(quest_tracker_|diary_tracker_|tracker_(preset_applied|chip_toggled|suggestion_done|plan_levels))/.test(n) },
  { key: 'compare', label: 'Compared or challenged players', test: (n) => /^(compare_(submit|open|suggestion_selected)|challenge_open)$/.test(n) },
  { key: 'social', label: 'Followed or congratulated someone', test: (n) => /^(follow|congratulate|campfire_follow)$/.test(n) },
  { key: 'campfires', label: 'Joined in at the campfires', test: (n) => /^campfire_(pick|name|warm|say)$/.test(n) },
  { key: 'clans', label: 'Used clans or competitions', test: (n) => /^(clan_(create|join_request|member_add|request_answer)|competition_create)$/.test(n) },
  { key: 'wrapped', label: 'Watched a Wrapped', test: (n) => n === 'wrapped_view' },
  { key: 'clan_wrapped', label: 'Opened a Clan Wrapped', test: (n) => /^clan_wrapped_(view|preview)$/.test(n) },
  { key: 'themes', label: 'Tried or changed a profile theme', test: (n) => /^(theme_try|theme_try_open|theme_try_claim|profile_theme|profile_theme_open)$/.test(n) },
]
export const actionGroup = (name) => ACTION_GROUPS.find((g) => g.test(name))?.key || null

const DAY_MS = 86_400_000
const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10)
/** The Monday of the week a YYYY-MM-DD day is in. */
export const weekStart = (day) => addDays(day, -((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7))

export const COHORT_WEEKS = 6
const WEEKS_AFTER = 4

/** The first day the summary needs rows from: the range, the same length before it (to compare), and the weeks of the come-back table. */
export function audienceStart(days, today) {
  const compare = addDays(today, -(days * 2 - 1))
  const weeks = addDays(weekStart(today), -7 * (COHORT_WEEKS - 1))
  return compare < weeks ? compare : weeks
}

const pct = (n, of) => (of ? Math.round((n / of) * 100) : 0)

const decoded = (v) => {
  try {
    return decodeURIComponent(v)
  } catch {
    return v
  }
}

/** The player whose page or shared link a first visit opened: { player (lower case), via } or null. */
export function landingPlayer({ path = '', linkKind = '', linkItem = '' } = {}) {
  if (PLAYER_KINDS.includes(linkKind) && linkItem) return { player: playerOf(linkKind, linkItem).toLowerCase(), via: KIND_LABELS[linkKind] }
  const p = String(path || '')
  const m = /^\/(player|challenge)\/([^/?#]+)(\/[^?#]*)?/i.exec(p)
  if (m) {
    const rest = String(m[3] || '').toLowerCase()
    const via = m[1].toLowerCase() === 'challenge' ? 'Challenge' : rest.startsWith('/wrapped') ? 'Wrapped' : rest.startsWith('/card') ? 'Weekly card' : rest.startsWith('/records') ? 'Record' : rest.startsWith('/goals') ? 'Goal' : rest.startsWith('/level-99') ? KIND_LABELS.level99 : rest.startsWith('/milestone') ? KIND_LABELS.milestone : rest.startsWith('/top-gainer') ? KIND_LABELS.top_gainer : 'Profile page'
    return { player: decoded(m[2]).toLowerCase(), via }
  }
  const fire = /^\/campfires\/[^?#]*\?(?:[^#]*&)?player=([^&#]+)/i.exec(p)
  return fire ? { player: decoded(fire[1].replace(/\+/g, ' ')).toLowerCase(), via: KIND_LABELS.campfire } : null
}

/** Who most likely sent someone through a shared link: the last other person to share that player's thing before they arrived. */
function sharerOf(landing, pk, shares) {
  if (!landing.linkKind || !landing.linkItem) return null
  const player = playerOf(landing.linkKind, landing.linkItem).toLowerCase()
  if (!player) return null
  let best = null
  for (const s of shares) {
    if (s.pk === pk || s.kind !== landing.linkKind || playerOf(s.kind, s.item || '').toLowerCase() !== player || new Date(s.at) > new Date(landing.at)) continue
    if (!best || new Date(s.at) > new Date(best.at)) best = s
  }
  return best?.pk || null
}

/**
 * Where new people came from, whose links and pages brought them, and who shared those links. `fresh` are the new people. `accounts` are
 * the accounts made in the range, so a source can also say how many of its people signed up and how many of those claimed a player.
 */
function origins(fresh, landings, shares, today, accounts) {
  const made = new Map(accounts.map((a) => [`a:${a.id}`, a]))
  // In the 24 hour view a first visit is an hour, so compare the day it fell on.
  const before = (p) => p.firstDay.slice(0, 10) < today
  const first = new Map(landings.map((l) => [l.pk, l]))
  const sources = new Map()
  const sites = new Map()
  const players = new Map()
  const sharers = new Map()
  let unknown = 0
  const tally = (map, key, init, p) => {
    const line = map.get(key) || { ...init, people: 0, back: 0, of: 0 }
    line.people++
    if (before(p)) {
      line.of++
      if (p.daysEver >= 2) line.back++
    }
    map.set(key, line)
    return line
  }
  for (const p of fresh) {
    const l = first.get(p.pk)
    if (!l) continue
    if (l.source && SOURCE_LABELS[l.source]) {
      const from = tally(sources, l.source, { source: l.source, label: SOURCE_LABELS[l.source], signups: 0, claimed: 0 }, p)
      const account = made.get(p.pk)
      if (account) {
        from.signups++
        if (account.claimed) from.claimed++
      }
      if (l.site) tally(sites, l.site, { site: l.site }, p)
    } else unknown++
    const hit = landingPlayer(l)
    if (!hit) continue
    const line = tally(players, hit.player, { player: hit.player, via: new Map(), from: new Map(), sharers: new Map() }, p)
    line.via.set(hit.via, (line.via.get(hit.via) || 0) + 1)
    if (l.source && SOURCE_LABELS[l.source]) line.from.set(SOURCE_LABELS[l.source], (line.from.get(SOURCE_LABELS[l.source]) || 0) + 1)
    const who = sharerOf(l, p.pk, shares)
    if (who) {
      line.sharers.set(who, (line.sharers.get(who) || 0) + 1)
      tally(sharers, who, { key: who }, p)
    }
  }
  const byPeople = (a, b) => b.people - a.people || b.back - a.back
  const names = (map) => [...map].sort((a, b) => b[1] - a[1]).map(([name]) => name)
  return {
    unknown,
    sources: [...sources.values()].sort(byPeople),
    sites: [...sites.values()].sort(byPeople).slice(0, 10),
    players: [...players.values()]
      .sort(byPeople)
      .slice(0, 15)
      .map((l) => ({ ...l, via: names(l.via), from: names(l.from), sharers: names(l.sharers).slice(0, 3).map((key) => ({ key })) })),
    sharers: [...sharers.values()].sort(byPeople).slice(0, 10),
  }
}

/** rows: [{ pk, day, pages, interacted, first, last, firstDay, daysEver }], one per person and day -> Map(pk -> person). */
function people(rows, shipAt) {
  const map = new Map()
  for (const r of rows) {
    let p = map.get(r.pk)
    if (!p) {
      p = { pk: r.pk, signedIn: r.pk.startsWith('a:'), firstDay: r.firstDay, daysEver: Number(r.daysEver) || 1, days: new Map(), interacted: false, first: r.first, last: r.last }
      map.set(r.pk, p)
    }
    p.days.set(r.day, Number(r.pages) || 0)
    p.interacted ||= Boolean(r.interacted)
    if (new Date(r.first) < new Date(p.first)) p.first = r.first
    if (new Date(r.last) > new Date(p.last)) p.last = r.last
  }
  for (const p of map.values()) p.silent = p.daysEver === 1 && silentVisitor({ interacted: p.interacted, first: p.first, last: p.last, shipAt, kind: p.signedIn ? 'account' : 'visitor' })
  return map
}

/**
 * rows: see people(). whatRows: [{ pk, name, area, n }] within the range ('spa_page_view' rows carry the part of the site). landings:
 * [{ pk, area, path, at, source, site, linkKind, linkItem }], each person's first page in the range (the last five only on visits
 * recorded since sources were kept). shares: [{ pk, kind, item, at }]. accounts: [{ id, claimed }], made within the range. since: the first
 * day anything was recorded.
 */
export function summarizeAudience({ rows, whatRows = [], landings = [], shares = [], accounts = [], days, today, since = null, shipAt = null, untrackedViews = 0 }) {
  const all = people(rows, shipAt)
  const hourly = isHourly(days)
  const dates = bucketLabels(days, today)
  const from = dates[0]
  const to = dates[dates.length - 1]
  // Where the same length of time just before begins.
  const before = hourly ? statsHour(Date.now() - 47 * 3_600_000) : addDays(from, -days)
  const inRange = (p) => [...p.days.keys()].some((d) => d >= from && d <= to)
  const present = [...all.values()].filter(inRange)
  const real = present.filter((p) => !p.silent)
  const realKeys = new Set(real.map((p) => p.pk))
  const fresh = real.filter((p) => p.firstDay >= from)
  // Someone who first came today has had no chance to come back yet.
  const eligible = real.filter((p) => p.firstDay.slice(0, 10) < today)
  const freshEligible = fresh.filter((p) => p.firstDay.slice(0, 10) < today)
  const returned = (p) => p.daysEver >= 2

  const daily = dates.map((day) => {
    const there = real.filter((p) => p.days.has(day))
    const first = there.filter((p) => p.firstDay === day).length
    return { day, people: there.length, fresh: first, returning: there.length - first }
  })
  const counted = daily.filter((d) => !since || d.day >= since)
  // Compared with the same length just before, only when the records go back that far.
  const covered = since && since <= before.slice(0, 10)
  const previous = covered ? [...all.values()].filter((p) => !p.silent && [...p.days.keys()].some((d) => d >= before && d < from)).length : null

  const daysIn = (p) => [...p.days.keys()].filter((d) => d >= from && d <= to).length
  const pagesIn = (p) => [...p.days].reduce((sum, [d, n]) => (d >= from && d <= to ? sum + n : sum), 0)
  const buckets = (list, value) => list.map(([key, label, min, max]) => ({ key, label, n: real.filter((p) => value(p) >= min && value(p) <= max).length }))
  // How many days each came, and who was back in later weeks, say nothing about 24 hours.
  const frequency = hourly ? [] : buckets([['one', 'One day', 0, 1], ['two', '2 days', 2, 2], ['few', '3 to 7 days', 3, 7], ['many', '8 days or more', 8, Infinity]], daysIn)
  const depth = buckets([['one', '1 page', 0, 1], ['few', '2 or 3 pages', 2, 3], ['some', '4 to 9 pages', 4, 9], ['many', '10 pages or more', 10, Infinity]], pagesIn)

  const thisWeek = weekStart(today)
  const cohorts = []
  for (let w = hourly ? 0 : COHORT_WEEKS - 1; w >= 1; w--) {
    const week = addDays(thisWeek, -7 * w)
    const members = [...all.values()].filter((p) => !p.silent && p.firstDay >= week && p.firstDay <= addDays(week, 6))
    if (!members.length) continue
    const after = Array.from({ length: WEEKS_AFTER }, (_, i) => {
      const start = addDays(week, 7 * (i + 1))
      if (start > today) return null
      const end = addDays(start, 6)
      const n = members.filter((p) => [...p.days.keys()].some((d) => d >= start && d <= end)).length
      return { n, pct: pct(n, members.length), soFar: end >= today }
    })
    cohorts.push({ week, size: members.length, after })
  }

  const areaPeople = new Map()
  const didBy = new Map(ACTION_GROUPS.map((g) => [g.key, new Set()]))
  for (const r of whatRows) {
    if (!realKeys.has(r.pk) || r.name === INTERACTION_EVENT) continue
    if (r.name === 'spa_page_view') {
      const key = r.area || 'home'
      const a = areaPeople.get(key) || { area: key, who: new Set(), views: 0 }
      a.who.add(r.pk)
      a.views += Number(r.n) || 0
      areaPeople.set(key, a)
    } else {
      const g = actionGroup(r.name)
      if (g) didBy.get(g).add(r.pk)
    }
  }
  const areas = [...areaPeople.values()].map((a) => ({ area: a.area, people: a.who.size, views: a.views })).sort((a, b) => b.people - a.people || b.views - a.views)
  const actions = ACTION_GROUPS.map(({ key, label }) => {
    const who = didBy.get(key)
    const newcomers = freshEligible.filter((p) => who.has(p.pk))
    return { key, label, people: who.size, newPeople: newcomers.length, newBack: newcomers.filter(returned).length }
  })
    .filter((a) => a.people)
    .sort((a, b) => b.people - a.people)

  const starts = new Map()
  const landed = new Map(landings.map((l) => [l.pk, l.area || 'home']))
  for (const p of freshEligible) {
    const area = landed.get(p.pk)
    if (!area) continue
    const s = starts.get(area) || { area, people: 0, back: 0 }
    s.people++
    if (returned(p)) s.back++
    starts.set(area, s)
  }

  return {
    days,
    since,
    totals: {
      people: real.length,
      previous,
      perDay: counted.length ? Math.round(counted.reduce((s, d) => s + d.people, 0) / counted.length) : 0,
      today: daily[daily.length - 1]?.people || 0,
      signedIn: real.filter((p) => p.signedIn).length,
      fresh: fresh.length,
      cameBack: { n: eligible.filter(returned).length, of: eligible.length },
      newCameBack: { n: freshEligible.filter(returned).length, of: freshEligible.length },
      silent: present.length - real.length,
      untrackedViews: Number(untrackedViews) || 0,
    },
    daily,
    frequency,
    depth,
    cohorts,
    areas,
    actions,
    landings: [...starts.values()].sort((a, b) => b.people - a.people),
    origins: origins(fresh, landings, shares, today, accounts),
  }
}
