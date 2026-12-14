<template>
  <div class="sx">
    <header class="st-head">
      <div>
        <h1>Statistics</h1>
        <p v-if="data">As of {{ asOf }} <button type="button" class="btn-text" @click="refresh">Refresh</button></p>
      </div>
    </header>

    <section id="sx-people" class="sx-part" aria-label="Active people">
      <p v-if="error" class="cl-banner is-error" role="alert">{{ error }}</p>
      <p v-else-if="!data" class="st-empty">Loading…</p>
      <HomePeople v-else :data="data" :live="live" />
    </section>
    <section id="sx-visitors" class="sx-part" aria-labelledby="sx-visitors-title"><HomeVisitors :key="round" /></section>
    <section id="sx-traffic" class="sx-part" aria-labelledby="sx-traffic-title"><HomeTraffic :key="round" /></section>
    <section v-if="data" id="sx-features" class="sx-part" aria-labelledby="sx-features-title"><HomeFeatures :data="data" /></section>
    <section id="sx-sharing" class="sx-part" aria-labelledby="sx-sharing-title"><HomeSharing :key="round" /></section>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { statsApi } from '@/api/stats'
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
// Who is online is kept current by itself while the page is in view.
const now = useStatsLoad(() => statsApi.active(), 'Could not load who is online.')
const { data: live } = now
let timer = null
onMounted(() => {
  now.load()
  timer = setInterval(() => !document.hidden && now.load(), 60_000)
})
onBeforeUnmount(() => clearInterval(timer))
// Refreshing reads every part again.
const round = ref(0)
function refresh() {
  home.load()
  now.load()
  round.value++
}
const asOf = computed(() => new Date(data.value.generatedAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }))
</script>
