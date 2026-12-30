<template>
  <svg v-if="d" class="cr-spark" viewBox="0 0 96 28" width="96" height="28" aria-hidden="true" focusable="false">
    <path :d="d" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" />
    <circle :cx="last.x" :cy="last.y" r="2.4" fill="currentColor" />
  </svg>
</template>

<script setup>
import { computed } from 'vue'

// A small line of one player's gain over the race, drawn to its own height (the big chart is where players are compared).
const props = defineProps({ values: { type: Array, required: true } })

const points = computed(() => {
  const vals = props.values
  const top = Math.max(...vals.filter((v) => v != null), 0)
  if (vals.length < 2 || top <= 0) return []
  return vals.map((v, i) => (v == null ? null : { x: 2 + (i / (vals.length - 1)) * 92, y: 26 - (v / top) * 24 }))
})
const d = computed(() => {
  let out = ''
  let pen = false
  for (const p of points.value) {
    if (!p) pen = false
    else {
      out += `${pen ? 'L' : 'M'}${p.x.toFixed(1)},${p.y.toFixed(1)}`
      pen = true
    }
  }
  return out
})
const last = computed(() => [...points.value].reverse().find(Boolean) || { x: 0, y: 0 })
</script>
