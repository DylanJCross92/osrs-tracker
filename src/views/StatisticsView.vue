<template>
  <div class="sv2 st">
    <header class="sv2-head">
      <div class="sv2-title">
        <h1>Statistics</h1>
        <p class="sv2-sub">How the site is used, and by whom.<template v-if="loadedAt"> As of {{ asOf }}.</template> <button type="button" class="sv2-refresh" @click="round++">Refresh</button></p>
      </div>
      <div v-if="section !== 'imports' && section !== 'live'" class="sv2-range" role="group" aria-label="Time range">
        <button v-for="d in RANGES" :key="d" type="button" :class="{ on: days === d }" :aria-pressed="days === d" @click="setDays(d)">{{ RANGE_SHORT[d] }}</button>
      </div>
    </header>

    <StatsV2Nav :section="section" />
    <main class="sv2-main">
      <StatsV2Overview v-if="section === 'overview'" :days="days" :round="round" @loaded="loadedAt = $event" />
      <StatsV2Live v-else-if="section === 'live'" :round="round" @loaded="loadedAt = $event" />
      <StatsV2Visitors v-else-if="section === 'visitors'" :days="days" :round="round" @loaded="loadedAt = $event" />
      <StatsV2TrafficPage v-else-if="section === 'traffic'" :days="days" :round="round" @loaded="loadedAt = $event" />
      <StatsV2Funnels v-else-if="section === 'funnels'" :days="days" :round="round" @loaded="loadedAt = $event" />
      <StatsV2Parts v-else-if="section === 'usage'" :days="days" :round="round" @loaded="loadedAt = $event" />
      <StatsV2Actions v-else-if="section === 'actions'" :days="days" :round="round" @loaded="loadedAt = $event" />
      <StatsV2Themes v-else-if="section === 'themes'" :days="days" :round="round" @loaded="loadedAt = $event" />
      <StatsV2Sharing v-else-if="section === 'sharing'" :days="days" :round="round" @loaded="loadedAt = $event" />
      <StatsV2Growth v-else-if="section === 'growth'" :days="days" :round="round" @loaded="loadedAt = $event" />
      <StatsV2Followers v-else-if="section === 'followers'" :days="days" :round="round" @loaded="loadedAt = $event" />
      <StatsV2Discord v-else-if="section === 'discord'" :days="days" :round="round" @loaded="loadedAt = $event" />
      <StatsV2Imports v-else-if="section === 'imports'" @loaded="loadedAt = $event" />
    </main>
  </div>
</template>

<script setup>
import '@/assets/css/admin-stats.css'
// The chart's own styles live in this shared sheet (the current statistics page loads it too).
import '@/assets/css/shared-profile-page-scene+profile-profile-theme-aura+3more.css'
import '@/assets/css/statistics-v2.css'
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import StatsV2Nav from '@/components/admin/statsv2/StatsV2Nav.vue'
import StatsV2Overview from '@/components/admin/statsv2/StatsV2Overview.vue'
import StatsV2Live from '@/components/admin/statsv2/StatsV2Live.vue'
import StatsV2Visitors from '@/components/admin/statsv2/StatsV2Visitors.vue'
import StatsV2TrafficPage from '@/components/admin/statsv2/StatsV2TrafficPage.vue'
import StatsV2Funnels from '@/components/admin/statsv2/StatsV2Funnels.vue'
import StatsV2Parts from '@/components/admin/statsv2/StatsV2Parts.vue'
import StatsV2Actions from '@/components/admin/statsv2/StatsV2Actions.vue'
import StatsV2Themes from '@/components/admin/statsv2/StatsV2Themes.vue'
import StatsV2Sharing from '@/components/admin/statsv2/StatsV2Sharing.vue'
import StatsV2Growth from '@/components/admin/statsv2/StatsV2Growth.vue'
import StatsV2Followers from '@/components/admin/statsv2/StatsV2Followers.vue'
import StatsV2Discord from '@/components/admin/statsv2/StatsV2Discord.vue'
import StatsV2Imports from '@/components/admin/statsv2/StatsV2Imports.vue'
import { RANGES, RANGE_SHORT, SECTIONS } from '@/components/admin/statsv2/sections'
import { setPageMeta } from '@/utils/pageMeta'

// The site owner's statistics: a list of sections on the left and one report at a time beside it, with one time range for all of them.
setPageMeta({ title: 'Statistics', description: 'Site statistics.', path: '/admin/stats', noindex: true })

const route = useRoute()
const router = useRouter()
// Which report is open, kept in the address (?s=visitors). Anything unknown shows the overview.
const keys = SECTIONS.flatMap((g) => g.items).map((i) => i.key)
const section = computed(() => (keys.includes(route.query.s) ? route.query.s : 'overview'))
// The range is kept in the address, so a refresh or a shared link opens the same view.
const days = computed(() => (RANGES.includes(Number(route.query.range)) ? Number(route.query.range) : 7))
function setDays(d) {
  router.replace({ query: { ...route.query, range: d } })
}
const round = ref(0)
const loadedAt = ref(null)
const asOf = computed(() => loadedAt.value.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }))
</script>
