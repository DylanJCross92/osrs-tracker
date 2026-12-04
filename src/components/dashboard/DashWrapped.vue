<template>
  <RouterLink v-if="season.open" class="wr-promo" :to="{ name: 'wrapped', params: { username }, query: { year: season.year } }" :title="`${displayName}'s year in XP, levels and streaks, with pictures to share`" @click="track('wrapped_open', { from: 'dashboard' })">
    <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.9 6 6.6.9-4.8 4.6 1.2 6.5-5.9-3.2-5.9 3.2 1.2-6.5L2.5 9.4l6.6-.9z" /></svg>
    Your {{ season.year }} Wrapped is ready
    <span aria-hidden="true">→</span>
  </RouterLink>
</template>

<script setup>
import { track } from '@/utils/analytics'
import { wrappedSeason } from '@/utils/wrapped'

// A small link beside the overall numbers at the top of the dashboard, in December and January, that points at the year in review.
defineProps({ username: { type: String, required: true }, displayName: { type: String, required: true } })
const season = wrappedSeason()
</script>
