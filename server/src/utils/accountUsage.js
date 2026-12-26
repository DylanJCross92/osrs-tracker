// What signed-up accounts use and where their time goes. Pure (no database), so it is easy to test.
//
// Time on a page is the seconds the browser itself counted while the tab was in view and the person was touching it (the heartbeat, see
// src/utils/activeTime.js: `secs` on a page_interacted event, with the first part of the page address). Before a person's first heartbeat (older
// visits, or a browser that has not loaded the newer page yet) it is worked out from the gaps between what they did: from each step to the next
// one, as long as the next one came within a visit (SESSION_GAP_MINUTES), with a long pause counted as at most TIME_CAP_MS, because a tab left open
// is not time spent. That older way leans low, since the last step before a gap that ends a visit earns nothing.

import { INTERACTION_EVENT, SESSION_GAP_MINUTES } from './journeys.js'

export const TIME_CAP_MS = 5 * 60_000
/** Events that are not something a person chose to do, so they are left out of the list of actions. */
export const NOT_ACTIONS = new Set(['spa_page_view', INTERACTION_EVENT, 'login', 'session_resumed'])

/**
 * rows: [{ account, at, name, area, secs }] with every account's events together, oldest first (area is the first part of the page address of
 * a page view or heartbeat, '' for the home page; secs is the active seconds a heartbeat carries). Returns:
 *  - people: how many accounts did anything
 *  - visits: how many visits they made in all (a new one starts after a quiet gap of SESSION_GAP_MINUTES)
 *  - areas: [{ key, views, people, ms, avgMs }] every part of the site, longest time first (avgMs is the time per person who was there)
 *  - actions: [{ name, count, people }] the most used things people did (clicks and features), most first
 */
export function summarizeUsage(rows, { limit = 12 } = {}) {
  const areas = new Map()
  const actions = new Map()
  const everyone = new Set()
  const gap = SESSION_GAP_MINUTES * 60_000
  const get = (key) => {
    if (!areas.has(key)) areas.set(key, { key, views: 0, people: new Set(), ms: 0 })
    return areas.get(key)
  }
  // When each account first sent a heartbeat: time after that comes from the heartbeats, and only what is before it from the gaps.
  const counted = new Map()
  for (const r of rows) if (r.name === INTERACTION_EVENT && r.secs > 0 && !counted.has(r.account)) counted.set(r.account, new Date(r.at).getTime())
  let current = null
  let who = null
  let visits = 0
  let lastAt = 0
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i]
    const t = new Date(r.at).getTime()
    if (r.account !== who) {
      who = r.account
      current = null
      lastAt = 0
    }
    if (!lastAt || t - lastAt > gap) visits++
    lastAt = t
    everyone.add(r.account)
    if (r.name === 'spa_page_view') {
      current = r.area || 'home'
      const a = get(current)
      a.views++
      a.people.add(r.account)
    } else if (!NOT_ACTIONS.has(r.name)) {
      const a = actions.get(r.name) || { name: r.name, count: 0, people: new Set() }
      a.count++
      a.people.add(r.account)
      actions.set(r.name, a)
    }
    if (r.name === INTERACTION_EVENT && r.secs > 0) {
      const a = get(r.area || 'home')
      a.ms += r.secs * 1000
      a.people.add(r.account)
    }
    const next = rows[i + 1]
    const from = counted.get(r.account)
    // Only a stretch that ends before the first heartbeat: the heartbeat's own seconds already cover the time leading up to it.
    if (current && next && next.account === r.account) {
      const nextAt = new Date(next.at).getTime()
      const dt = nextAt - t
      if (dt > 0 && dt <= gap && (from === undefined || nextAt < from)) get(current).ms += Math.min(dt, TIME_CAP_MS)
    }
  }
  return shapeUsage({
    people: everyone.size,
    visits,
    areas: [...areas.values()].map((a) => ({ ...a, people: a.people.size })),
    actions: [...actions.values()].map((a) => ({ ...a, people: a.people.size })),
  }, { limit })
}

/** Counted parts and actions, in the order and shape the owner pages show them (see summarizeUsage). */
export function shapeUsage({ people = 0, visits = 0, areas = [], actions = [] }, { limit = 12 } = {}) {
  return {
    people,
    visits,
    areas: areas
      .map((a) => ({ key: a.key, views: a.views, people: a.people, ms: Math.round(a.ms), avgMs: a.people ? Math.round(a.ms / a.people) : 0 }))
      .sort((a, b) => b.ms - a.ms || b.views - a.views || a.key.localeCompare(b.key)),
    actions: actions
      .map((a) => ({ name: a.name, count: a.count, people: a.people }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, limit),
  }
}
