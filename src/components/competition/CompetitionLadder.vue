<template>
  <!-- The leaders as a ladder: each one on a line down the page, with how far apart they are written on the line between them. -->
  <ol class="cr-ladder" :aria-label="label">
    <template v-for="(r, i) in top" :key="r.username">
      <li v-if="i" class="cr-rung-gap" :style="{ '--stretch': stretch(i) }">
        <span class="cr-gap"><b>{{ gapOf(i) > 0 ? `${formatXp(gapOf(i))} XP` : 'Level' }}</b><em v-if="gapOf(i) > 0">apart</em></span>
      </li>
      <li class="cr-rung" :class="{ 'is-lead': i === 0 }">
        <RouterLink class="cr-rung-avatar" :to="route(r)" :aria-label="`Open ${r.displayName}'s profile`"><ThemedAvatar frame="cr-rung-frame" :name="r.username" /></RouterLink>
        <span class="cr-rung-text">
          <RouterLink class="cr-rung-name" :to="route(r)">{{ r.displayName }}</RouterLink>
          <OffHiscoresTag :name="r.username" />
          <small v-if="i === 0">{{ lead }}</small>
          <small v-else>{{ ordinal(i + 1) }}</small>
        </span>
        <b class="cr-rung-gain">{{ gainLabel(r) }}</b>
      </li>
    </template>
  </ol>
</template>

<script setup>
import { computed } from 'vue'
import ThemedAvatar from '@/components/ThemedAvatar.vue'
import OffHiscoresTag from '@/components/OffHiscoresTag.vue'
import { formatXp } from '@/utils/osrsSkills'

// The three in front, top to bottom. `gap` on a row is how far it is behind the one above it.
const props = defineProps({
  rows: { type: Array, required: true },
  gainLabel: { type: Function, required: true },
  // Said under the leader's name: "Leading" while it runs, "Winner" when it is over.
  lead: { type: String, default: 'Leading' },
  label: { type: String, default: 'The leaders' },
})

const top = computed(() => props.rows.filter((r) => !r.pending && r.gain > 0).slice(0, 3))
// How far each one is behind the one above, and how much of the biggest gap that is: the longer the gap, the longer the line between them.
const gapOf = (i) => Math.max(top.value[i - 1].gain - top.value[i].gain, 0)
const stretch = (i) => {
  const biggest = Math.max(...top.value.slice(1).map((_, k) => gapOf(k + 1)), 1)
  return (gapOf(i) / biggest).toFixed(2)
}
const route = (r) => ({ name: 'playerDetail', params: { username: r.username } })
const ordinal = (n) => ({ 2: '2nd', 3: '3rd' })[n] || `${n}th`
</script>
