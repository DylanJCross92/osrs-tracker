// Who is on the site right now and what they are doing, for the owner's "Live activity" page. Pure helpers (no database) that shape the
// recent events one query returns, so the counts, the minute chart and the person list are easy to test.
//
// A person is an account, or a browser that is not signed in (the random id kept for 90 days). A browser that signed in counts as its account.
// Events from a browser that asked not to be tracked have no id, so they cannot be counted as a person; they only show up in the feed.
import { personLabel } from './personLabel.js'
import { ANON_KEY, INTERACTION_EVENT } from './journeys.js'

export const LIVE_MINUTES = 30
export const LIVE_PEOPLE_LIMIT = 40
export const LIVE_FEED_LIMIT = 60
const MINUTE = 60_000

// Things the site did by itself, not something a person chose to do (the same rule as isBackground in the site's src/utils/describeEvent.js, which
// the server cannot import): they keep a person counted as here, but are left out of what they "did".
const BACKGROUND = new Set([
  'page_interacted', 'session_resumed', 'session_link_restore', 'quick_tools_announce', 'campfires_open', 'guide_open', 'clan_invite_open', 'level_99_celebration',
  'planner_template_personalized', 'planner_recommended_personalized', 'smart_planner_personalized', 'planner_player_loaded', 'player_search_result', 'claim_pinged',
  'nav_open', 'sign_up_started', 'tracker_player_loaded', 'planner_tray_build',
])
export const isBackground = (name, props = {}) =>
  BACKGROUND.has(name) || (name !== 'spa_page_view' && /_(view|viewed|shown)$/.test(String(name))) || (name === 'player_search' && props?.matches != null)

/** 'a:12' for an account (or a browser linked to one), 'v:<id>' for a browser, the shared key for events that cannot be told apart. */
export const personKey = (r) => {
  const account = r.account_id ?? r.linked_account
  if (account != null) return `a:${account}`
  return r.visitor_id ? `v:${r.visitor_id}` : ANON_KEY
}

/** The address a page view was on, without its query or hash. */
export const pageOf = (props) => {
  const p = String(props?.page_path || '').split('#')[0].split('?')[0].slice(0, 80)
  return p || null
}

/**
 * rows: events from the last LIVE_MINUTES, newest first: { at, name, props, account_id, visitor_id, linked_account }.
 * who: Map of account id -> { email, players } for naming people. `requests`: signed-in accounts (not admins) whose last request to the site was in this time,
 * { id, at }: an open tab that is still talking to the site counts as here even when it has not clicked anything, the same as the overview's "Online now".
 * Returns { generatedAt, counts: { m1, m5, m15, m30 }, minutes: [{ at, people }] (oldest first), people, pages, feed, untracked }.
 */
export function shapeLive(rows, who = new Map(), { now = Date.now(), requests = [] } = {}) {
  const byPerson = new Map()
  const minutes = Array.from({ length: LIVE_MINUTES }, (_, i) => ({ at: new Date(Math.floor(now / MINUTE) * MINUTE - (LIVE_MINUTES - 1 - i) * MINUTE).toISOString(), set: new Set() }))
  const firstMinute = new Date(minutes[0].at).getTime()
  const feed = []
  let untracked = 0

  for (const r of rows) {
    const at = new Date(r.at).getTime()
    if (!(at >= firstMinute) || at > now + MINUTE) continue
    const key = personKey(r)
    const tracked = key !== ANON_KEY
    const slot = minutes[Math.min(LIVE_MINUTES - 1, Math.floor((at - firstMinute) / MINUTE))]
    if (tracked) slot.set.add(key)
    else if (now - at <= 5 * MINUTE) untracked += 1
    const quiet = r.name === INTERACTION_EVENT

    if (tracked) {
      let p = byPerson.get(key)
      if (!p) {
        p = { key, accountId: r.account_id ?? r.linked_account ?? null, visitorId: r.visitor_id || '', last: at, first: at, page: null, events: 0, recent: [] }
        byPerson.set(key, p)
      }
      p.first = Math.min(p.first, at)
      p.last = Math.max(p.last, at)
      if (!quiet) p.events += 1
      if (r.name === 'spa_page_view' && !p.page) p.page = pageOf(r.props)
      if (!quiet && r.name !== 'spa_page_view' && !isBackground(r.name, r.props) && p.recent.length < 3) p.recent.push({ at: new Date(at).toISOString(), name: r.name, props: r.props || {} })
    }
    if (!quiet && !isBackground(r.name, r.props) && feed.length < LIVE_FEED_LIMIT) {
      feed.push({ at: new Date(at).toISOString(), name: r.name, props: r.props || {}, key })
    }
  }

  // Accounts last seen by a request: counted as here (and in the minute chart) when that is newer than anything they did.
  for (const q of requests) {
    const at = new Date(q.at).getTime()
    if (!(at >= firstMinute) || at > now + MINUTE) continue
    const key = `a:${q.id}`
    let p = byPerson.get(key)
    if (!p) {
      p = { key, accountId: q.id, visitorId: '', last: at, first: at, page: null, events: 0, recent: [] }
      byPerson.set(key, p)
    }
    p.last = Math.max(p.last, at)
    minutes[Math.min(LIVE_MINUTES - 1, Math.floor((at - firstMinute) / MINUTE))].set.add(key)
  }

  const labelOf = (p) => {
    const a = p.accountId != null ? who.get(p.accountId) : null
    return personLabel({ players: a?.players, email: a?.email, visitorId: p.visitorId, accountId: p.accountId })
  }
  const everyone = [...byPerson.values()].sort((a, b) => b.last - a.last)
  const people = everyone.slice(0, LIVE_PEOPLE_LIMIT).map((p) => ({
    key: p.key,
    kind: p.accountId != null ? 'account' : 'visitor',
    ...labelOf(p),
    signedIn: p.accountId != null,
    first: new Date(p.first).toISOString(),
    last: new Date(p.last).toISOString(),
    page: p.page,
    events: p.events,
    recent: p.recent,
  }))
  const labels = new Map(everyone.map((p) => [p.key, labelOf(p)]))
  const within = (ms) => everyone.filter((p) => now - p.last <= ms).length

  // Where people are: each person's latest page, for those seen in the last 5 minutes.
  const onPage = new Map()
  for (const p of everyone) if (p.page && now - p.last <= 5 * MINUTE) onPage.set(p.page, (onPage.get(p.page) || 0) + 1)
  const pages = [...onPage].map(([page, n]) => ({ page, people: n })).sort((a, b) => b.people - a.people || a.page.localeCompare(b.page)).slice(0, 12)

  return {
    generatedAt: new Date(now).toISOString(),
    counts: { m1: within(MINUTE), m5: within(5 * MINUTE), m15: within(15 * MINUTE), m30: everyone.length },
    minutes: minutes.map((m) => ({ at: m.at, people: m.set.size })),
    people,
    pages,
    feed: feed.map((f) => ({ ...f, label: labels.get(f.key)?.label || (f.key === ANON_KEY ? 'Not followed' : '') })),
    untracked,
  }
}
