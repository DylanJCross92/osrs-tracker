<template>
  <div class="sx">
    <header class="st-head">
      <div>
        <h1>Statistics</h1>
        <p v-if="data">{{ peopleCount(data.online) }} on the site now · as of {{ asOf }} <button type="button" class="btn-text" @click="refresh">Refresh</button></p>
      </div>
    </header>

    <section id="sx-people" class="sx-part" aria-label="Active people">
      <p v-if="error" class="cl-banner is-error" role="alert">{{ error }}</p>
      <p v-else-if="!data" class="st-empty">Loading…</p>
      <HomePeople v-else :data="data" />
    </section>
    <section id="sx-visitors" class="sx-part" aria-labelledby="sx-visitors-title"><HomeVisitors :key="round" /></section>
    <section id="sx-traffic" class="sx-part" aria-labelledby="sx-traffic-title"><HomeTraffic :key="round" /></section>
    <section v-if="data" id="sx-features" class="sx-part" aria-labelledby="sx-features-title"><HomeFeatures :data="data" /></section>
    <section id="sx-sharing" class="sx-part" aria-labelledby="sx-sharing-title"><HomeSharing :key="round" /></section>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { statsApi } from '@/api/stats'
import { peopleCount } from '../statsFormat'
import { useStatsLoad } from '../useStatsLoad'
import HomePeople from './HomePeople.vue'
import HomeVisitors from './HomeVisitors.vue'
import HomeTraffic from './HomeTraffic.vue'
import HomeFeatures from './HomeFeatures.vue'
import HomeSharing from './HomeSharing.vue'
import '@/assets/css/admin-stats-home.css'

// The front of the statistics page: everything the owner looks for, on one page in the order they look for it.
const home = useStatsLoad(() => statsApi.home(), 'Could not load the statistics.')
const { data, error } = home
home.load()
// Refreshing reads every part again.
const round = ref(0)
function refresh() {
  home.load()
  round.value++
}
const asOf = computed(() => new Date(data.value.generatedAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }))
</script>
