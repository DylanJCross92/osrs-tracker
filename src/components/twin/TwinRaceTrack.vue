<template>
  <div class="tm-track">
    <div class="tm-modes" role="group" aria-label="Race mode">
      <button type="button" :aria-pressed="mode === 'equal'" :class="{ on: mode === 'equal' }" @click="setMode('equal')">Equal starting line</button>
      <button type="button" :aria-pressed="mode === 'real'" :class="{ on: mode === 'real' }" @click="setMode('real')">Real timeline</button>
    </div>
    <div class="tm-track-head">
      <p class="tm-clock" aria-hidden="true">{{ clockText }}</p>
      <div class="tm-controls">
        <button class="btn btn-ghost tm-play" type="button" @click="toggle">{{ playing ? 'Pause' : frame >= 1 ? 'Replay' : 'Play' }}</button>
        <button class="btn btn-ghost tm-play" type="button" @click="restart">Restart</button>
        <button class="btn btn-ghost tm-play tm-speed" type="button" :title="`Speed ${speed}×, press to change`" @click="nextSpeed">{{ speed }}×</button>
      </div>
    </div>
    <p class="tm-pop" :class="pop.kind" aria-hidden="true">{{ pop.text }}</p>
    <div class="tm-lanes">
      <span v-for="f in track.flags" :key="f.label" class="tm-flag" :style="{ '--at': f.at }" aria-hidden="true"><b>{{ f.label }}</b></span>
      <div v-for="lane in lanes" :key="lane.key" class="tm-lane" :class="[lane.key, { missing: lane.missing, lead: lane.lead }]" :style="{ '--p': lane.p }">
        <small>{{ lane.name }}<em v-if="lane.missing"> · not tracked yet</em></small>
        <div class="tm-run"><i class="tm-trail" /><span class="tm-runner"><span class="tw-face"><PlayerAvatar :name="lane.name" /></span></span></div>
      </div>
    </div>
    <input v-model.number="frame" class="tm-scrub" type="range" min="0" max="1" step="0.001" aria-label="Scrub through time" @input="stop">
    <p class="tm-race-note">{{ modeNote }}</p>
    <p class="tm-verdict" role="status">{{ verdict }}</p>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import { raceTrack } from '@/utils/twin'

// Both accounts run through their history on one clock. The default is an equal starting line (each from its own first tracked day, so an older account has
// no head start); the real timeline shows the actual dates. It plays once when it comes into view; the slider lets you drag through time yourself.
const props = defineProps({
  chart: { type: Object, required: true },
  nameA: { type: String, default: '' },
  nameB: { type: String, default: '' },
  verdict: { type: String, default: '' },
})

const BASE_LENGTH = 8000
const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const mode = ref('equal')
const speed = ref(1)
const track = computed(() => raceTrack(props.chart, mode.value))
const frame = ref(reduced ? 1 : 0)
const playing = ref(false)
const here = computed(() => track.value.at(frame.value))
const leader = computed(() => (here.value.xpA > here.value.xpB * 1.02 ? 'a' : here.value.xpB > here.value.xpA * 1.02 ? 'b' : ''))
const lanes = computed(() => [
  { key: 'is-a', name: props.nameA, p: here.value.a.toFixed(4), missing: here.value.missA, lead: leader.value === 'a' },
  { key: 'is-b', name: props.nameB, p: here.value.b.toFixed(4), missing: here.value.missB, lead: leader.value === 'b' },
])
const clockText = computed(() => {
  if (track.value.mode === 'equal') return `Day ${Math.round(here.value.t / 86_400_000).toLocaleString('en-US')}`
  return new Date(here.value.t).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
})
const modeNote = computed(() =>
  mode.value === 'equal'
    ? 'Both start on their own first tracked day. That is when we started tracking, not when the account was made, so either may already have had XP.'
    : 'Real dates. Before an account’s first tracked day it is shown as missing, not as zero.',
)

// Little events as they happen: a runner passing an XP mark, or the lead changing hands.
const pop = reactive({ text: '', kind: '' })
let popTimer = 0
const showPop = (text, kind) => {
  clearTimeout(popTimer)
  pop.text = text
  pop.kind = kind
  popTimer = setTimeout(() => (pop.text = ''), 1900)
}
let before = { a: 0, b: 0, leader: '' }
const passed = (p) => track.value.flags.filter((f) => p >= f.at).length
watch(frame, () => {
  const h = here.value
  const now = { a: passed(h.a), b: passed(h.b), leader: leader.value }
  if (playing.value) {
    if (now.leader && before.leader && now.leader !== before.leader) showPop(`${now.leader === 'a' ? props.nameA : props.nameB} takes the lead`, 'lead')
    else if (now.a > before.a) showPop(`${props.nameA} reaches ${track.value.flags[now.a - 1].label}`, 'a')
    else if (now.b > before.b) showPop(`${props.nameB} reaches ${track.value.flags[now.b - 1].label}`, 'b')
  }
  before = { a: now.a, b: now.b, leader: now.leader || before.leader }
})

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
    const length = BASE_LENGTH / speed.value
    let t0 = 0
    const step = (now) => {
      t0 ||= now
      const p = from + (now - t0) / length
      frame.value = Math.min(1, p)
      if (p < 1) raf = requestAnimationFrame(step)
      else playing.value = false
    }
    raf = requestAnimationFrame(step)
  }, wait)
}
const toggle = () => (playing.value ? stop() : play())
function restart() {
  frame.value = 0
  before = { a: 0, b: 0, leader: '' }
  play()
}
function nextSpeed() {
  speed.value = speed.value === 1 ? 2 : speed.value === 2 ? 4 : 1
  if (playing.value) play()
}
function setMode(next) {
  if (mode.value === next) return
  mode.value = next
  restart()
}
onMounted(() => play(600))
onBeforeUnmount(() => {
  stop()
  clearTimeout(popTimer)
})
</script>
