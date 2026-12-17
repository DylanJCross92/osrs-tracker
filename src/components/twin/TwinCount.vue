<template>
  <span>{{ text }}</span>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

// A number that counts up from nothing when it appears. `format` turns the running number into text.
const props = defineProps({
  value: { type: Number, default: 0 },
  format: { type: Function, default: (n) => String(n) },
  delay: { type: Number, default: 300 },
  length: { type: Number, default: 1300 },
})
const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const now = ref(reduced ? props.value : 0)
const text = computed(() => props.format(now.value))
let raf = 0
onMounted(() => {
  if (reduced) return
  let t0 = 0
  const step = (t) => {
    t0 ||= t
    const p = Math.min(1, Math.max(0, (t - t0 - props.delay) / props.length))
    now.value = props.value * (1 - (1 - p) ** 3)
    if (p < 1) raf = requestAnimationFrame(step)
  }
  raf = requestAnimationFrame(step)
})
onBeforeUnmount(() => cancelAnimationFrame(raf))
</script>
