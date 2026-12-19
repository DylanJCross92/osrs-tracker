<template>
  <!-- Very faint, up in a corner behind everything, so each slide is told apart at a glance without anything to read through -->
  <img v-if="src" :key="src" class="wr-backdrop" :class="{ 'is-pixel': !!skill }" :src="src" alt="" loading="lazy" @error="$event.target.style.display = 'none'" />
</template>

<script setup>
import { computed } from 'vue'
import { gameImage } from '@/utils/gameImage'
import { skillIconSrc } from '@/utils/osrsSkills'
import { BACKDROP_ART } from '@/utils/wrappedLooks'

const props = defineProps({
  slide: { type: String, required: true },
  data: { type: Object, required: true },
})

const skill = computed(() => {
  const w = props.data
  if (props.slide === 'skill') return w.skills[0]?.skill || ''
  if (props.slide === 'day') return w.bestDay?.skill || ''
  return props.slide === 'levels' ? 'Overall' : ''
})
const src = computed(() => {
  if (skill.value) return skillIconSrc(skill.value)
  return BACKDROP_ART[props.slide] ? gameImage('art', BACKDROP_ART[props.slide]) : ''
})
</script>
