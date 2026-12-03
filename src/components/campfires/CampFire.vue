<template>
  <!-- A fire at one of its three sizes, or the logs alone when nothing has lit it -->
  <svg class="cf-art" :class="[lit ? `is-${look}` : 'is-out']" :width="size" :height="Math.round(size * 1.1)" viewBox="0 0 100 110" aria-hidden="true" focusable="false">
    <path v-for="(p, i) in parts" :key="`${look}-${i}`" :class="CLASSES[p.kind]" :d="p.d" :fill="p.line ? 'none' : p.fill" :stroke="p.line" :stroke-width="p.w" :stroke-linecap="p.line ? 'round' : undefined" :opacity="p.opacity" />
  </svg>
</template>

<script setup>
import { computed } from 'vue'
import { COLD_LOGS, FIRE_ART } from '@/data/campfireArt'

const props = defineProps({
  size: { type: Number, default: 100 },
  lit: { type: Boolean, default: true },
  // 'ember', 'campfire' or 'bonfire'.
  stage: { type: String, default: 'campfire' },
})
const CLASSES = { flame: 'cf-flame', mid: 'cf-flame is-mid', core: 'cf-flame is-core', glow: 'cf-glow', coal: 'cf-coal', fly: 'cf-fly' }
const look = computed(() => (FIRE_ART[props.stage] ? props.stage : 'campfire'))
const parts = computed(() => (props.lit ? FIRE_ART[look.value] : COLD_LOGS))
</script>
