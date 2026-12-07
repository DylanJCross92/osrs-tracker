<template>
  <span ref="rootEl" class="mrb" @mouseenter="show" @mouseleave="open = false">
    <!-- A method whose rate climbs with level shows its range over these levels: solid to the rate at the first level, lighter up to the last -->
    <span ref="barEl" class="mpick-bar is-range" :aria-label="summary">
      <span class="mpick-bar-lo" :style="{ width: `${(span.min / max) * 100}%` }" />
      <span v-if="span.max > span.min" class="mpick-bar-hi" :style="{ left: `${(span.min / max) * 100}%`, width: `${((span.max - span.min) / max) * 100}%` }" />
    </span>
    <span v-if="key" class="mpick-bar-key"><span><i class="is-lo" aria-hidden="true" />{{ key.lo }} at Lv {{ key.from }}</span><span><i class="is-hi" aria-hidden="true" />{{ key.hi }} at Lv {{ key.to }}</span></span>
    <!-- Hover: the steps over the levels being planned (a few, evenly spread), and where the method starts and tops out -->
    <span v-if="steps.length > 1" ref="bubble" class="mrb-tip" :class="{ 'is-open': open }" :style="place" role="tooltip">
      <b>{{ method.runBased ? 'XP/day by level' : 'XP/hr by level' }}</b>
      <span v-for="s in shown" :key="s.level" class="mrb-row"><span>Lv {{ s.label }}</span><b>{{ shortRate(s.rate * mult) }}</b></span>
      <span v-if="whole" class="mrb-note">Whole method: {{ whole }}</span>
    </span>
  </span>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { hasTiers, rateAt, rateRange, rateRangeBetween, rateSteps, shortRate } from '@/utils/methodRates'
import { formatNum } from '@/utils/planner'

// The xp an hour bar in the method list, for a method with one rate or a rate that climbs with level (see utils/methodRates.js).
const props = defineProps({
  method: { type: Object, required: true },
  // The levels being planned; the bar covers them (the method's own levels when not given).
  fromLevel: { type: Number, default: null },
  toLevel: { type: Number, default: null },
  // The rate a full bar stands for (the biggest in the list).
  max: { type: Number, required: true },
})

const hasLevels = computed(() => props.fromLevel != null && props.toLevel != null && props.toLevel > props.fromLevel)
const span = computed(() => {
  if (!hasTiers(props.method)) return { min: props.method.xpPerHour, max: props.method.xpPerHour }
  return hasLevels.value ? rateRangeBetween(props.method, props.fromLevel, props.toLevel - 1) : rateRange(props.method)
})
// Farming runs are paced by the calendar, so their rates are shown for a day (the table holds them per hour of calendar time).
const mult = computed(() => (props.method.runBased ? 24 : 1))
const last = computed(() => props.method.maxLevel ?? 99)
// The first and last level covered here (the plan's levels within the method's own) and the rate at each.
const key = computed(() => {
  if (!hasTiers(props.method) || !(span.value.max > span.value.min)) return null
  const from = Math.max(hasLevels.value ? props.fromLevel : props.method.minLevel, props.method.minLevel)
  const to = Math.min(hasLevels.value ? props.toLevel - 1 : last.value, last.value)
  return to > from ? { from, to, lo: shortRate(rateAt(props.method, from) * mult.value), hi: shortRate(rateAt(props.method, to) * mult.value) } : null
})
// Every step of the method with the levels it covers ("30-34"), and whether it falls inside the levels being planned.
const steps = computed(() => {
  const all = rateSteps(props.method)
  return all.map((s, i) => {
    const end = (all[i + 1]?.level ?? last.value + 1) - 1
    const label = end > s.level ? `${s.level}-${end}` : props.method.maxLevel == null && i === all.length - 1 ? `${s.level}+` : `${s.level}`
    return { ...s, label, in: !hasLevels.value || (s.level <= props.toLevel - 1 && end >= props.fromLevel) }
  })
})
// The steps worth listing: those over the planned levels, at most 6 spread evenly (first and last always in).
const MAX_ROWS = 6
const shown = computed(() => {
  const list = steps.value.filter((s) => s.in)
  if (list.length <= MAX_ROWS) return list
  const keep = new Set(Array.from({ length: MAX_ROWS }, (_, i) => Math.round((i * (list.length - 1)) / (MAX_ROWS - 1))))
  return list.filter((_, i) => keep.has(i))
})
// Where the whole method starts and ends, when the list above is only part of it.
const whole = computed(() => {
  const all = steps.value
  if (!all.length || all.every((s) => s.in)) return ''
  return `${shortRate(all[0].rate * mult.value)} at Lv ${all[0].level} to ${shortRate(all[all.length - 1].rate * mult.value)} at Lv ${all[all.length - 1].level}`
})
const summary = computed(() => {
  const r = span.value
  const unit = props.method.runBased ? 'xp/day' : 'xp/h'
  const f = (n) => formatNum(Math.round(n * mult.value))
  const base = r.max > r.min ? `${f(r.min)} ${unit} at the first level, ${f(r.max)} at the last` : `${f(r.min)} ${unit}`
  return steps.value.length > 1 ? `${base}. By level: ${steps.value.map((s) => `${s.level}: ${shortRate(s.rate * mult.value)}`).join(', ')}` : base
})

// The note is placed against the window, so a scrolling list or a modal never cuts it off: below the bar, or above when there is no room.
const rootEl = ref(null)
const barEl = ref(null)
const bubble = ref(null)
const open = ref(false)
const place = ref({})
async function show() {
  if (steps.value.length < 2) return
  open.value = true
  place.value = { visibility: 'hidden' }
  await nextTick()
  const r = rootEl.value?.getBoundingClientRect()
  const b = bubble.value?.getBoundingClientRect()
  if (!r || !b) return
  const up = window.innerHeight - r.bottom < b.height + 16 && r.top > b.height + 16
  const left = Math.min(Math.max(8, r.left - 6), window.innerWidth - b.width - 8)
  place.value = up ? { left: `${left}px`, bottom: `${window.innerHeight - r.top + 8}px`, top: 'auto' } : { left: `${left}px`, top: `${r.bottom + 6}px` }
}
</script>
