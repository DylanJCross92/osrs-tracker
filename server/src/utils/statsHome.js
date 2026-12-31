// The numbers on the statistics page's front: who is here, what each visitor did, which features are used and bring people back, and who
// shares. Pure (no database), so it is easy to test. A person is an account, or a browser that is not signed in; a browser that only opened
// a page and left at once is not counted (see silentVisitor).

import { actionGroup, ACTION_GROUPS } from './audience.js'
import { addDays } from './dates.js'
import { INTERACTION_EVENT, silentVisitor } from './journeys.js'
import { KIND_LABELS, SOURCE_LABELS } from './shareStats.js'

// Every event that is somebody sharing a link or image, and what was shared (the same list as src/utils/shareEvents.js; a test keeps them alike).
export const SHARE_EVENT_KINDS = {
  share_card: 'weekly_card',
  challenge_share: 'challenge',
  record_share: 'record',
  goal_share: 'goal',
  plan_share: 'plan',
  clan_share: 'clan',
  wrapped_share: 'wrapped',
  clan_wrapped_share: 'clan_wrapped',
  campfire_share: 'campfire',
  level_99_share: 'level99',
  milestone_share: 'milestone',
  top_gainer_share: 'top_gainer',
  competition_share: 'competition',
  pace_share: 'pace',
  route_share: 'route',
  twin_share: 'twin',
  invite_share: 'invite',
  calc_share: 'calculator',
  compare_share_copy: 'compare',
  shared_plan_link_copied: 'plan',
}

// What the site offers, as the owner would name it: the pages that belong to it and the kinds of thing done in it (see ACTION_GROUPS).
export const FEATURES = [
  { key: 'profiles', label: 'Player profiles', areas: ['player'], actions: ['profile'] },
  { key: 'lookup', label: 'Looking up and adding players', areas: [], actions: ['search', 'added'] },
  { key: 'planner', label: 'Account Planner', areas: ['planner', 'plan'], actions: ['plan'] },
  { key: 'calculators', label: 'Skill calculators', areas: ['calculators'], actions: ['calc'] },
  { key: 'training', label: 'Training methods and guides', areas: ['methods', 'plans', 'guides', 'osrs-xp-table'], actions: [] },
  { key: 'prices', label: 'GE prices', areas: ['items'], actions: ['prices'] },
  { key: 'quests', label: 'Quest and diary tracker', areas: ['quests'], actions: ['quests'] },
  { key: 'discover', label: 'Discover and leaderboards', areas: ['discover', 'leaderboard'], actions: [] },
  { key: 'campfires', label: 'Campfires', areas: ['campfires'], actions: ['campfires'] },
  { key: 'clans', label: 'Clans and competitions', areas: ['clans', 'competitions', 'join'], actions: ['clans'] },
  { key: 'compare', label: 'Compare and challenges', areas: ['compare', 'challenge'], actions: ['compare'] },
  { key: 'social', label: 'Following and congratulating', areas: [], actions: ['social'] },
  { key: 'wrapped', label: 'Wrapped', areas: [], actions: ['wrapped'] },
  { key: 'clan_wrapped', label: 'Clan Wrapped', areas: [], actions: ['clan_wrapped'] },
  { key: 'themes', label: 'Profile themes', areas: [], actions: ['themes'] },
  { key: 'sharing', label: 'Sharing', areas: [], actions: ['share'] },
]
/** The features one recorded step belongs to. `area` is the part of the site, for a page view. */
export function featuresOf(name, area = '') {
  if (name === 'spa_page_view') return FEATURES.filter((f) => f.areas.includes(area)).map((f) => f.key)
  const group = actionGroup(name)
  return group ? FEATURES.filter((f) => f.actions.includes(group)).map((f) => f.key) : []
}

/** Fewer first visits than this and the share who came back says nothing yet. */
export const ENOUGH_TO_SAY = 10
export const CHART_DAYS = 14
const pct = (n, of) => (of ? Math.round((n / of) * 100) : 0)

const isSilent = (p, shipAt) => Number(p.days) === 1 && silentVisitor({ interacted: p.interacted, first: p.first, last: p.last, shipAt, kind: p.pk.startsWith('a:') ? 'account' : 'visitor' })

/**
 * people: one row for everyone ever recorded, [{ pk, firstDay, days, interacted, first, last }] (days: how many different days they came).
 * uses: [{ pk, name, area, lastDay, onFirstDay }]. recent: [{ pk, day, byNow }] for the last CHART_DAYS days (byNow: they were there on that
 * day at or before this time of day).
 */
export function summarizeHome({ people = [], uses = [], recent = [], today, now = Date.now(), shipAt = null }) {
  const all = new Map(people.map((p) => [p.pk, p]))
  const real = new Map(people.filter((p) => !isSilent(p, shipAt)).map((p) => [p.pk, p]))
  const on = new Map()
  for (const r of recent) {
    if (!on.has(r.day)) on.set(r.day, new Map())
    on.get(r.day).set(r.pk, r.byNow !== false)
  }
  const daysFrom = (back, length) => Array.from({ length }, (_, i) => addDays(today, -(back + i)))
  // `days` run newest first. `cut` is a day counted only as far as now, so that an earlier stretch is compared like for like with one that ends
  // today. "Returning" is someone who had been here before the stretch, or came on two of its days: nothing after it counts, or an older
  // stretch would look better than it was at the time.
  const period = (days, cut) => {
    const seen = new Map()
    for (const day of days) for (const [pk, byNow] of on.get(day) || []) if (day !== cut || byNow) seen.set(pk, (seen.get(pk) || 0) + 1)
    const counted = [...seen.keys()].filter((k) => real.has(k))
    const returning = counted.filter((k) => real.get(k).firstDay < days.at(-1) || seen.get(k) > 1).length
    return { people: counted.length, returning, fresh: counted.length - returning, signedIn: counted.filter((k) => k.startsWith('a:')).length, leftAtOnce: seen.size - counted.length }
  }

  const daily = daysFrom(0, CHART_DAYS)
    .reverse()
    .map((day) => {
      const there = [...(on.get(day)?.keys() || [])].filter((k) => real.has(k))
      // On a past day, returning means they had been before that day.
      const returning = there.filter((k) => real.get(k).firstDay < day).length
      return { day, people: there.length, returning }
    })

  const weekFrom = addDays(today, -6)
  const used = new Map(FEATURES.map((f) => [f.key, { today: new Set(), week: new Set(), all: new Set(), first: new Set() }]))
  for (const u of uses) {
    if (!real.has(u.pk)) continue
    for (const key of featuresOf(u.name, u.area)) {
      const f = used.get(key)
      f.all.add(u.pk)
      if (u.lastDay >= weekFrom) f.week.add(u.pk)
      if (u.lastDay === today) f.today.add(u.pk)
      if (u.onFirstDay) f.first.add(u.pk)
    }
  }
  // Coming back, for everyone who has had the chance to (their first day is over).
  const cameBack = (keys) => {
    const eligible = keys.filter((k) => real.get(k).firstDay < today)
    const back = eligible.filter((k) => Number(real.get(k).days) > 1).length
    return { of: eligible.length, back, pct: pct(back, eligible.length) }
  }
  const retention = cameBack([...real.keys()])
  const features = FEATURES.map(({ key, label }) => {
    const f = used.get(key)
    const after = cameBack([...f.first])
    return { key, label, today: f.today.size, week: f.week.size, all: f.all.size, ...after, enough: after.of >= ENOUGH_TO_SAY }
  })
    .filter((f) => f.all)
    .sort((a, b) => b.week - a.week || b.all - a.all)

  return {
    everyone: real.size,
    scanners: all.size - real.size,
    today: period([today]),
    yesterday: period([addDays(today, -1)]),
    week: period(daysFrom(0, 7)),
    yesterdayByNow: period([addDays(today, -1)], addDays(today, -1)),
    weekBeforeByNow: period(daysFrom(7, 7), addDays(today, -7)),
    daily,
    features,
    retention,
  }
}

/** The most recently done kind of thing: { key, label, about, at }, or null when they only looked around. */
function latestAction(did, order) {
  const newest = [...did].sort((x, y) => new Date(y[1].last) - new Date(x[1].last) || order.get(x[0]) - order.get(y[0]))[0]
  if (!newest) return null
  const [key, d] = newest
  return { key, label: ACTION_GROUPS.find((g) => g.key === key).label, about: [...d.about].slice(0, 3), at: new Date(d.last).toISOString() }
}

/**
 * One line per visitor: what they looked at and what they did (over everything kept about them, however long ago). rows: [{ pk, name, area, about, n, first, last }] within the time shown;
 * history: [{ pk, days, firstDay }] over everything kept; arrivals: [{ pk, source, referrer, tag, linkKind, linkItem }] (their first arrival in that
 * time that came from somewhere, or their first direct one); dwell: [{ pk, area, secs }] how long each stayed in each part of the site (until their next step, at most a few minutes a page). Newest first. Browsers that only opened a page and left are counted in `scanners` rather than listed (unless keepSilent).
 */
export function summarizeVisitors({ rows = [], history = [], arrivals = [], dwell = [], today, shipAt = null, keepSilent = false, limit = 150 }) {
  const past = new Map(history.map((h) => [h.pk, h]))
  const came = new Map(arrivals.map((a) => [a.pk, a]))
  const stayed = new Map()
  for (const d of dwell) {
    const secs = Number(d.secs) || 0
    if (secs <= 0) continue
    const list = stayed.get(d.pk) || []
    list.push({ area: d.area || 'home', secs })
    stayed.set(d.pk, list)
  }
  const map = new Map()
  for (const r of rows) {
    let v = map.get(r.pk)
    if (!v) {
      v = { pk: r.pk, events: 0, pages: 0, interacted: false, first: r.first, last: r.last, areas: new Map(), areaLast: new Map(), did: new Map(), other: 0 }
      map.set(r.pk, v)
    }
    if (new Date(r.first) < new Date(v.first)) v.first = r.first
    if (new Date(r.last) > new Date(v.last)) v.last = r.last
    const n = Number(r.n) || 0
    if (r.name === INTERACTION_EVENT) {
      v.interacted = true
      continue
    }
    v.events += n
    if (r.name === 'spa_page_view') {
      v.pages += n
      const area = r.area || 'home'
      v.areas.set(area, (v.areas.get(area) || 0) + n)
      if (!v.areaLast.has(area) || new Date(r.last) > new Date(v.areaLast.get(area))) v.areaLast.set(area, r.last)
      continue
    }
    const group = actionGroup(r.name)
    if (!group) {
      if (r.name !== 'login' && r.name !== 'session_resumed') v.other += n
      continue
    }
    const did = v.did.get(group) || { n: 0, about: new Set(), last: r.last }
    did.n += n
    if (new Date(r.last) > new Date(did.last)) did.last = r.last
    if (r.about) did.about.add(r.about)
    v.did.set(group, did)
  }
  const order = new Map(ACTION_GROUPS.map((g, i) => [g.key, i]))
  let scanners = 0
  const out = []
  for (const v of map.values()) {
    const days = Number(past.get(v.pk)?.days) || 1
    const silent = isSilent({ pk: v.pk, days, interacted: v.interacted, first: v.first, last: v.last }, shipAt)
    if (silent && !keepSilent) {
      scanners++
      continue
    }
    const a = came.get(v.pk)
    out.push({
      key: v.pk,
      kind: v.pk.startsWith('a:') ? 'account' : 'visitor',
      last: new Date(v.last).toISOString(),
      events: v.events,
      pages: v.pages,
      daysEver: days,
      returning: days > 1,
      fresh: (past.get(v.pk)?.firstDay || today) === today,
      source: SOURCE_LABELS[a?.source] || '',
      referrer: a?.referrer || '',
      tag: a?.tag || '',
      link: a?.linkKind && KIND_LABELS[a.linkKind] ? { kind: KIND_LABELS[a.linkKind], item: a.linkItem || '' } : null,
      areas: [...v.areas].map(([area, n]) => ({ area, n })).sort((x, y) => y.n - x.n),
      did: [...v.did]
        .sort((x, y) => order.get(x[0]) - order.get(y[0]))
        .map(([key, d]) => ({ key, label: ACTION_GROUPS.find((g) => g.key === key).label, n: d.n, about: [...d.about].slice(0, 3) })),
      // Where they stayed longest (nothing when it cannot be told, such as a single page), the newest thing they did, and the page they were last on.
      time: (stayed.get(v.pk) || []).sort((x, y) => y.secs - x.secs).slice(0, 3),
      activeSecs: (stayed.get(v.pk) || []).reduce((sum, d) => sum + d.secs, 0),
      latest: latestAction(v.did, order),
      lastArea: [...v.areaLast].sort((x, y) => new Date(y[1]) - new Date(x[1]))[0]?.[0] || '',
      other: v.other,
      silent,
    })
  }
  out.sort((a, b) => new Date(b.last) - new Date(a.last))
  return { total: out.length, scanners, visitors: out.slice(0, limit) }
}

/** Who shares the most. rows: [{ pk, name, item, n }] of share events. [{ key, shares, things: [{ kind, item, n }] }], most shares first. */
export function summarizeSharers(rows = [], limit = 10) {
  const map = new Map()
  for (const r of rows) {
    const kind = SHARE_EVENT_KINDS[r.name]
    if (!kind) continue
    const p = map.get(r.pk) || { key: r.pk, shares: 0, things: new Map() }
    const n = Number(r.n) || 0
    p.shares += n
    const id = `${kind}\u0000${r.item || ''}`
    const thing = p.things.get(id) || { kind: KIND_LABELS[kind] || kind, item: r.item || '', n: 0 }
    thing.n += n
    p.things.set(id, thing)
    map.set(r.pk, p)
  }
  return [...map.values()]
    .sort((a, b) => b.shares - a.shares || a.key.localeCompare(b.key))
    .slice(0, limit)
    .map((p) => ({ key: p.key, shares: p.shares, things: [...p.things.values()].sort((a, b) => b.n - a.n).slice(0, 4) }))
}
