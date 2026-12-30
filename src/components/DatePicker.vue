<template>
  <div ref="root" class="dp">
    <button ref="field" class="dp-field" type="button" :aria-expanded="open" :aria-label="label" @click="toggle">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5" /><path d="M3.5 10h17M8 3v4M16 3v4" /></svg>
      <span v-if="modelValue">{{ longDate(modelValue) }}</span>
      <span v-else class="dp-empty">{{ placeholder }}</span>
    </button>

    <!-- Floats over the page like a tooltip (not in the flow), so the window it is in never grows or clips it -->
    <Teleport to="body">
    <div v-if="open" ref="panel" class="dp-panel" :style="panelStyle" role="dialog" :aria-label="label">
      <!-- Quick picks: most start dates are a few days or weeks back -->
      <div v-if="quick.length" class="dp-quick">
        <button v-for="q in quick" :key="q.label" type="button" :class="{ on: q.value === modelValue }" @click="choose(q.value)">{{ q.label }}</button>
      </div>

      <div class="dp-head">
        <button type="button" class="dp-nav" :aria-label="mode === 'days' ? 'Previous month' : 'Previous year'" :disabled="prevOff" @click="step(-1)">‹</button>
        <button type="button" class="dp-title" :aria-label="mode === 'days' ? 'Pick another month or year' : 'Back to the days'" @click="mode = mode === 'days' ? 'months' : 'days'">
          {{ mode === 'days' ? `${MONTHS[view.m]} ${view.y}` : view.y }}
          <svg class="dp-chev" :class="{ up: mode === 'months' }" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
        </button>
        <button type="button" class="dp-nav" :aria-label="mode === 'days' ? 'Next month' : 'Next year'" :disabled="nextOff" @click="step(1)">›</button>
      </div>

      <div v-if="mode === 'months'" class="dp-months">
        <button v-for="(name, i) in MONTHS" :key="name" type="button" :class="{ on: view.y === picked.y && i === picked.m }" :disabled="monthOff(i)" @click="pickMonth(i)">{{ name.slice(0, 3) }}</button>
      </div>

      <template v-else>
        <div class="dp-week" aria-hidden="true"><span v-for="d in WEEK" :key="d">{{ d }}</span></div>
        <div class="dp-days">
          <template v-for="(cell, i) in cells" :key="i">
            <span v-if="!cell" />
            <button v-else type="button" :class="{ on: cell.value === modelValue, today: cell.value === todayValue }" :disabled="cell.off" :aria-label="longDate(cell.value)" :aria-pressed="cell.value === modelValue" @click="choose(cell.value)">{{ cell.day }}</button>
          </template>
        </div>
      </template>

      <button v-if="clearable && modelValue" type="button" class="dp-clear" @click="choose('')">Clear</button>
    </div>
    </Teleport>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

// A calendar for picking one day, as "YYYY-MM-DD" (the value a date box gives). The month and year are one click away (click the title),
// and the days that are not allowed (after `max`, before `min`) are dimmed. Floats under the field like a tooltip.
const props = defineProps({
  modelValue: { type: String, default: '' },
  max: { type: String, default: '' },
  min: { type: String, default: '' },
  label: { type: String, default: 'Pick a date' },
  placeholder: { type: String, default: 'Pick a date' },
  clearable: { type: Boolean, default: false },
  // Shortcuts above the calendar, as days back from today: [{ label, daysAgo }]
  shortcuts: { type: Array, default: () => [] },
})
const emit = defineEmits(['update:modelValue'])

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
const WEEK = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']
const pad = (n) => String(n).padStart(2, '0')
const toValue = (y, m, d) => `${y}-${pad(m + 1)}-${pad(d)}`
const parse = (v) => {
  const [y, m, d] = String(v || '').split('-').map(Number)
  return y && m && d ? { y, m: m - 1, d } : null
}
const longDate = (v) => {
  const p = parse(v)
  return p ? new Date(p.y, p.m, p.d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : ''
}
const now = new Date()
const todayValue = toValue(now.getFullYear(), now.getMonth(), now.getDate())

const open = ref(false)
const mode = ref('days')
const picked = computed(() => parse(props.modelValue) || { y: now.getFullYear(), m: now.getMonth(), d: now.getDate() })
const view = ref({ y: picked.value.y, m: picked.value.m })
watch(() => props.modelValue, () => (view.value = { y: picked.value.y, m: picked.value.m }))

const isOff = (value) => (!!props.max && value > props.max) || (!!props.min && value < props.min)
const cells = computed(() => {
  const { y, m } = view.value
  const lead = new Date(y, m, 1).getDay()
  const count = new Date(y, m + 1, 0).getDate()
  return [...Array(lead).fill(null), ...Array.from({ length: count }, (_, i) => ({ day: i + 1, value: toValue(y, m, i + 1), off: isOff(toValue(y, m, i + 1)) }))]
})
const monthOff = (i) => {
  const first = toValue(view.value.y, i, 1)
  const last = toValue(view.value.y, i, new Date(view.value.y, i + 1, 0).getDate())
  return (!!props.max && first > props.max) || (!!props.min && last < props.min)
}
const monthIndex = computed(() => view.value.y * 12 + view.value.m)
const prevOff = computed(() => {
  const lo = parse(props.min)
  return !!lo && (mode.value === 'days' ? monthIndex.value <= lo.y * 12 + lo.m : view.value.y <= lo.y)
})
const nextOff = computed(() => {
  const hi = parse(props.max)
  return !!hi && (mode.value === 'days' ? monthIndex.value >= hi.y * 12 + hi.m : view.value.y >= hi.y)
})
function step(dir) {
  if (mode.value === 'months') view.value = { ...view.value, y: view.value.y + dir }
  else {
    const i = monthIndex.value + dir
    view.value = { y: Math.floor(i / 12), m: ((i % 12) + 12) % 12 }
  }
}
function pickMonth(i) {
  view.value = { ...view.value, m: i }
  mode.value = 'days'
}
const quick = computed(() =>
  props.shortcuts
    .map((s) => {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - s.daysAgo)
      return { label: s.label, value: toValue(d.getFullYear(), d.getMonth(), d.getDate()) }
    })
    .filter((q) => !isOff(q.value)),
)

// The calendar sits under the field (above it when there is no room), kept inside the screen, and follows it when the page or the window scrolls.
const field = ref(null)
const panel = ref(null)
const panelStyle = ref({ top: '0px', left: '0px', visibility: 'hidden' })
function place() {
  if (!open.value || !field.value) return
  const r = field.value.getBoundingClientRect()
  const w = Math.min(320, window.innerWidth - 16)
  const h = panel.value?.offsetHeight || 0
  const vh = window.innerHeight
  let top = r.bottom + 8
  if (top + h > vh - 8) top = r.top - 8 - h >= 8 ? r.top - 8 - h : Math.max(8, vh - h - 8)
  panelStyle.value = { top: `${top}px`, left: `${Math.max(8, Math.min(r.left, window.innerWidth - w - 8))}px`, width: `${w}px` }
}
function toggle() {
  open.value = !open.value
  mode.value = 'days'
  if (open.value) {
    view.value = { y: picked.value.y, m: picked.value.m }
    panelStyle.value = { top: '0px', left: '0px', visibility: 'hidden' }
    nextTick(place)
  }
}
// The month or year changes how tall it is.
watch([mode, view, open], () => nextTick(place))
function choose(value) {
  emit('update:modelValue', value)
  open.value = false
}

const root = ref(null)
const onDoc = (e) => {
  if (open.value && !root.value?.contains(e.target) && !panel.value?.contains(e.target)) open.value = false
}
// Escape closes only the calendar, not the window it is in.
const onKey = (e) => {
  if (open.value && e.key === 'Escape') {
    open.value = false
    e.stopImmediatePropagation()
  }
}
onMounted(() => {
  document.addEventListener('pointerdown', onDoc)
  document.addEventListener('keydown', onKey, true)
  window.addEventListener('scroll', place, true)
  window.addEventListener('resize', place)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onDoc)
  document.removeEventListener('keydown', onKey, true)
  window.removeEventListener('scroll', place, true)
  window.removeEventListener('resize', place)
})
</script>
