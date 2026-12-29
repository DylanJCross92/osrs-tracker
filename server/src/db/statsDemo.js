// Made-up traffic for the owner's statistics pages, for a LOCAL database only (see seedStatsDemo.js). Pure: it returns what to insert and touches
// nothing. Everything it makes is tagged, so it can be taken out again: visitor ids start with DEMO_VISITOR_PREFIX (see demoId) and demo accounts use
// DEMO_EMAIL_PATTERN addresses.

// 32 hex characters like a real browser id (the statistics pages only open ids of that shape), starting with a marker no real id is likely to have.
export const DEMO_VISITOR_PREFIX = 'dede0000'
const demoId = (n) => `${DEMO_VISITOR_PREFIX}${n.toString(16).padStart(24, '0')}`
export const DEMO_EMAIL_PATTERN = 'zz-demo-%@example.test'
// The kinds of shared content the demo uses. A real local database has none of these, which is what lets `--remove` clear them by name.
export const DEMO_SHARE_KINDS = ['record', 'goal', 'plan', 'weekly_card', 'compare', 'pace']

const DAY_MS = 86_400_000

// Small seeded random numbers, so the same demo comes out every time.
export function seeded(seed = 20261229) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const pick = (rand, weighted) => {
  const total = weighted.reduce((s, [, w]) => s + w, 0)
  let r = rand() * total
  for (const [v, w] of weighted) if ((r -= w) <= 0) return v
  return weighted[weighted.length - 1][0]
}

const PAGES = [
  ['/', 30], ['/player/Zezima', 9], ['/player/Lynx Titan', 6], ['/player/Le Myth', 5], ['/player/sedz', 4], ['/discover', 14], ['/planner', 8], ['/clans', 7],
  ['/clans/wrath-hn8n6', 3], ['/items', 5], ['/leaderboard', 5], ['/resolutions', 3], ['/compare', 2], ['/methods', 1], ['/about', 1],
]
const SOURCES = [['direct', 52], ['google', 14], ['discord', 14], ['reddit', 5], ['x', 4], ['youtube', 3], ['wiki', 3], ['bing', 3], ['duckduckgo', 1], ['chatgpt', 2], ['other', 5]]
const REFERRERS = { google: 'google.com', bing: 'bing.com', reddit: 'reddit.com', x: 't.co', youtube: 'youtube.com', discord: 'discord.com' }
const METHODS = [['link', 5], ['image', 4], ['social', 3]]

/** Eastern date text ('2026-12-29') for a moment. */
export const easternDay = (ms) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(ms))

/**
 * todayStart: the moment today began in Eastern time. now: the present. accounts: [{ id, ageDays }] the demo accounts and how long ago each was
 * made. Returns { events, siteVisits, shares, hours }:
 *   events: [{ name, props, accountId, visitorId, at: Date }] (never later than `now`)
 *   siteVisits: [{ day, source, n }] one first visit of the day per visitor, by where they came from
 *   shares: [{ day, kind, method, n }] shares, and visits that came through shared links: [{ day, kind, source, n }] as `sharedVisits`
 *   hours: [{ hour: Date, source, n }] the same first visits by hour for the last 48 hours
 */
export function generateDemo({ todayStart, now, accounts = [], days = 60, seed = 20261229 }) {
  const rand = seeded(seed)
  const nowMs = now.getTime()
  const startMs = todayStart.getTime()
  const events = []
  const siteByDay = new Map()
  const hourly = new Map()
  const sharesOut = []
  const sharedVisits = []
  const regulars = 110
  const pool = 9000

  const addEvent = (name, props, at, who) => {
    if (at > nowMs) return
    events.push({ name, props, accountId: who.accountId ?? null, visitorId: who.visitorId ?? null, at: new Date(at) })
  }
  const bump = (map, key, n = 1) => map.set(key, (map.get(key) || 0) + n)

  const session = (at, who, source, withActions = true) => {
    let t = at
    const views = Math.min(14, 1 + Math.floor(-Math.log(1 - rand()) * 3))
    for (let i = 0; i < views; i++) {
      // The first page of a visit says where the visitor came from (the site, and sometimes the shared link they opened).
      const props = { page_path: pick(rand, PAGES) }
      if (i === 0 && source) {
        props.landing = true
        props.source = source
        if (REFERRERS[source]) props.referrer = REFERRERS[source]
        else if (source === 'other') props.referrer = pick(rand, [['osrs-guides.example', 3], ['blog.example', 1], ['forum.example', 1]])
        if (rand() < 0.09) {
          props.link_kind = DEMO_SHARE_KINDS[Math.floor(rand() * DEMO_SHARE_KINDS.length)]
          props.link_item = pick(rand, [['Zezima', 2], ['Lynx Titan', 2], ['Le Myth', 1]])
        }
      }
      addEvent('spa_page_view', props, t, who)
      t += 5000 + rand() * 115_000
    }
    if (!withActions) return
    const did = (name, chance, props = {}) => {
      if (rand() < chance) addEvent(name, props, at + 4000 + rand() * 90_000, who)
    }
    if (rand() < 0.35) {
      addEvent('search_started', {}, at + 3000, who)
      if (rand() < 0.8) addEvent('search_suggestions_shown', {}, at + 6000, who)
      if (rand() < 0.4) addEvent('player_added', {}, at + 12_000, who)
    }
    did('planner_started', 0.08)
    did('planner_route_shared', 0.012)
    did('leaderboard_viewed', 0.12)
    did('share_link_copied', 0.025)
    did('profile_theme_changed', 0.015)
  }

  for (let k = days - 1; k >= 0; k--) {
    const dayStart = startMs - k * DAY_MS
    const dayEnd = Math.min(dayStart + DAY_MS, nowMs)
    const frac = (dayEnd - dayStart) / DAY_MS
    const dow = new Date(dayStart + 12 * 3_600_000).getUTCDay()
    const weekend = dow === 0 || dow === 6 ? 1.18 : 1
    const trend = 0.75 + 0.5 * ((days - 1 - k) / (days - 1))
    const full = Math.round(150 * trend * weekend * (0.8 + rand() * 0.4))
    const count = k === 0 ? Math.max(8, Math.round(full * Math.pow(frac, 0.9))) : full
    const dayKey = easternDay(dayStart + 12 * 3_600_000)

    // Who came: about a fifth are regulars who keep coming back, the rest are mostly one-off.
    const seen = new Set()
    for (let i = 0; i < count; i++) {
      let id = rand() < 0.2 ? Math.floor(rand() * regulars) : regulars + Math.floor(rand() * (pool - regulars))
      while (seen.has(id)) id = (id + 1) % pool
      seen.add(id)
      const evening = rand() < 0.7
      const at = k === 0 ? dayStart + rand() * (dayEnd - dayStart) : dayStart + (evening ? (10 + rand() * 14) * 3_600_000 : rand() * 10 * 3_600_000)
      const source = pick(rand, SOURCES)
      bump(siteByDay, `${dayKey}|${source}`)
      if (nowMs - at < 48 * 3_600_000) bump(hourly, `${Math.floor(at / 3_600_000) * 3_600_000}|${source}`)
      session(at, { visitorId: demoId(id) }, source)
    }

    // Signed-in people: some of the demo accounts come back on most days once they exist.
    for (const a of accounts) {
      if (a.ageDays < k || rand() > 0.42) continue
      const at = dayStart + rand() * (dayEnd - dayStart)
      addEvent(rand() < 0.45 ? 'login' : 'session_resumed', {}, at, { accountId: a.id })
      const views = 1 + Math.floor(rand() * 5)
      for (let i = 0; i < views; i++) addEvent('spa_page_view', { page_path: pick(rand, PAGES) }, at + 8000 + i * 30_000, { accountId: a.id })
      if (rand() < 0.3) addEvent('planner_started', {}, at + 20_000, { accountId: a.id })
    }

    // Shares, and a few visits that came through shared links.
    const shared = Math.round(rand() * 4 * frac)
    for (let i = 0; i < shared; i++) {
      sharesOut.push({ day: dayKey, kind: DEMO_SHARE_KINDS[Math.floor(rand() * DEMO_SHARE_KINDS.length)], method: pick(rand, METHODS), n: 1 })
      if (rand() < 0.7) sharedVisits.push({ day: dayKey, kind: DEMO_SHARE_KINDS[Math.floor(rand() * DEMO_SHARE_KINDS.length)], source: pick(rand, SOURCES.slice(1)), n: 1 + Math.floor(rand() * 3) })
    }
  }

  // A few people right now (the last 5 minutes) and in the last hour, so the live figures are not empty.
  for (let i = 0; i < 5; i++) session(nowMs - rand() * 4 * 60_000, { visitorId: demoId(0x10000 + i) }, 'direct', false)
  for (let i = 0; i < 14; i++) session(nowMs - (6 + rand() * 50) * 60_000, { visitorId: demoId(0x20000 + i) }, 'direct', false)

  const siteVisits = [...siteByDay].map(([key, n]) => {
    const [day, source] = key.split('|')
    return { day, source, n }
  })
  const hours = [...hourly].map(([key, n]) => {
    const [ms, source] = key.split('|')
    return { hour: new Date(Number(ms)), source, n }
  })
  const merge = (list, keyOf) => {
    const m = new Map()
    for (const r of list) {
      const key = keyOf(r)
      m.has(key) ? (m.get(key).n += r.n) : m.set(key, { ...r })
    }
    return [...m.values()]
  }
  return {
    events,
    siteVisits,
    shares: merge(sharesOut, (r) => `${r.day}|${r.kind}|${r.method}`),
    sharedVisits: merge(sharedVisits, (r) => `${r.day}|${r.kind}|${r.source}`),
    hours,
  }
}
