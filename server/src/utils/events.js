// Rules for the site's own product events. Pure (no database), so what is allowed in is easy to test. Everything that
// arrives from a browser is untrusted: names and detail keys must look like plain identifiers, details are a few short
// primitives, and anything that could identify someone (names, emails, search text, links) is dropped here.

import { bucketLabels } from './statsRange.js'

export const MAX_BATCH = 25
export const MAX_PROPS = 12
export const MAX_STRING = 80
export const MAX_JSON = 1000
export const RETENTION_DAYS = 400

const NAME = /^[a-z][a-z0-9_]{1,63}$/
const KEY = /^[a-z][a-z0-9_]{0,39}$/
// Detail keys that may carry personal text. (username_length is fine, it is a number.)
const PERSONAL_KEY = /^(name|username|rsn|email|password|token|query|q|text|message|url|phone|address)$|_(name|email|rsn|password|token|url)$/

// Counted by the server itself (see services/events.service.js), so a browser cannot send them and sign-ins are not counted twice.
export const SERVER_ONLY_EVENTS = new Set(['login', 'session_resumed'])

// Crawlers and scripts that run the site's JavaScript (Google renders pages this way) would each count as a new visitor, because a
// crawler keeps no browser storage between pages. They identify themselves in the User-Agent, so those requests are not counted.
const CRAWLER = /\bbot\b|[a-z]bot\/|crawl|spider|slurp|headless|lighthouse|pagespeed|inspectiontool|googleother|facebookexternalhit|bingpreview|embedly|pingdom|uptimerobot|statuscake|python-requests|python-urllib|go-http-client|curl\/|wget\/|libwww|httpclient|okhttp|scrapy|puppeteer|playwright|phantomjs/i

/** True when the User-Agent belongs to a crawler or script (a missing one counts too: browsers always send one). */
export function isCrawler(userAgent) {
  const ua = String(userAgent || '').trim()
  return !ua || CRAWLER.test(ua)
}

// Files that phones, browsers and scanners fetch from the site by themselves (Apple's app link file, security.txt and the like). They
// are not people, and the app answers them like any page, so they must not count as a visitor.
export const isAutomaticPath = (path) => /^\/\.well-known(\/|$|\?)/i.test(String(path || ''))

/** True when the request carries Do Not Track or Global Privacy Control. */
export const askedNotToTrack = (headers = {}) => headers.dnt === '1' || headers['sec-gpc'] === '1'

const snake = (key) => String(key).replace(/([A-Z])/g, '_$1').toLowerCase()

/** The details of one event: a flat object of short strings, numbers and booleans, or {} when there is nothing usable. */
export function cleanProps(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out = {}
  for (const [rawKey, value] of Object.entries(raw)) {
    if (Object.keys(out).length >= MAX_PROPS) break
    const key = snake(rawKey)
    if (!KEY.test(key) || PERSONAL_KEY.test(key)) continue
    if (typeof value === 'boolean') out[key] = value
    else if (typeof value === 'number') {
      if (Number.isFinite(value)) out[key] = value
    } else if (typeof value === 'string') {
      const text = value.trim().slice(0, MAX_STRING)
      // Anything that looks like an email address is left out, whatever the key is called.
      if (text && !text.includes('@')) out[key] = text
    }
  }
  return JSON.stringify(out).length > MAX_JSON ? {} : out
}

// The seconds a person was really on a page (see src/utils/activeTime.js) ride on the "page_interacted" event as `secs`. A browser sends about a
// minute at a time, so anything outside 1 to HEARTBEAT_MAX_SECS is not believed and only the plain interaction is kept.
export const HEARTBEAT_EVENT = 'page_interacted'
export const HEARTBEAT_MAX_SECS = 120

/** The details of a page_interacted event with `secs` checked: a whole number from 1 to HEARTBEAT_MAX_SECS, or left out. */
export function cleanHeartbeat(props) {
  if (!props || !('secs' in props)) return props
  const { secs, ...rest } = props
  const n = typeof secs === 'number' ? Math.round(secs) : NaN
  return n >= 1 && n <= HEARTBEAT_MAX_SECS ? { ...rest, secs: n } : rest
}

/** The random id a browser keeps: 32 hex characters, or null. */
export const cleanVisitorId = (v) => (typeof v === 'string' && /^[a-f0-9]{32}$/.test(v) ? v : null)

/** { events: [{ name, props }], anon, vid } from a request body. Unknown or malformed events are skipped, never an error. */
export function cleanEvents(body) {
  const list = Array.isArray(body?.events) ? body.events.slice(0, MAX_BATCH) : []
  const events = []
  for (const e of list) {
    const name = typeof e?.name === 'string' ? e.name.trim().toLowerCase() : ''
    if (!NAME.test(name) || SERVER_ONLY_EVENTS.has(name)) continue
    if (isAutomaticPath(e.props?.page_path)) continue
    const props = cleanProps(e.props)
    events.push({ name, props: name === HEARTBEAT_EVENT ? cleanHeartbeat(props) : props })
  }
  // The browser asked not to be tracked (Do Not Track / Global Privacy Control): count the event, but not against an account.
  const anon = body?.anon === true
  // A browser that asked not to be tracked never has an id, whatever it sends.
  return { events, anon, vid: anon ? null : cleanVisitorId(body?.vid) }
}

/** The days between two YYYY-MM-DD dates, oldest first, ending at `today`. */
export function lastDays(days, today) {
  const end = new Date(`${today}T00:00:00Z`)
  return Array.from({ length: days }, (_, i) => new Date(end.getTime() - (days - 1 - i) * 86_400_000).toISOString().slice(0, 10))
}

/**
 * The admin overview. dayRows: [{ name, day, n }] (one per event and day), totalRows: [{ name, total, accounts, accounts_today }].
 * Returns [{ name, total, accounts, accountsToday, today, daily: [n per day, oldest first] }], busiest first.
 */
export function summarizeEvents(dayRows, totalRows, days, today) {
  const dates = bucketLabels(days, today)
  const index = new Map(dates.map((d, i) => [d, i]))
  const byName = new Map()
  for (const r of totalRows) byName.set(r.name, { name: r.name, total: Number(r.total) || 0, accounts: Number(r.accounts) || 0, accountsToday: Number(r.accounts_today) || 0, today: 0, daily: dates.map(() => 0) })
  for (const r of dayRows) {
    const e = byName.get(r.name)
    const i = index.get(r.day)
    if (!e || i == null) continue
    e.daily[i] = Number(r.n) || 0
    // Today so far: one day's point, or every hour of today.
    if (r.day.startsWith(today)) e.today += e.daily[i]
  }
  return [...byName.values()].sort((a, b) => b.total - a.total || a.name.localeCompare(b.name))
}

/** The most common values for each detail of one event: rows [{ k, v, n }] -> { key: [{ value, n }] } (top `limit` each). */
export function summarizeBreakdown(rows, limit = 6) {
  const out = {}
  for (const r of [...rows].sort((a, b) => Number(b.n) - Number(a.n))) {
    const list = (out[r.k] ||= [])
    if (list.length < limit) list.push({ value: r.v, n: Number(r.n) || 0 })
  }
  return out
}

/**
 * Page views per part of the site per day, for the feature-use chart. `rows`: [{ area, day, n }] where area is the first part of the page address
 * ('planner', 'items'; '' is the home page). Returns { labels: ['YYYY-MM-DD', ...] oldest first, features: [{ key, total, daily }] } busiest first.
 */
export function summarizeFeatures(rows, days, today) {
  const labels = bucketLabels(days, today)
  const index = new Map(labels.map((d, i) => [d, i]))
  const byArea = new Map()
  for (const r of rows) {
    const i = index.get(r.day)
    if (i == null) continue
    const key = r.area || 'home'
    const f = byArea.get(key) || { key, total: 0, daily: labels.map(() => 0) }
    const n = Number(r.n) || 0
    f.daily[i] += n
    f.total += n
    byArea.set(key, f)
  }
  return { labels, features: [...byArea.values()].sort((a, b) => b.total - a.total || a.key.localeCompare(b.key)) }
}

const readable = (path) => {
  try {
    return decodeURIComponent(path)
  } catch {
    // An address cut short in the middle of a character is shown as it is.
    return path
  }
}

export const MAX_PAGES = 200

/**
 * Visits to each page, day by day. `rows`: [{ path, day, n, people }], one per page and day, plus one per page with day null for the whole range
 * (visitors cannot be added up across days: one person on two days is still one). `day` ranks and counts a single day instead of the range, and
 * `q` keeps only the addresses holding that text. Returns { labels, day, count, views, pages: [{ path, views, people, daily, dailyPeople }] },
 * most viewed first: `count` and `views` are over every page that matches, `pages` the first `limit` of them.
 */
export function summarizePages(rows, days, today, { day = '', q = '', limit = MAX_PAGES } = {}) {
  const labels = bucketLabels(days, today)
  const index = new Map(labels.map((d, i) => [d, i]))
  const picked = index.has(day) ? day : ''
  const find = String(q || '').trim().toLowerCase()
  const byPath = new Map()
  for (const r of rows) {
    let page = byPath.get(r.path)
    if (!page) byPath.set(r.path, (page = { key: r.path, path: readable(r.path), views: 0, people: 0, daily: labels.map(() => 0), dailyPeople: labels.map(() => 0) }))
    if (r.day == null) {
      if (!picked) {
        page.views = Number(r.n) || 0
        page.people = Number(r.people) || 0
      }
      continue
    }
    const i = index.get(r.day)
    if (i == null) continue
    page.daily[i] = Number(r.n) || 0
    page.dailyPeople[i] = Number(r.people) || 0
    if (r.day === picked) {
      page.views = page.daily[i]
      page.people = page.dailyPeople[i]
    }
  }
  const matching = [...byPath.values()].filter((p) => p.views > 0 && (!find || p.path.includes(find)))
  matching.sort((a, b) => b.views - a.views || b.people - a.people || a.path.localeCompare(b.path))
  return { labels, day: picked, count: matching.length, views: matching.reduce((sum, p) => sum + p.views, 0), pages: matching.slice(0, limit) }
}

// Events that happen by themselves when a page loads or shows something, so they are not something a person did there. So is any name ending
// in _view, _viewed or _shown.
export const PASSIVE_EVENTS = ['spa_page_view', 'page_interacted', 'login', 'session_resumed', 'campfires_open', 'guide_open', 'clan_invite_open', 'level_99_celebration', 'quick_tools_announce',
  'planner_share_link_opened', 'session_link_restore', 'planner_template_personalized', 'planner_recommended_personalized', 'smart_planner_personalized']

const share = (part, whole) => (whole ? part / whole : 0)

/**
 * Adds what people did on each page to summarizePages' pages. `rows` (see pageVisits): one 'page' row per page { views, acted, went_on, ms,
 * people, returned }, 'action' rows { name, n } and 'next' rows { name: the page opened next, or null for leaving, n }. Only views that can be
 * followed are in them (a browser that asked not to be tracked has no id). `oneDay` leaves out who came back, which one day cannot show.
 * Each page gets `use`: { followed, acted, wentOn, ms, cameBack, actions: [{ name, n }], next: [{ path, share }], left } or null.
 */
export function addPageUse(pages, rows, { oneDay = false, actions = 6, next = 5 } = {}) {
  const by = new Map()
  const of = (page) => {
    let u = by.get(page)
    if (!u) by.set(page, (u = { page: null, actions: [], next: [] }))
    return u
  }
  for (const r of rows) {
    if (r.kind === 'page') of(r.page).page = r
    else if (r.kind === 'action') of(r.page).actions.push({ name: r.name, n: Number(r.n) || 0 })
    else of(r.page).next.push({ path: r.name == null ? null : readable(r.name), n: Number(r.n) || 0 })
  }
  const most = (a, b) => b.n - a.n
  return pages.map(({ key, ...p }) => {
    const u = by.get(key)
    if (!u?.page) return { ...p, use: null }
    const followed = Number(u.page.views) || 0
    return {
      ...p,
      use: {
        followed,
        acted: share(Number(u.page.acted) || 0, followed),
        wentOn: share(Number(u.page.went_on) || 0, followed),
        ms: u.page.ms == null ? null : Math.round(Number(u.page.ms)),
        cameBack: oneDay ? null : share(Number(u.page.returned) || 0, Number(u.page.people) || 0),
        actions: u.actions.sort(most).slice(0, actions),
        next: u.next.filter((x) => x.path != null).sort(most).slice(0, next).map((x) => ({ path: x.path, share: share(x.n, followed) })),
        left: share(u.next.find((x) => x.path == null)?.n || 0, followed),
      },
    }
  })
}

