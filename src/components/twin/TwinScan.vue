<template>
  <section class="tw-scan" aria-live="polite">
    <p class="tw-kicker">{{ line }}</p>
    <h1>Checking <b>{{ shown.toLocaleString('en-US') }}</b> {{ shown === 1 ? 'account' : 'accounts' }}</h1>
    <div class="tw-scan-field" aria-hidden="true">
      <span v-for="c in chips" :key="c.id" class="tw-chip" :style="c.style">{{ c.name }}</span>
    </div>
    <div class="tw-scan-bar" aria-hidden="true"><i :style="{ width: `${progress * 100}%` }" /></div>
    <button class="btn btn-ghost tw-skip" type="button" @click="finish">Skip</button>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'

// The wait while a twin is looked for: account names flicker past and the count climbs. It only dresses up an answer that is already here.
const props = defineProps({ names: { type: Array, default: () => [] }, total: { type: Number, default: 0 } })
const emit = defineEmits(['done'])

const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const LENGTH = reduced ? 600 : 2600
const progress = ref(0)
const chips = ref([])
const shown = computed(() => Math.round(progress.value * props.total))
const LINES = ['Analyzing your XP history…', 'Comparing your first 99…', 'Studying your questionable life choices…', 'Searching Gielinor for your twin…']
const line = computed(() => (progress.value >= 1 ? 'Match found' : LINES[Math.min(LINES.length - 1, Math.floor(progress.value * LINES.length))]))

let raf = 0
let spawn = 0
let started = 0
let id = 0
let done = false
function finish() {
  if (done) return
  done = true
  cancelAnimationFrame(raf)
  clearInterval(spawn)
  emit('done')
}
function tick(now) {
  started ||= now
  progress.value = Math.min(1, (now - started) / LENGTH)
  if (progress.value >= 1) return setTimeout(finish, 350)
  raf = requestAnimationFrame(tick)
}
onMounted(() => {
  raf = requestAnimationFrame(tick)
  if (reduced || !props.names.length) return
  spawn = setInterval(() => {
    const name = props.names[Math.floor(Math.random() * props.names.length)]
    const mine = ++id
    chips.value = [...chips.value.slice(-11), { id: mine, name, style: { left: `${4 + Math.random() * 72}%`, top: `${6 + Math.random() * 78}%` } }]
  }, 130)
})
onBeforeUnmount(() => {
  done = true
  cancelAnimationFrame(raf)
  clearInterval(spawn)
})
</script>
