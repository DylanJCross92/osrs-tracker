<template>
  <figure class="ioc">
    <figcaption>Chance of having had it, by {{ unit }} count</figcaption>
    <div class="ioc-body">
      <div class="ioc-y" aria-hidden="true"><span v-for="t in yTicks" :key="t" :style="{ bottom: `${t * 100}%` }">{{ t * 100 }}%</span></div>
      <!-- Reads out where the pointer (or the arrow keys) is -->
      <div ref="plot" class="ioc-plot" tabindex="0" role="img" :aria-label="summary" @pointermove="onPoint" @pointerleave="at = null" @pointerdown="onPoint" @keydown="onKey" @blur="at = null">
        <i v-for="t in yTicks" :key="t" class="ioc-grid" :style="{ bottom: `${t * 100}%` }" />
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
          <path class="ioc-area" :d="`${line} L100 100 L0 100 Z`" />
          <path class="ioc-line" :d="line" vector-effect="non-scaling-stroke" />
        </svg>
        <template v-if="you">
          <i class="ioc-dot" :style="{ left: `${you.x}%`, bottom: `${you.y}%` }" />
          <span class="ioc-you" :class="{ 'is-left': you.x > 60, 'is-under': you.y > 78, 'is-low': you.y < 25 && you.x <= 60 }" :style="{ left: `${you.x}%`, bottom: `${you.y}%` }">You · {{ kills.toLocaleString('en-US') }}</span>
        </template>
        <template v-if="hover">
          <i class="ioc-cross" :style="{ left: `${hover.x}%` }" />
          <i class="ioc-dot is-hover" :style="{ left: `${hover.x}%`, bottom: `${hover.y}%` }" />
          <span class="ioc-tip" :class="{ 'is-left': hover.x > 55 }" :style="{ left: `${hover.x}%` }"><b>{{ percentText(hover.chance) }}</b> by {{ hover.kills.toLocaleString('en-US') }} {{ unit }}{{ hover.kills === 1 ? '' : 's' }}</span>
        </template>
      </div>
    </div>
    <div class="ioc-x" aria-hidden="true">
      <span style="left: 0">0</span>
      <span v-for="t in xTicks" :key="t" :style="{ left: `${(t / max) * 100}%` }">{{ t.toLocaleString('en-US') }}</span>
    </div>
  </figure>
</template>

<script setup>
import { computed, ref } from 'vue'
import { chanceByNow, killsForChance, percentText } from '@/utils/itemGoals'

// The chance of having had at least one drop against the number of kills (or raids) done, with a mark where you are. One line, one axis.
const props = defineProps({
  rate: { type: Number, required: true },
  // Your count, or null when it is not known.
  kills: { type: Number, default: null },
  unit: { type: String, default: 'kill' },
})

const yTicks = [0, 0.5, 0.9]
const half = computed(() => killsForChance(props.rate, 0.5))
const nine = computed(() => killsForChance(props.rate, 0.9))
const xTicks = computed(() => [half.value, nine.value])
// Out past the 90% mark, and as far as your own count while that still shows something (far beyond it the line is flat).
const max = computed(() => Math.ceil(Math.max(nine.value * 1.2, Math.min((props.kills || 0) * 1.15, props.rate * 6))))

const xOf = (kills) => Math.min(100, (kills / max.value) * 100)
const line = computed(() =>
  Array.from({ length: 61 }, (_, i) => {
    const k = (max.value * i) / 60
    return `${i ? 'L' : 'M'}${((i / 60) * 100).toFixed(2)} ${(100 - chanceByNow(props.rate, k) * 100).toFixed(2)}`
  }).join(' '),
)
const point = (kills) => ({ kills, x: xOf(kills), y: chanceByNow(props.rate, kills) * 100, chance: chanceByNow(props.rate, kills) })
const you = computed(() => (props.kills == null ? null : point(props.kills)))

const plot = ref(null)
// The count being read, or null.
const at = ref(null)
const hover = computed(() => (at.value == null ? null : point(at.value)))
const clamp = (k) => Math.max(0, Math.min(max.value, Math.round(k)))
function onPoint(e) {
  const box = plot.value.getBoundingClientRect()
  if (box.width) at.value = clamp(((e.clientX - box.left) / box.width) * max.value)
}
function onKey(e) {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
  e.preventDefault()
  at.value = clamp((at.value ?? props.kills ?? half.value) + (e.key === 'ArrowRight' ? 1 : -1) * Math.max(1, Math.round(max.value / 40)))
}
const summary = computed(
  () => `Half of players have it by ${half.value.toLocaleString('en-US')} ${props.unit}s and 9 in 10 by ${nine.value.toLocaleString('en-US')}.${you.value ? ` At your ${props.kills.toLocaleString('en-US')}, ${percentText(you.value.chance)} would have it.` : ''}`,
)
</script>
