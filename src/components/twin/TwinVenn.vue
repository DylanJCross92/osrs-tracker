<template>
  <figure class="tw-venn" :class="{ go: started, idle }" :style="{ '--from-a': `${fromA}px`, '--from-b': `${fromB}px` }">
    <div class="tw-venn-art">
      <svg viewBox="0 0 360 240" role="img" :aria-label="idle ? 'Two circles that overlap' : `${nameA} and ${nameB} overlap by ${Math.round(score)} percent`">
        <circle class="tw-ca" :cx="cxA" cy="120" :r="R" />
        <circle class="tw-cb" :cx="cxB" cy="120" :r="R" />
        <path class="tw-lens" :d="lens" />
      </svg>
      <div class="tw-venn-score">
        <b v-if="idle">?</b>
        <b v-else>{{ shown }}%</b>
        <span>{{ idle ? 'your twin' : caption }}</span>
      </div>
    </div>
    <figcaption v-if="!idle && showNames" class="tw-venn-names">
      <span class="tw-who is-a"><span class="tw-face"><PlayerAvatar :name="nameA" /></span><b>{{ nameA }}</b></span>
      <span class="tw-who is-b"><b>{{ nameB }}</b><span class="tw-face"><PlayerAvatar :name="nameB" /></span></span>
    </figcaption>
  </figure>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import { circleGap, lensPath } from '@/utils/twin'

// Two circles that slide together and stop as far apart as the match says (a near-perfect match is almost one circle), with the percentage counting up.
// `play` starts the slide; `idle` is the landing page's drifting pair with a question mark.
const props = defineProps({
  nameA: { type: String, default: '' },
  nameB: { type: String, default: '' },
  score: { type: Number, default: 0 },
  play: { type: Boolean, default: true },
  idle: { type: Boolean, default: false },
  showNames: { type: Boolean, default: true },
  caption: { type: String, default: 'overlap' },
})
const emit = defineEmits(['landed'])

const R = 96
const gap = computed(() => circleGap(props.idle ? 55 : props.score, R))
const cxA = computed(() => 180 - gap.value / 2)
const cxB = computed(() => 180 + gap.value / 2)
const lens = computed(() => lensPath(cxA.value, cxB.value, 120, R))
// They start side by side at the edges of the box and slide in.
const fromA = computed(() => 96 - cxA.value)
const fromB = computed(() => 264 - cxB.value)

const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const started = ref(false)
const shown = ref(0)
let raf = 0
let timer = 0

function start() {
  if (started.value) return
  started.value = true
  const target = Math.round(props.score)
  if (reduced) {
    shown.value = target
    emit('landed')
    return
  }
  const DELAY = 500
  const LENGTH = 1500
  let t0 = 0
  const step = (now) => {
    t0 ||= now
    const p = Math.min(1, Math.max(0, (now - t0 - DELAY) / LENGTH))
    shown.value = Math.round(target * (1 - (1 - p) ** 3))
    if (p < 1) raf = requestAnimationFrame(step)
    else emit('landed')
  }
  raf = requestAnimationFrame(step)
}
onMounted(() => {
  if (props.idle) started.value = true
  else if (props.play) timer = setTimeout(start, 60)
})
watch(() => props.play, (on) => on && !props.idle && start())
onBeforeUnmount(() => {
  cancelAnimationFrame(raf)
  clearTimeout(timer)
})
</script>
