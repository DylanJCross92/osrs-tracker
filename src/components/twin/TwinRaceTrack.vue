<template>
  <div class="tm-track">
    <div class="tm-track-head">
      <p class="tm-clock" aria-hidden="true">{{ dateText }}</p>
      <button class="btn btn-ghost tm-play" type="button" @click="toggle">{{ playing ? 'Pause' : frame >= 1 ? 'Replay' : 'Play' }}</button>
    </div>
    <div class="tm-lanes">
      <span v-for="f in track.flags" :key="f.label" class="tm-flag" :style="{ '--at': f.at }" aria-hidden="true"><b>{{ f.label }}</b></span>
      <div v-for="lane in lanes" :key="lane.key" class="tm-lane" :class="lane.key" :style="{ '--p': lane.p }">
        <small>{{ lane.name }}</small>
        <div class="tm-run"><i class="tm-trail" /><span class="tm-runner"><span class="tw-face"><PlayerAvatar :name="lane.name" /></span></span></div>
      </div>
    </div>
    <input v-model.number="frame" class="tm-scrub" type="range" min="0" max="1" step="0.001" aria-label="Scrub through time" @input="stop">
    <p class="tm-verdict" role="status">{{ verdict }}</p>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import { raceTrack } from '@/utils/twin'

// Both accounts run through their real history on one clock: whoever got to each XP mark first is ahead on the track. It plays once when it
// comes into view; after that the slider lets you drag through time yourself.
const props = defineProps({
  chart: { type: Object, required: true },
  nameA: { type: String, default: '' },
  nameB: { type: String, default: '' },
  verdict: { type: String, default: '' },
})

const LENGTH = 8000
const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const track = computed(() => raceTrack(props.chart))
const frame = ref(reduced ? 1 : 0)
const playing = ref(false)
const here = computed(() => track.value.at(frame.value))
const lanes = computed(() => [
  { key: 'is-a', name: props.nameA, p: here.value.a.toFixed(4) },
  { key: 'is-b', name: props.nameB, p: here.value.b.toFixed(4) },
])
const dateText = computed(() => new Date(here.value.t).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }))

let raf = 0
let delay = 0
function stop() {
  cancelAnimationFrame(raf)
  clearTimeout(delay)
  playing.value = false
}
function play(wait = 0) {
  stop()
  if (reduced) {
    frame.value = 1
    return
  }
  if (frame.value >= 1) frame.value = 0
  playing.value = true
  delay = setTimeout(() => {
    const from = frame.value
    let t0 = 0
    const step = (now) => {
      t0 ||= now
      const p = from + (now - t0) / LENGTH
      frame.value = Math.min(1, p)
      if (p < 1) raf = requestAnimationFrame(step)
      else playing.value = false
    }
    raf = requestAnimationFrame(step)
  }, wait)
}
const toggle = () => (playing.value ? stop() : play())
onMounted(() => play(600))
onBeforeUnmount(stop)
</script>
