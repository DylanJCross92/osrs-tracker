<template>
  <div ref="root" class="cr-trace">
    <ul class="cr-legend" aria-label="Players on the chart">
      <li v-for="s in lines" :key="s.username">
        <button type="button" class="cr-legend-btn" :class="{ off: hidden.has(s.username), dim: hover && hover.nearest !== s.username }" :aria-pressed="!hidden.has(s.username)" @click="toggle(s.username)" @mouseenter="focus = s.username" @mouseleave="focus = ''">
          <i :style="{ background: s.color }" aria-hidden="true" />{{ s.displayName }}
        </button>
      </li>
    </ul>

    <div class="cr-trace-frame">
      <svg v-if="width" class="cr-trace-svg" :width="width" :height="height" role="img" :aria-label="summary" @pointermove="onMove" @pointerleave="hover = null">
        <g class="cr-grid">
          <g v-for="t in scale.ticks" :key="`y${t}`">
            <line :x1="M.l" :x2="width - M.r" :y1="Y(t)" :y2="Y(t)" />
            <text :x="M.l - 8" :y="Y(t) + 4" text-anchor="end">{{ t === 0 ? '0' : formatValue(t) }}</text>
          </g>
          <text v-for="t in xTicks" :key="`x${t.i}`" :x="t.x" :y="height - 6" :text-anchor="t.anchor">{{ t.label }}</text>
        </g>

        <!-- Where the lead changed hands -->
        <g v-for="c in marks" :key="`c${c.index}`" class="cr-swap">
          <line :x1="X(c.index)" :x2="X(c.index)" :y1="M.t" :y2="M.t + innerH" />
        </g>

        <g v-for="s in drawn" :key="s.username" class="cr-line" :class="{ dim: focusName && focusName !== s.username }">
          <path class="cr-line-path" :d="path(s)" :stroke="s.color" pathLength="1" />
          <circle v-if="end(s)" :cx="end(s).x" :cy="end(s).y" r="4" :fill="s.color" />
        </g>

        <!-- The names at the end of the lines, kept apart -->
        <g v-if="labelled" class="cr-ends">
          <text v-for="l in endLabels" :key="l.username" :x="l.x" :y="l.y" :fill="l.color">{{ l.text }}</text>
        </g>

        <g v-if="hover">
          <line class="cr-cross" :x1="hover.x" :x2="hover.x" :y1="M.t" :y2="M.t + innerH" />
          <circle v-for="r in hover.rows" :key="r.username" :cx="hover.x" :cy="Y(r.value)" r="4" :fill="r.color" class="cr-dot" />
        </g>
      </svg>

      <div v-if="hover" class="cr-tip" :class="{ flip: hover.x > width * 0.55 }" :style="{ left: `${hover.x}px` }" role="tooltip">
        <b>{{ hover.when }}</b>
        <ul>
          <li v-for="r in hover.rows" :key="r.username"><i :style="{ background: r.color }" aria-hidden="true" /><span>{{ r.displayName }}</span><em>{{ formatValue(r.value) }}</em></li>
        </ul>
      </div>
    </div>

    <p v-if="swapText" class="cr-swap-note">{{ swapText }}</p>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { leadChanges, niceScale } from '@/utils/competitionRace'

// The race trace: how far ahead each of the leading players was, hour by hour (the trace comes from the competitions api).
const props = defineProps({
  trace: { type: Object, required: true },
  formatValue: { type: Function, default: (n) => String(n) },
  // How many players are drawn at first (the legend turns any of the others on).
  shown: { type: Number, default: 5 },
  // The visitor's own name (lowercase), when they are in the race: their line is drawn from the start whatever their place.
  mine: { type: String, default: '' },
})

// Distinct from each other and readable on the dark page; the names beside the lines and the legend mean colour is never all there is.
const COLOURS = ['#f0c976', '#9fb4d6', '#d98b5f', '#7cb869', '#c58bd6', '#5fc4c4', '#e0838f', '#b8b86a', '#8c8cd9', '#6fd0a0', '#d9a6a6', '#a0a0a0']

const root = ref(null)
const width = ref(0)
const hover = ref(null)
const focus = ref('')
const hidden = ref(new Set(props.trace.series.slice(props.shown).filter((s) => !props.mine || s.username !== props.mine).map((s) => s.username)))
let observer = null
onMounted(() => {
  const measure = () => (width.value = Math.floor(root.value?.clientWidth || 0))
  measure()
  if (typeof ResizeObserver !== 'undefined') {
    observer = new ResizeObserver(measure)
    observer.observe(root.value)
  }
})
onBeforeUnmount(() => observer?.disconnect())

const small = computed(() => width.value < 520)
const height = computed(() => (small.value ? 240 : 320))
// Room on the right for the names at the end of the lines, when there is room for it.
const labelled = computed(() => !small.value)
const M = computed(() => ({ t: 14, r: labelled.value ? 120 : 14, b: 26, l: small.value ? 40 : 52 }))
const innerW = computed(() => Math.max(width.value - M.value.l - M.value.r, 10))
const innerH = computed(() => height.value - M.value.t - M.value.b)

const times = computed(() => props.trace.times.map((t) => new Date(t).getTime()))
const lines = computed(() => props.trace.series.map((s, i) => ({ ...s, color: COLOURS[i % COLOURS.length] })))
const drawn = computed(() => lines.value.filter((s) => !hidden.value.has(s.username)))
const top = computed(() => Math.max(...drawn.value.flatMap((s) => s.values.filter((v) => v != null)), 0))
const scale = computed(() => niceScale(top.value, small.value ? 3 : 4))
const span = computed(() => Math.max(times.value[times.value.length - 1] - times.value[0], 1))
const X = (i) => M.value.l + ((times.value[i] - times.value[0]) / span.value) * innerW.value
const Y = (v) => M.value.t + innerH.value - (v / scale.value.max) * innerH.value

function path(s) {
  let d = ''
  let pen = false
  s.values.forEach((v, i) => {
    if (v == null) {
      pen = false
      return
    }
    d += `${pen ? 'L' : 'M'}${X(i).toFixed(1)},${Y(v).toFixed(1)}`
    pen = true
  })
  return d
}
const end = (s) => {
  const i = s.values.length - 1
  return s.values[i] == null ? null : { x: X(i), y: Y(s.values[i]) }
}

// Names at the end of the lines, pushed apart so none sit on another.
const endLabels = computed(() => {
  const items = drawn.value
    .map((s) => ({ username: s.username, color: s.color, text: s.displayName.length > 14 ? `${s.displayName.slice(0, 13)}…` : s.displayName, x: (end(s)?.x ?? 0) + 10, y: (end(s)?.y ?? 0) + 4 }))
    .filter((l) => l.x > 10)
    .sort((a, b) => a.y - b.y)
  const gap = 14
  for (let i = 1; i < items.length; i++) if (items[i].y - items[i - 1].y < gap) items[i].y = items[i - 1].y + gap
  return items
})

// Time labels along the bottom: at each midnight (every few days when it is long) when the race is days long, at round hours when it is shorter.
const dayLong = computed(() => span.value > 36 * 3_600_000)
const xTicks = computed(() => {
  if (times.value.length < 2) return []
  const first = times.value[0]
  const last = times.value[times.value.length - 1]
  const fit = small.value ? 3 : 6
  const at = []
  if (dayLong.value) {
    const d = new Date(first)
    d.setHours(24, 0, 0, 0)
    for (let t = d.getTime(); t < last; ) {
      at.push(t)
      const next = new Date(t)
      next.setDate(next.getDate() + 1)
      t = next.getTime()
    }
  } else {
    const hour = 3_600_000
    const every = Math.max(1, Math.ceil(span.value / hour / fit))
    for (let t = Math.ceil(first / hour) * hour; t < last; t += every * hour) at.push(t)
  }
  const stride = Math.max(1, Math.ceil(at.length / fit))
  const label = (t) => (dayLong.value ? new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : new Date(t).toLocaleTimeString(undefined, { hour: 'numeric' }))
  const x = (t) => M.value.l + ((t - first) / span.value) * innerW.value
  const ticks = at.filter((_, i) => i % stride === 0).map((t) => ({ i: t, x: x(t), anchor: 'middle', label: label(t) })).filter((t) => t.x > M.value.l + 18 && t.x < width.value - M.value.r - 18)
  // A short race has no midnight to mark in the middle: say where it starts and ends instead.
  return ticks.length >= 2 ? ticks : [{ i: first, x: x(first), anchor: 'start', label: label(first) }, ...ticks, { i: last, x: x(last), anchor: 'end', label: label(last) }].filter((t, k, all) => k === 0 || k === all.length - 1 || ticks.includes(t)).filter((t, k, all) => k === 0 || t.label !== all[k - 1].label)
})

const changes = computed(() => leadChanges({ times: props.trace.times, series: drawn.value }))
const marks = computed(() => changes.value)
const swapText = computed(() => {
  const n = changes.value.length
  if (!n) return drawn.value.length > 1 ? 'The lead has not changed hands.' : ''
  const last = changes.value[n - 1]
  return `The lead changed hands ${n} ${n === 1 ? 'time' : 'times'}, most recently to ${last.displayName}.`
})

const focusName = computed(() => focus.value || hover.value?.nearest || '')
const whenText = (ms) => new Date(ms).toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric' })
function onMove(e) {
  const rect = e.currentTarget.getBoundingClientRect()
  const px = e.clientX - rect.left
  const py = e.clientY - rect.top
  const n = times.value.length
  if (!n) return
  let best = 0
  for (let i = 1; i < n; i++) if (Math.abs(X(i) - px) < Math.abs(X(best) - px)) best = i
  const rows = drawn.value
    .map((s) => ({ username: s.username, displayName: s.displayName, color: s.color, value: s.values[best] }))
    .filter((r) => r.value != null)
    .sort((a, b) => b.value - a.value)
  // The line the pointer is closest to, so it can be picked out.
  let nearest = ''
  let nearestGap = Infinity
  for (const r of rows) {
    const gap = Math.abs(Y(r.value) - py)
    if (gap < nearestGap) [nearest, nearestGap] = [r.username, gap]
  }
  hover.value = { x: X(best), rows, nearest, when: whenText(times.value[best]) }
}

function toggle(username) {
  const next = new Set(hidden.value)
  if (next.has(username)) next.delete(username)
  else if (drawn.value.length > 1) next.add(username)
  hidden.value = next
}

const summary = computed(() => {
  const best = [...lines.value].sort((a, b) => (b.values[b.values.length - 1] ?? 0) - (a.values[a.values.length - 1] ?? 0))[0]
  return best ? `How much each of ${lines.value.length} players gained over time. ${best.displayName} is in front with ${props.formatValue(best.values[best.values.length - 1] ?? 0)}.` : 'No gains yet.'
})
</script>
