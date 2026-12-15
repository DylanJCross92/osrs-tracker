<template>
  <figure class="vsc">
    <div class="vsc-head">
      <div class="vsc-tabs" role="group" aria-label="What to chart">
        <button v-for="t in tabs" :key="t.key" type="button" :class="{ on: metric === t.key }" :aria-pressed="metric === t.key" :disabled="t.off" @click="metric = t.key">{{ t.label }}</button>
      </div>
      <ul class="vsc-legend" aria-label="Key">
        <li><i class="vsc-key is-a" aria-hidden="true" />{{ names.a }}</li>
        <li><i class="vsc-key is-b" aria-hidden="true" />{{ names.b }}</li>
      </ul>
    </div>

    <div class="vsc-stage">
      <svg ref="svg" class="vsc-svg" :viewBox="`0 0 ${W} ${H}`" role="img" :aria-label="summary" @pointermove="onMove" @pointerdown="onDown" @pointerleave="hover = null">
        <g class="vsc-bands" aria-hidden="true">
          <rect v-for="r in ribbon" :key="`b${r.from}`" :x="r.x" :y="PT" :width="r.w" :height="plotH" :class="`is-${r.who}`" />
        </g>
        <g class="vsc-grid">
          <g v-for="t in yTicks" :key="t.v">
            <line :x1="ML" :x2="W - MR" :y1="t.y" :y2="t.y" :class="{ zero: t.v === 0 }" />
            <text :x="ML - 8" :y="t.y + 4" text-anchor="end">{{ t.label }}</text>
          </g>
          <text v-for="t in xTicks" :key="t.l" :x="t.x" :y="PT + plotH + 34" text-anchor="middle">{{ t.l }}</text>
          <text class="vsc-title" :x="ML + plotW / 2" :y="H - 4" text-anchor="middle">{{ skill }} level</text>
          <text class="vsc-title" :x="14" :y="PT + plotH / 2" text-anchor="middle" :transform="`rotate(-90 14 ${PT + plotH / 2})`">{{ metric === 'xp' ? 'XP an hour' : 'Gp an hour' }}</text>
        </g>

        <g class="vsc-ribbon" aria-hidden="true">
          <rect v-for="r in ribbon" :key="r.from" :x="r.x" :y="PT + plotH + 8" :width="r.w" height="7" rx="2" :class="`is-${r.who}`" />
        </g>
        <text class="vsc-ribbon-label" :x="ML" :y="PT + plotH + 54" aria-hidden="true">Bar under the chart: who is ahead</text>

        <path :d="pathB" class="vsc-line is-b" />
        <path :d="pathA" class="vsc-line is-a" />

        <g v-if="at" class="vsc-pin">
          <line :x1="cx" :x2="cx" :y1="PT" :y2="PT + plotH" />
          <circle :cx="cx" :cy="y(val(at, 'a'))" r="6" class="is-a" />
          <rect :x="cx - 5.5" :y="y(val(at, 'b')) - 5.5" width="11" height="11" class="is-b" :transform="`rotate(45 ${cx} ${y(val(at, 'b'))})`" />
        </g>
        <g v-if="peek && hover !== level" class="vsc-peek">
          <line :x1="px" :x2="px" :y1="PT" :y2="PT + plotH" />
        </g>
      </svg>

      <div v-if="shown" class="vsc-tip" :class="{ flip: tipFlip }" :style="{ left: `${(tipX / W) * 100}%` }" aria-hidden="true">
        <b>{{ skill }} level {{ shown.level }}</b>
        <span class="is-a"><i />{{ names.a }} <em>{{ show(shown, 'a') }}</em></span>
        <span class="is-b"><i />{{ names.b }} <em>{{ show(shown, 'b') }}</em></span>
        <small>{{ leadText }}</small>
      </div>
    </div>

    <p v-if="metric === 'gp' && !hasGp" class="vsc-none">No gp figure for one of these, so there is nothing to chart.</p>
    <figcaption>Tap or drag on the chart to pick a level. The tinted background and the bar under it show who is ahead: <span class="is-a">{{ names.a }}</span>, <span class="is-b">{{ names.b }}</span>, or neither when they are within 5%.</figcaption>
  </figure>
</template>

<script setup>
import { computed, ref } from 'vue'
import { shortRate } from '@/utils/methodRates'
import { leader } from '@/data/comparisons'

const props = defineProps({
  curve: { type: Array, required: true },
  names: { type: Object, required: true },
  level: { type: Number, required: true },
  skill: { type: String, default: '' },
})
const emit = defineEmits(['update:level'])

const W = 860
const H = 340
const ML = 58
const MR = 14
const PT = 12
const PB = 82
const plotW = W - ML - MR
const plotH = H - PT - PB

// 1,500,000 -> '1.5M', 860,000 -> '860K': one compact form for both XP and gp.
const compact = (n) => (Math.abs(n) >= 1e6 ? `${+(Math.abs(n) / 1e6).toFixed(1)}M` : shortRate(Math.abs(n)))
const fmt = (v) => (v === 0 ? '0' : `${v < 0 ? '-' : ''}${compact(v)}`)

const hasGp = computed(() => props.curve.every((p) => p.a.gp != null && p.b.gp != null))
const metric = ref('xp')
const tabs = computed(() => [
  { key: 'xp', label: 'XP an hour', off: false },
  { key: 'gp', label: 'Gp an hour', off: !hasGp.value },
])
const val = (p, side) => (metric.value === 'xp' ? p[side].rate : p[side].gp ?? 0)
const show = (p, side) => (metric.value === 'xp' ? `${compact(p[side].rate)} XP/h` : `${fmt(p[side].gp ?? 0)} gp/h`)

const lo = computed(() => props.curve[0].level)
const hi = computed(() => props.curve[props.curve.length - 1].level)
const x = (level) => ML + (hi.value === lo.value ? 0 : ((level - lo.value) / (hi.value - lo.value)) * plotW)

// A round axis: the smallest step of 1, 2, 2.5 or 5 times a power of ten that gives four or five ticks.
function niceScale(min, max) {
  const span = Math.max(max - min, 1)
  const raw = span / 4
  const pow = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= raw)
  return { min: Math.floor(min / step) * step, max: Math.ceil(max / step) * step, step }
}
const scale = computed(() => {
  const all = props.curve.flatMap((p) => [val(p, 'a'), val(p, 'b')])
  return niceScale(Math.min(0, ...all), Math.max(0, ...all))
})
const y = (v) => PT + (1 - (v - scale.value.min) / (scale.value.max - scale.value.min || 1)) * plotH
const yTicks = computed(() => {
  const out = []
  for (let v = scale.value.min; v <= scale.value.max + 1e-9; v += scale.value.step) out.push({ v, y: y(v), label: fmt(v) })
  return out
})
const xTicks = computed(() => [lo.value, ...[10, 20, 30, 40, 50, 60, 70, 80, 90].filter((l) => l > lo.value + 3 && l < hi.value - 3), hi.value].map((l) => ({ l, x: x(l) })))

// A staircase: a rate holds for the whole of a level, then steps at the next.
function steps(side) {
  let d = ''
  props.curve.forEach((p, i) => {
    const yy = y(val(p, side))
    d += i === 0 ? `M${x(p.level)},${yy}` : `H${x(p.level)}V${yy}`
  })
  return d + `H${x(hi.value + 0.5)}`
}
const pathA = computed(() => steps('a'))
const pathB = computed(() => steps('b'))

// Who is ahead across the levels, as runs.
const ribbon = computed(() => {
  const runs = []
  for (const p of props.curve) {
    const who = leader(val(p, 'a'), val(p, 'b')) || 'tie'
    const last = runs[runs.length - 1]
    if (last && last.who === who) last.to = p.level
    else runs.push({ from: p.level, to: p.level, who })
  }
  return runs.map((r) => ({ ...r, x: x(r.from), w: Math.max(x(r.to + 1) - x(r.from), 2) }))
})

const hover = ref(null)
const at = computed(() => props.curve.find((p) => p.level === props.level) || null)
const peek = computed(() => hover.value != null)
const shown = computed(() => props.curve.find((p) => p.level === (hover.value ?? props.level)) || null)
const cx = computed(() => x(props.level))
const px = computed(() => (hover.value == null ? 0 : x(hover.value)))
const tipX = computed(() => (shown.value ? x(shown.value.level) : 0))
const tipFlip = computed(() => tipX.value > ML + plotW * 0.55)
const leadText = computed(() => {
  const p = shown.value
  if (!p) return ''
  const w = leader(val(p, 'a'), val(p, 'b'))
  return w ? `${props.names[w]} is ahead` : 'About level'
})

const svg = ref(null)
const levelAt = (e) => {
  const box = svg.value.getBoundingClientRect()
  const pxl = ((e.clientX - box.left) / box.width) * W
  return Math.min(Math.max(Math.round(lo.value + ((pxl - ML) / plotW) * (hi.value - lo.value)), lo.value), hi.value)
}
function onMove(e) {
  if (!svg.value) return
  const l = levelAt(e)
  if (e.buttons === 1) emit('update:level', l)
  hover.value = e.pointerType === 'mouse' ? l : null
}
function onDown(e) {
  if (!svg.value) return
  emit('update:level', levelAt(e))
}

const summary = computed(() => `Line chart of ${metric.value === 'xp' ? 'XP' : 'gp'} an hour by ${props.skill} level, ${props.names.a} against ${props.names.b}, levels ${lo.value} to ${hi.value}.`)
</script>
