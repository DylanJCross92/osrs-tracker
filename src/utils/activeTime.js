import { flushEvents, logEvent } from '@/utils/eventLog'
import { isInternalTraffic } from '@/utils/analytics'

// The seconds a person is really on a page, for the site's own "time on the site" figures. There is no stopwatch to read afterwards, so the browser
// counts them: time passes only while the tab is in view AND the person has done something on it (a click, key, touch, scroll or mouse move) in
// the last minute. A tab left open, or a page nobody is looking at, earns nothing. The seconds go out as the same quiet "page_interacted" event the
// site already records once a page is touched (the owner's pages leave that event out of every visit and list), with `secs` and the first part
// of the page address, about once a minute of active time, and the rest when the page changes or closes. Nothing about what a person did is kept.
export const TICK_MS = 5000
/** Someone who has touched nothing for this long is not counted until they do. */
export const IDLE_MS = 60_000
/** Active time is sent once this much has built up (and the rest when the page changes or is left). */
export const SEND_MS = 60_000
/** A tick later than this after the last one means the computer slept or the page was frozen: only this much is counted. */
const MAX_TICK_MS = 15_000
export const HEARTBEAT_EVENT = 'page_interacted'

/** The first part of a page address as '/player', '/planner', or '/' for the home page (never a name, a plan or a query). */
export function areaOf(path) {
  const first = String(path || '').split(/[?#]/)[0].split('/').find(Boolean)
  return first ? `/${first.toLowerCase().slice(0, 40)}` : '/'
}

/**
 * The counting itself, with the clock, visibility and sending passed in so it can be tested. tick() is called every few seconds, touch() whenever
 * the person does something, setPage() when the page changes and flush() when the page is hidden or closed.
 */
export function createActiveTimer({ now = Date.now, visible = () => true, send }) {
  let page = '/'
  let pending = 0
  let last = now()
  let touched = Number.NEGATIVE_INFINITY

  function flush() {
    const secs = Math.round(pending / 1000)
    pending = 0
    if (secs >= 1) send({ secs, page_path: page })
  }
  function tick() {
    const t = now()
    const gap = Math.min(Math.max(t - last, 0), MAX_TICK_MS)
    last = t
    if (visible() && t - touched <= IDLE_MS) pending += gap
    if (pending >= SEND_MS) flush()
  }
  return {
    tick,
    flush,
    touch: () => {
      touched = now()
    },
    // The time up to now belongs to the page being left.
    setPage: (path) => {
      tick()
      flush()
      page = areaOf(path)
    },
    pending: () => pending,
  }
}

let timer = null
let started = false
// The page the router opened before counting began.
let pendingPath = ''

/** Called when the page changes (the router), so the seconds are kept against the page they were spent on. */
export function setActivePage(path) {
  if (timer) timer.setPage(path)
  else pendingPath = path
}

/** Starts counting. Not for the site's own people (local addresses, admin accounts), which are never recorded. */
export function watchActiveTime() {
  if (started || typeof window === 'undefined' || typeof document === 'undefined') return
  started = true
  timer = createActiveTimer({
    visible: () => document.visibilityState === 'visible',
    send: (props) => {
      try {
        if (!isInternalTraffic()) logEvent(HEARTBEAT_EVENT, props)
      } catch {
        /* analytics must never break the app */
      }
    },
  })
  timer.setPage(pendingPath || window.location.pathname)
  const touch = (e) => {
    if (e && e.isTrusted === false) return
    timer.touch()
  }
  for (const kind of ['pointerdown', 'keydown', 'touchstart', 'wheel', 'scroll', 'mousemove']) window.addEventListener(kind, touch, { capture: true, passive: true })
  setInterval(() => timer.tick(), TICK_MS)
  // Sent as the page goes out of view or closes; the event log's own sending follows it.
  const leave = () => {
    timer.tick()
    timer.flush()
    flushEvents()
  }
  document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && leave())
  window.addEventListener('pagehide', leave)
}
