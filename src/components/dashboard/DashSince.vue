<template>
  <section v-if="show && recap" class="dash-since" aria-label="Since your last visit">
    <p class="dash-since-text">
      <b>Since you were last here</b><span class="dash-since-ago"> ({{ ago }})</span>
      <span v-if="recap.xp > 0" class="dash-since-bit"><b class="stat-gain">+{{ formatXp(recap.xp) }} XP</b></span>
      <span v-if="recap.levels.length" class="dash-since-bit">
        <b>{{ levelCount }} {{ levelCount === 1 ? 'level' : 'levels' }} gained</b>:
        <template v-for="(l, i) in recap.levels.slice(0, 3)" :key="l.skill"><img :src="skillIconSrc(l.skill)" alt="" width="15" height="15" />{{ l.skill }} {{ l.level }}<template v-if="i < Math.min(recap.levels.length, 3) - 1">, </template></template><template v-if="recap.levels.length > 3"> and {{ recap.levels.length - 3 }} more</template>
      </span>
      <span v-if="recap.records" class="dash-since-bit"><b>{{ recap.records }} new {{ recap.records === 1 ? 'record' : 'records' }}</b></span>
      <span v-if="recap.achievements" class="dash-since-bit"><b>{{ recap.achievements }} {{ recap.achievements === 1 ? 'achievement' : 'achievements' }}</b></span>
    </p>
    <button class="dash-since-x" type="button" aria-label="Dismiss" title="Dismiss" @click="show = false">
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
    </button>
  </section>
</template>

<script setup>
import { computed, ref } from 'vue'
import { formatXp, skillIconSrc } from '@/utils/osrsSkills'
import { sinceLastVisit } from '@/utils/sinceVisit'

// `since` is when the visit being compared with began (epoch ms, or null). The rest is the player's own data.
const props = defineProps({
  since: { type: Number, default: null },
  tracked: { type: Array, default: () => [] },
  latest: { type: Object, default: null },
  records: { type: Array, default: () => [] },
  timeline: { type: Array, default: () => [] },
})
const show = ref(true)
const recap = computed(() => sinceLastVisit({ since: props.since, tracked: props.tracked, latest: props.latest, records: props.records, timeline: props.timeline }))
const levelCount = computed(() => (recap.value?.levels || []).reduce((n, l) => n + l.gained, 0))
const ago = computed(() => {
  const days = Math.round((Date.now() - props.since) / 86_400_000)
  return days <= 1 ? 'yesterday' : `${days} days ago`
})
</script>
