<template>
  <div class="spark">
    <!-- The answer first: the week's total, large, with what it is under it -->
    <div class="spark-head">
      <b class="spark-total" :class="{ 'stat-gain': total > 0 }">{{ total > 0 ? `+${total.toLocaleString('en-US')}` : '-' }}</b>
      <span class="spark-cap">XP gained · last 7 days<template v-if="best"> · best day <b>{{ best.label }}</b></template></span>
    </div>
    <div class="spark-plot" @mouseleave="active = -1">
      <svg :viewBox="`0 0 ${W} ${H}`" class="spark-svg" role="img" :aria-label="`XP gained per day, last 7 days: ${total.toLocaleString('en-US')} total`">
        <defs>
          <linearGradient id="sparkFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#7cb869" stop-opacity="0.38" />
            <stop offset="100%" stop-color="#7cb869" stop-opacity="0" />
          </linearGradient>
        </defs>
        <!-- One quiet baseline instead of a grid -->
        <line :x1="0" :x2="W" :y1="H - padB" :y2="H - padB" class="spark-base" />
        <path v-if="points.length > 1" :d="areaPath" fill="url(#sparkFill)" />
        <path v-if="points.length > 1" :d="linePath" class="spark-line" />
        <line v-if="activePoint" :x1="activePoint.x" :x2="activePoint.x" :y1="padT" :y2="H - padB" class="spark-guide" />
        <!-- Marks only where they say something: the best day, today, and the day under the pointer -->
        <circle v-for="(p, i) in marked" :key="`dot-${p.label}`" :cx="p.x" :cy="p.y" :r="p.i === active ? 5 : p.i === last ? 4.5 : 3.5" class="spark-dot" :class="{ 'is-active': p.i === active, 'is-today': p.i === last }" />
        <text v-if="best && active < 0" :x="best.x" :y="Math.max(best.y - 9, 9)" text-anchor="middle" class="spark-peak">{{ formatXp(best.xp) }}</text>
        <text v-for="(p, i) in points" :key="p.label" :x="p.x" :y="H - 5" text-anchor="middle" class="spark-label" :class="{ 'is-active': active === i, 'is-today': i === last }">{{ p.label }}</text>
        <!-- One wide hit area per day, so hovering anywhere in the column (or tapping it) shows that day. -->
        <rect v-for="(p, i) in points" :key="`hit-${p.label}`" :x="p.x - step / 2" y="0" :width="step" :height="H" class="spark-hit" tabindex="0" :aria-label="`${p.label}: ${p.xp > 0 ? '+' + p.xp.toLocaleString('en-US') + ' XP' : 'no XP'}`" @mouseenter="active = i" @focus="active = i" @blur="active = -1" @pointerdown="active = i" @click="$emit('select', p)" @keydown.enter.prevent="$emit('select', p)" @keydown.space.prevent="$emit('select', p)" />
      </svg>
      <div v-if="activePoint" class="spark-tip" :style="{ left: tipLeft + '%', top: tipTop + '%' }" role="status">
        <small>{{ activePoint.label }}</small>
        <b :class="{ 'stat-gain': activePoint.xp > 0 }">{{ activePoint.xp > 0 ? `+${activePoint.xp.toLocaleString('en-US')} XP` : 'No XP' }}</b>
        <span v-for="s in activePoint.topSkills || []" :key="s.skill" class="spark-tip-skill"><img :src="skillIconSrc(s.skill)" alt="" width="14" height="14" />{{ s.skill }} <b class="stat-gain">+{{ formatXp(s.xp) }}</b></span>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { skillIconSrc, formatXp } from '@/utils/osrsSkills'

// The week's XP per day as a small area chart: the total on top, a smooth line with marks only on the best day and today, and the day names under it.
// days: [{ label: 'Mon', xp: 12345, topSkills }, ...] oldest → newest
const props = defineProps({ days: { type: Array, required: true } })
defineEmits(['select'])
const W = 360
const H = 120
const padT = 18
const padB = 24

const active = ref(-1)
const step = computed(() => W / props.days.length)
const total = computed(() => props.days.reduce((s, d) => s + d.xp, 0))
const last = computed(() => props.days.length - 1)
// Points sit at the centre of equal columns, so the gap from the edge to the first and last point is half the gap between points and the day names centre under each.
const points = computed(() => {
  const max = Math.max(...props.days.map((d) => d.xp), 1)
  return props.days.map((d, i) => ({
    ...d,
    i,
    x: (i + 0.5) * step.value,
    y: padT + (1 - d.xp / max) * (H - padT - padB - 4),
  }))
})
const activePoint = computed(() => points.value[active.value] || null)
// The best day, when there is one: the biggest gain (the latest of equal ones), and only when it is more than the others.
const best = computed(() => {
  const top = points.value.reduce((a, b) => (b.xp >= a.xp ? b : a), points.value[0])
  return top && top.xp > 0 && points.value.some((p) => p.xp < top.xp) ? top : null
})
const marked = computed(() => {
  const set = new Map()
  if (best.value) set.set(best.value.i, best.value)
  if (points.value.length) set.set(last.value, points.value[last.value])
  if (activePoint.value) set.set(active.value, activePoint.value)
  return [...set.values()]
})
// The tooltip sits above the dot, kept inside the chart at the first and last day.
const tipLeft = computed(() => Math.min(Math.max(((activePoint.value?.x ?? 0) / W) * 100, 20), 80))
const tipTop = computed(() => ((activePoint.value?.y ?? 0) / H) * 100)

// A smooth line through the days that never dips below or above them (monotone cubic), so a quiet day does not swing under the baseline.
function smooth(pts) {
  const n = pts.length
  if (n < 2) return ''
  const dx = []
  const m = []
  for (let i = 0; i < n - 1; i++) {
    dx.push(pts[i + 1].x - pts[i].x)
    m.push((pts[i + 1].y - pts[i].y) / dx[i])
  }
  const t = [m[0]]
  for (let i = 1; i < n - 1; i++) t.push(m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2)
  t.push(m[n - 2])
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) {
      t[i] = 0
      t[i + 1] = 0
      continue
    }
    const a = t[i] / m[i]
    const b = t[i + 1] / m[i]
    const s = a * a + b * b
    if (s > 9) {
      const k = 3 / Math.sqrt(s)
      t[i] = k * a * m[i]
      t[i + 1] = k * b * m[i]
    }
  }
  let d = `M${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3
    d += ` C${(pts[i].x + h).toFixed(1)} ${(pts[i].y + t[i] * h).toFixed(1)} ${(pts[i + 1].x - h).toFixed(1)} ${(pts[i + 1].y - t[i + 1] * h).toFixed(1)} ${pts[i + 1].x.toFixed(1)} ${pts[i + 1].y.toFixed(1)}`
  }
  return d
}
const linePath = computed(() => smooth(points.value))
const areaPath = computed(() => {
  const base = H - padB
  const first = points.value[0]
  const lastPt = points.value[points.value.length - 1]
  return `${linePath.value} L${lastPt.x.toFixed(1)} ${base} L${first.x.toFixed(1)} ${base} Z`
})
</script>
