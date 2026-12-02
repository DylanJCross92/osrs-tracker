<template>
  <section v-if="season.open" class="wr-promo" aria-labelledby="dw-h">
    <div>
      <b id="dw-h">Your {{ season.year }} Wrapped is ready</b>
      <span>{{ displayName }}'s year in XP, levels and streaks, with pictures to share.</span>
    </div>
    <RouterLink class="btn btn-primary" :to="{ name: 'wrapped', params: { username }, query: { year: season.year } }" @click="track('wrapped_open', { from: 'dashboard' })">See your year</RouterLink>
  </section>
</template>

<script setup>
import { track } from '@/utils/analytics'
import { wrappedSeason } from '@/utils/wrapped'

// A line on the dashboard in December and January that points at the year in review.
defineProps({ username: { type: String, required: true }, displayName: { type: String, required: true } })
const season = wrappedSeason()
</script>
