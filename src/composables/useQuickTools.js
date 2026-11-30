import { computed, ref, watch } from 'vue'
import { GONE_KEEP_MS } from '@/utils/quickTools'
import { KEYS, SYNCED_EVENT, isLinked, pullTools } from '@/utils/accountData'
import { serverNow } from '@/utils/serverClock'
import { MAX_PINS, MAX_RECENT, MAX_TIMERS, TIMER_PRESETS, TOOLS, TOOL_IDS, cleanTools } from '@/utils/quickTools'
import { track } from '@/utils/analytics'

// The state of the Quick tools panel, shared by every part of it: whether it is open, which tool is showing, the pages pinned and the
// timers running. What should outlive the visit (the tool, the pins, the timers) is kept in this browser and, when signed in, in the
// account (the 'tools' key of utils/accountData.js), so a timer started on a phone can be read on the computer.
const KEY = KEYS.tools

function read() {
  try {
    const raw = localStorage.getItem(KEY)
    return cleanTools(raw == null ? null : JSON.parse(raw))
  } catch {
    return cleanTools(null)
  }
}

const state = ref(read())
const open = ref(false)
// Counted against the server's time (see utils/serverClock.js), so every device shows the same time left.
const now = ref(serverNow())

watch(
  state,
  (v) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(v))
    } catch {
      // Storage unavailable (private browsing, full): the panel still works for this visit.
    }
  },
  { deep: true },
)
// Signing in or out can change what is saved behind our back, so it is read again when that happens.
if (typeof window !== 'undefined') window.addEventListener(SYNCED_EVENT, () => (state.value = read()))

// The clock only runs while there is something to count down or the panel is open (a second at a time open, rarely when closed).
let timer = null
function schedule() {
  clearInterval(timer)
  timer = null
  if (typeof window === 'undefined') return
  if (!open.value && !state.value.timers.length) return
  // A second at a time: the countdown beside the Tools button moves every second while a timer runs.
  timer = setInterval(() => (now.value = serverNow()), 1000)
}
watch([open, () => state.value.timers.length], () => {
  now.value = serverNow()
  schedule()
})
schedule()

// A timer started or removed on another device (a phone, say) shows up here without a reload: the account is looked at when the tab comes back into
// view, when the window is focused, and every minute while it is in view. Signed out there is nothing to look at.
let lastPull = 0
function pullSoon() {
  if (!isLinked() || serverNow() - lastPull < 10_000) return
  lastPull = serverNow()
  pullTools().catch(() => {})
}
if (typeof document !== 'undefined') {
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && pullSoon())
  window.addEventListener('focus', pullSoon)
  setInterval(() => document.visibilityState === 'visible' && pullSoon(), 60_000)
}

const timers = computed(() =>
  state.value.timers
    .map((t) => ({ ...t, left: new Date(t.endsAt).getTime() - now.value }))
    .sort((a, b) => new Date(a.endsAt) - new Date(b.endsAt)),
)

export function useQuickTools() {
  // The tools shown on the bar, in the order the person chose (see the settings), and the one in use.
  const toolList = computed(() => state.value.order.map((id) => TOOLS.find((t) => t.id === id)).filter(Boolean))
  const visibleTools = computed(() => toolList.value.filter((t) => !state.value.hidden.includes(t.id)))
  const tool = computed({
    get: () => (visibleTools.value.some((t) => t.id === state.value.tool) ? state.value.tool : visibleTools.value[0]?.id || 'xp'),
    set: (id) => {
      if (!visibleTools.value.some((t) => t.id === id) || id === state.value.tool) return
      state.value.tool = id
      track('quick_tool_used', { tool: id })
    },
  })

  // --- settings: which tools are shown, and in what order ---
  const isShown = (id) => !state.value.hidden.includes(id)
  /** Shows or hides a tool; the last one shown cannot be hidden. */
  function setShown(id, shown) {
    if (!TOOL_IDS.includes(id)) return false
    const hidden = new Set(state.value.hidden)
    if (shown) hidden.delete(id)
    else {
      if (visibleTools.value.length <= 1 && !hidden.has(id)) return false
      hidden.add(id)
    }
    state.value = cleanTools({ ...state.value, hidden: [...hidden] })
    track('quick_tool_settings', { action: shown ? 'show' : 'hide', tool: id })
    return true
  }
  /** Moves a tool one place up (-1) or down (1) in the list. */
  function moveTool(id, direction) {
    const order = [...state.value.order]
    const i = order.indexOf(id)
    const j = i + direction
    if (i < 0 || j < 0 || j >= order.length) return false
    ;[order[i], order[j]] = [order[j], order[i]]
    state.value = cleanTools({ ...state.value, order })
    track('quick_tool_settings', { action: 'move', tool: id })
    return true
  }
  /** Moves a tool to a place in the list (0 is first), as when it is dragged there. */
  function moveToIndex(id, index) {
    const order = state.value.order.filter((x) => x !== id)
    if (!state.value.order.includes(id)) return false
    const at = Math.min(Math.max(index, 0), order.length)
    order.splice(at, 0, id)
    if (order.join() === state.value.order.join()) return false
    state.value = cleanTools({ ...state.value, order })
    track('quick_tool_settings', { action: 'drag', tool: id })
    return true
  }
  function resetTools() {
    state.value = cleanTools({ ...state.value, order: TOOL_IDS, hidden: [] })
    track('quick_tool_settings', { action: 'reset' })
  }

  function show(id = null, source = 'button') {
    if (id && visibleTools.value.some((t) => t.id === id)) state.value.tool = id
    if (!open.value) track('quick_tools_open', { source, tool: state.value.tool })
    open.value = true
  }
  const close = () => (open.value = false)
  const toggle = (source = 'button') => (open.value ? close() : show(null, source))

  // --- pinned pages ---
  const pins = computed(() => state.value.pins)
  const isPinned = (path) => state.value.pins.some((p) => p.path === path)
  /** Pins a page; returns false when it is already pinned, not a page on this site, or the list is full. */
  function addPin(path, label) {
    const next = cleanTools({ pins: [...state.value.pins, { path, label }] }).pins
    if (isPinned(path) || next.length === state.value.pins.length || state.value.pins.length >= MAX_PINS) return false
    state.value.pins = next
    track('quick_tool_pin', { action: 'add' })
    return true
  }
  function removePin(path) {
    state.value.pins = state.value.pins.filter((p) => p.path !== path)
    track('quick_tool_pin', { action: 'remove' })
  }

  // --- timers ---
  /** Starts (or restarts) a timer for `seconds`: `id` replaces a running one with the same id (a preset), else it is a new one. Returns false when full. */
  function startTimer({ id, label, seconds }) {
    const startedAt = new Date(serverNow()).toISOString()
    const endsAt = new Date(serverNow() + seconds * 1000).toISOString()
    const rest = state.value.timers.filter((t) => t.id !== id)
    if (rest.length >= MAX_TIMERS) return false
    state.value.timers = cleanTools({ timers: [...rest, { id, label, endsAt, startedAt }] }).timers
    // A timer made by hand (or started again from the list) goes to the top of the recent ones; the built-in presets are always there already.
    if (!TIMER_PRESETS.some((p) => p.id === id)) {
      const secs = Math.round(seconds)
      state.value.recent = [{ label, seconds: secs }, ...(state.value.recent || []).filter((r) => !(r.label === label && r.seconds === secs))].slice(0, MAX_RECENT)
    }
    now.value = serverNow()
    track('quick_tool_timer', { action: 'start', seconds })
    return true
  }
  const recent = computed(() => state.value.recent || [])
  function forgetRecent(label, seconds) {
    state.value.recent = (state.value.recent || []).filter((r) => !(r.label === label && r.seconds === seconds))
  }
  /** Changes the length of a recent timer in place (and merges it into another one that already has that length). */
  function updateRecent(label, from, to) {
    const secs = Math.round(to)
    if (!(secs >= 1)) return false
    const list = state.value.recent || []
    const i = list.findIndex((r) => r.label === label && r.seconds === from)
    if (i < 0) return false
    const next = list.filter((r, k) => k === i || !(r.label === label && r.seconds === secs))
    next[next.indexOf(list[i])] = { label, seconds: secs }
    state.value.recent = cleanTools({ recent: next }).recent
    return true
  }
  function removeTimer(id) {
    state.value.timers = state.value.timers.filter((t) => t.id !== id)
    // Remembered, so another device that still has this timer does not bring it back.
    const at = new Date(serverNow()).toISOString()
    const gone = Object.fromEntries(Object.entries(state.value.gone || {}).filter(([, when]) => serverNow() - Date.parse(when) < GONE_KEEP_MS))
    state.value.gone = { ...gone, [id]: at }
  }
  const readyTimers = computed(() => timers.value.filter((t) => t.left <= 0))
  const readyCount = computed(() => readyTimers.value.length)
  /** The timer that finishes next (not counting those already done). */
  const nextTimer = computed(() => timers.value.find((t) => t.left > 0) || null)

  return { open, tool, toolList, visibleTools, isShown, setShown, moveTool, moveToIndex, resetTools, show, close, toggle, pins, isPinned, addPin, removePin, timers, startTimer, removeTimer, recent, forgetRecent, updateRecent, readyCount, readyTimers, nextTimer, now }
}
