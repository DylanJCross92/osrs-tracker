<template>
  <div ref="box" class="wlx">
    <p class="wlx-note">Example numbers, real slides. Boss and clue slides show when the hiscores list them for you.</p>
    <!-- Every slide at once, dealt as fans. Pointing at one (or tapping it) brings it to the front. -->
    <ul class="wlx-fan" :style="fanStyle" @mouseleave="active = null">
      <li v-for="(s, i) in SLIDES" :key="s.slide" tabindex="0" :class="{ 'is-up': active === i }" :style="place(i)" @mouseenter="active = i" @focus="active = i" @click="active = i" @blur="active = null">
        <!-- The picture of the slide; the words beside it say what it is, so a screen reader skips the made-up figures -->
        <div class="wlx-frame" aria-hidden="true" inert>
          <div class="wr-stage" :class="`is-${s.slide}`">
            <header class="wr-head">
              <span class="wr-eyebrow">{{ s.name }}</span>
              <span class="wlx-eg">Example</span>
            </header>
            <div class="wr-slide"><WrappedSlide :slide="s.slide" :data="data" still /></div>
          </div>
        </div>
        <span class="wlx-sr">{{ s.name }}: {{ s.text }}</span>
      </li>
    </ul>
    <p class="wlx-cap" aria-hidden="true">
      <template v-if="active != null"><b>{{ SLIDES[active].name }}</b> {{ SLIDES[active].text }}</template>
      <template v-else>Point at a slide, or tap it, to bring it forward.</template>
    </p>
  </div>
</template>

<script setup>
import '@/assets/css/wrapped.css'
import '@/assets/css/wrapped-examples.css'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import WrappedSlide from '@/components/wrapped/WrappedSlide.vue'
import { exampleWrapped } from '@/data/wrappedExample'

const props = defineProps({ year: { type: Number, required: true } })
const data = exampleWrapped(props.year)

const SLIDES = [
  { slide: 'xp', name: 'XP gained', text: 'Your whole year in one number, month by month.' },
  { slide: 'skill', name: 'Skill of the year', text: 'The skill that took most of your time.' },
  { slide: 'day', name: 'Biggest day', text: 'The one session you will remember.' },
  { slide: 'streak', name: 'Longest streak', text: 'Days in a row you showed up.' },
  { slide: 'levels', name: 'Levels gained', text: 'Every level you picked up along the way.' },
  { slide: 'nines', name: 'Your 99s', text: 'Each one celebrated, with the day it landed.' },
  { slide: 'milestones', name: 'Big milestones', text: '10M, 100M, max total and more, in order.' },
  { slide: 'bosses', name: 'Boss log', text: 'Your kill counts, boss by boss.' },
  { slide: 'extras', name: 'Clues and minigames', text: 'Clue scrolls by tier, collections logged and more.' },
  { slide: 'persona', name: 'Who you are', text: 'A player type earned by how you trained.' },
]

// Five to a fan, two on a phone. The cards are drawn at the story's size and shrunk to whatever fills the width; each overlaps its neighbour a
// little, tilts and drops further the further it is from the middle of its fan.
const CARD = { w: 380, h: 540 }
const STEP = 0.93
const box = ref(null)
const width = ref(1100)
const tall = ref(900)
const active = ref(null)
const cols = computed(() => (width.value < 600 ? 2 : 5))
// Room is left at the sides for the tilt of the outer cards. With five to a fan, both fans are also kept inside the height of the window.
const scale = computed(() => {
  const across = (width.value - (cols.value === 2 ? 28 : 64)) / (CARD.w * (1 + (cols.value - 1) * STEP))
  const down = cols.value === 2 ? Infinity : Math.max(0.5, (tall.value - 190) / (CARD.h * 2 - 12))
  return Math.min(0.7, across, down)
})
const fanStyle = computed(() => ({ '--s': scale.value, gridTemplateColumns: `repeat(${cols.value}, ${CARD.w * scale.value * STEP}px)`, paddingRight: `${CARD.w * scale.value * (1 - STEP)}px` }))
function place(i) {
  const col = i % cols.value
  const off = col - (cols.value - 1) / 2
  // The card brought forward grows to a readable size (never wider than the page), shifted in from the edge so none of it is cut off.
  const w = CARD.w * scale.value
  const up = Math.min(Math.max(1.12, 0.82 / scale.value), (width.value - 8) / w)
  const centre = (width.value - w * (1 + (cols.value - 1) * STEP)) / 2 + col * w * STEP + w / 2
  const half = (w * up) / 2
  const shift = Math.min(Math.max(centre, half + 4), width.value - half - 4) - centre
  return {
    '--r': `${off * 2.6}deg`,
    '--y': `${Math.round(off * off * 5 * (scale.value / 0.65))}px`,
    '--up': up,
    '--dx': `${Math.round(shift)}px`,
    '--dy': `${Math.round((i < cols.value ? 0.3 : -0.3) * CARD.h * scale.value * (up - 1))}px`,
    marginTop: i < cols.value ? '0' : `${-Math.round(12 * scale.value)}px`,
  }
}

let watching = null
function measure() {
  width.value = box.value?.clientWidth || width.value
  tall.value = window.innerHeight || tall.value
}
onMounted(() => {
  measure()
  window.addEventListener('resize', measure)
  if (typeof ResizeObserver === 'undefined') return
  watching = new ResizeObserver(measure)
  watching.observe(box.value)
})
onBeforeUnmount(() => {
  watching?.disconnect()
  window.removeEventListener('resize', measure)
})
</script>
