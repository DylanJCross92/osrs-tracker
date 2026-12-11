<template>
  <div class="st">
    <header class="st-head">
      <div>
        <h1>Statistics</h1>
        <p>What is going on across TickGains: who visits, who signs up, what people use and what gets shared.</p>
      </div>
      <div v-if="tab !== 'conversion'" class="st-range" role="group" aria-label="Time range">
        <button v-for="d in RANGES" :key="d" type="button" class="st-range-btn" :class="{ on: days === d }" :aria-pressed="days === d" @click="days = d">{{ rangeText(d) }}</button>
      </div>
    </header>

    <nav class="st-tabs" role="tablist" aria-label="Statistics">
      <button v-for="t in TABS" :id="`st-tab-${t.key}`" :key="t.key" type="button" role="tab" class="st-tab" :class="{ on: tab === t.key }" :aria-selected="tab === t.key" :aria-controls="`st-panel`" @click="setTab(t.key)">{{ t.label }}</button>
    </nav>

    <div id="st-panel" role="tabpanel" :aria-labelledby="`st-tab-${tab}`">
      <StatsOverview v-if="tab === 'overview'" :days="days" @go="goTo" />
      <StatsFunnel v-else-if="tab === 'conversion'" @go="goTo" />
      <StatsPages v-else-if="tab === 'pages'" :days="days" />
      <StatsUsage v-else-if="tab === 'usage'" :days="days" />
      <StatsFeatures v-else-if="tab === 'features'" :days="days" />
      <StatsAudience v-else-if="tab === 'visitors'" :days="days" :select="pick" />
      <StatsFollowers v-else-if="tab === 'followers'" :days="days" />
      <StatsThemes v-else-if="tab === 'themes'" :days="days" />
      <StatsSharing v-else :days="days" />
    </div>
  </div>
</template>

<script setup>
import '@/assets/css/admin-stats+admin-users.css'
import '@/assets/css/admin-stats.css'
import '@/assets/css/shared-profile-page-scene+profile-profile-theme-aura+3more.css'
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import StatsFunnel from '@/components/admin/stats/StatsFunnel.vue'
import StatsFeatures from '@/components/admin/stats/StatsFeatures.vue'
import StatsFollowers from '@/components/admin/stats/StatsFollowers.vue'
import StatsPages from '@/components/admin/stats/StatsPages.vue'
import StatsUsage from '@/components/admin/stats/StatsUsage.vue'
import StatsOverview from '@/components/admin/stats/StatsOverview.vue'
import StatsSharing from '@/components/admin/stats/StatsSharing.vue'
import StatsThemes from '@/components/admin/stats/StatsThemes.vue'
import StatsAudience from '@/components/admin/stats/StatsAudience.vue'
import { setPageMeta } from '@/utils/pageMeta'
import { rangeText } from '@/components/admin/stats/statsFormat'

setPageMeta({ title: 'Statistics', description: 'Site statistics.', path: '/admin/stats', noindex: true })

const RANGES = [1, 7, 30, 90]
const TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'pages', label: 'Pages' },
  { key: 'usage', label: 'Feature use' },
  { key: 'conversion', label: 'Funnels' },
  { key: 'features', label: 'What people do' },
  { key: 'visitors', label: 'Visitors' },
  { key: 'followers', label: 'Most followed' },
  { key: 'themes', label: 'Themes' },
  { key: 'sharing', label: 'Sharing' },
]
const route = useRoute()
const router = useRouter()
const days = ref(30)
const tab = ref(TABS.some((t) => t.key === route.query.tab) ? route.query.tab : 'overview')
// The tab is kept in the address, so a refresh or a shared link opens the same one.
function setTab(key) {
  tab.value = key
  pick.value = ''
  router.replace({ query: key === 'overview' ? {} : { tab: key } })
}
// The Overview links through to the other tabs; a visitor's key opens that person on the Visitors tab.
const pick = ref('')
function goTo(key, person = '') {
  setTab(key)
  pick.value = person
  window.scrollTo?.({ top: 0 })
}
</script>
