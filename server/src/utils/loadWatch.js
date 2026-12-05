import { performance } from 'node:perf_hooks'

// Says in the log what the server was doing when it got slow:
// - [slow]   a request that took long, or that the visitor gave up on after waiting;
// - [freeze] a stretch where nothing else could run, with the requests that were in hand;
// - [busy]   the processor near its limit, with which kinds of request were coming in.
// Only addresses are written down: no query strings, no invite or other long codes, nothing about the visitor.

const SLOW_MS = 3000
const FREEZE_MS = 1000
const TICK_MS = 500
const SPELL_MS = 10_000
const BUSY_SHARE = 0.8
const SLOW_LINES_PER_SPELL = 20
const NAMED = 8

// Routes under /api/players/ that are not somebody's name.
const PLAYER_ROUTES = new Set(['some', 'top-week', 'search', 'named', 'hardcore', 'sync-all'])
const FILE = /\.(js|css|png|jpe?g|webp|svg|ico|woff2?|json|xml|txt|map|webmanifest)$/i

const decoded = (part) => {
  try {
    return decodeURIComponent(part)
  } catch {
    return part
  }
}

/** An address that is safe to write in the log: without its query string, and with invite and other long codes hidden. */
export function safePath(url) {
  const parts = String(url || '').split(/[?#]/)[0].split('/')
  return parts
    .map((part, i) => {
      if (!part) return part
      if (parts[i - 1] === 'invite' || parts[i - 1] === 'join') return ':code'
      const text = decoded(part)
      return text.length >= 16 && !FILE.test(text) && /[0-9A-Z_]/.test(text) ? ':code' : part
    })
    .join('/')
    .slice(0, 120)
}

/** The kind of address, for counting: /player/Zezima and /player/Lynx are both /player/:name. */
export function pathKind(url) {
  const path = safePath(url)
  if (path.startsWith('/assets/')) return '/assets/*'
  const parts = path.split('/')
  return parts
    .map((part, i) => {
      if (/^\d+$/.test(part)) return ':id'
      if (part && parts[i - 1] === 'player') return ':name'
      if (part && parts[i - 1] === 'players' && !PLAYER_ROUTES.has(part)) return ':name'
      return part
    })
    .join('/')
}

const secs = (ms) => `${(ms / 1000).toFixed(1)}s`

/**
 * `cpuLimit` is how many processors the server is allowed (the Render instance has half of one). `alsoRunning()` names background work in progress.
 */
export function createLoadWatch({ log = console.warn, now = () => performance.now(), cpuUsage = process.cpuUsage, cpuLimit = Number(process.env.CPU_LIMIT) || 0.5, alsoRunning = () => '' } = {}) {
  const active = new Set()
  let ended = [] // requests finished since the last tick: one that caused a freeze may already be done when the freeze is noticed
  let kinds = new Map()
  let lastTick = now()
  let spellStart = lastTick
  let spellCpu = cpuUsage()
  let slowLines = 0
  let slowLeftOut = 0

  const kindOf = (key) => {
    if (!kinds.has(key)) kinds.set(key, { n: 0, ms: 0 })
    return kinds.get(key)
  }
  const inHand = (entries, at) =>
    entries
      .map((e) => ({ what: e.what, ms: (e.ended ?? at) - e.started }))
      .sort((a, b) => b.ms - a.ms)
      .slice(0, NAMED)
      .map((e) => `${e.what} (${secs(e.ms)})`)
      .join(', ') || 'no requests'

  function middleware(req, res, next) {
    const url = req.originalUrl || req.url
    const entry = { what: `${req.method} ${safePath(url)}`, kind: `${req.method} ${pathKind(url)}`, started: now() }
    active.add(entry)
    kindOf(entry.kind).n++
    res.once('close', () => {
      entry.ended = now()
      active.delete(entry)
      ended.push(entry)
      const ms = entry.ended - entry.started
      kindOf(entry.kind).ms += ms
      if (ms < SLOW_MS) return
      if (slowLines >= SLOW_LINES_PER_SPELL) return void slowLeftOut++
      slowLines++
      log(`[slow] ${secs(ms)} ${entry.what} ${res.writableFinished ? res.statusCode : '(the visitor gave up)'}`)
    })
    next()
  }

  /** Called every half second. A call that comes late means nothing else could run in between. */
  function tick() {
    const at = now()
    const late = at - lastTick - TICK_MS
    if (late >= FREEZE_MS) {
      const background = alsoRunning()
      log(`[freeze] nothing else could run for ${secs(late)}. In hand: ${inHand([...active, ...ended.filter((e) => e.ended >= lastTick)], at)}${background ? `. Also running: ${background}` : ''}`)
    }
    ended = []
    lastTick = at

    const spell = at - spellStart
    if (spell < SPELL_MS) return
    const used = cpuUsage(spellCpu)
    const share = (used.user + used.system) / 1000 / spell / cpuLimit
    if (share >= BUSY_SHARE) {
      const seen = [...kinds].filter(([, k]) => k.n)
      const total = seen.reduce((sum, [, k]) => sum + k.n, 0)
      const top = seen
        .sort(([, a], [, b]) => b.ms - a.ms || b.n - a.n)
        .slice(0, NAMED)
        .map(([key, k]) => `${key} ×${k.n} (${secs(k.ms)})`)
        .join(', ')
      const background = alsoRunning()
      log(`[busy] processor at ${Math.round(Math.min(share, 1) * 100)}% for ${secs(spell)}. ${total} new requests${top ? `, most time: ${top}` : ''}. In hand: ${inHand([...active], at)}${background ? `. Also running: ${background}` : ''}`)
    }
    if (slowLeftOut) log(`[slow] and ${slowLeftOut} more slow requests`)
    slowLines = 0
    slowLeftOut = 0
    kinds = new Map()
    spellStart = at
    spellCpu = cpuUsage()
  }

  function start() {
    lastTick = spellStart = now()
    spellCpu = cpuUsage()
    const timer = setInterval(tick, TICK_MS)
    timer.unref?.()
    return () => clearInterval(timer)
  }

  return { middleware, tick, start }
}
