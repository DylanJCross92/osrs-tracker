<template>
  <div class="st is-stats">
    <StatsNav :groups="GROUPS" :tab="tab" @pick="pick = ''" />

    <StatsHome v-if="!tab" />
    <template v-else>
      <header class="st-head">
        <h1>{{ group.label }}</h1>
        <div class="st-head-tools">
          <div v-if="group.tabs.length > 1" class="st-range" role="group" :aria-label="`${group.label} views`">
            <button v-for="t in group.tabs" :key="t.key" type="button" class="st-range-btn" :class="{ on: tab === t.key }" :aria-pressed="tab === t.key" @click="setTab(t.key)">{{ t.label }}</button>
          </div>
          <div v-if="tab !== 'conversion' && tab !== 'imports'" class="st-range" role="group" aria-label="Time range">
            <button v-for="d in RANGES" :key="d" type="button" class="st-range-btn" :class="{ on: days === d }" :aria-pressed="days === d" @click="days = d">{{ rangeText(d) }}</button>
          </div>
        </div>
      </header>

      <StatsOverview v-if="tab === 'overview'" :days="days" />
      <StatsFunnel v-else-if="tab === 'conversion'" @go="goTo" />
      <template v-else-if="tab === 'pages'">
        <StatsTraffic :days="days" />
        <StatsPages :days="days" />
      </template>
      <template v-else-if="tab === 'usage'">
        <StatsTime :days="days" />
        <StatsUsage :days="days" />
      </template>
      <StatsFeatures v-else-if="tab === 'features'" :days="days" />
      <StatsAudience v-else-if="tab === 'visitors'" :days="days" :select="pick" />
      <StatsFollowers v-else-if="tab === 'followers'" :days="days" />
      <StatsThemes v-else-if="tab === 'themes'" :days="days" />
      <StatsDiscord v-else-if="tab === 'discord'" :days="days" />
      <StatsImports v-else-if="tab === 'imports'" />
      <StatsSharing v-else :days="days" />
    </template>
  </div>
</template>

<script setup>
import '@/assets/css/admin-stats+admin-users.css'
import '@/assets/css/admin-stats.css'
import '@/assets/css/shared-profile-page-scene+profile-profile-theme-aura+3more.css'
import '@/assets/css/admin-stats-flat.css'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import StatsNav from '@/components/admin/stats/StatsNav.vue'
import StatsHome from '@/components/admin/stats/home/StatsHome.vue'
import StatsFunnel from '@/components/admin/stats/StatsFunnel.vue'
import StatsFeatures from '@/components/admin/stats/StatsFeatures.vue'
import StatsFollowers from '@/components/admin/stats/StatsFollowers.vue'
import StatsPages from '@/components/admin/stats/StatsPages.vue'
import StatsTraffic from '@/components/admin/stats/StatsTraffic.vue'
import StatsUsage from '@/components/admin/stats/StatsUsage.vue'
import StatsTime from '@/components/admin/stats/StatsTime.vue'
import StatsOverview from '@/components/admin/stats/StatsOverview.vue'
import StatsSharing from '@/components/admin/stats/StatsSharing.vue'
import StatsThemes from '@/components/admin/stats/StatsThemes.vue'
import StatsDiscord from '@/components/admin/stats/StatsDiscord.vue'
import StatsImports from '@/components/admin/stats/StatsImports.vue'
import StatsAudience from '@/components/admin/stats/StatsAudience.vue'
import { setPageMeta } from '@/utils/pageMeta'
import { rangeText } from '@/components/admin/stats/statsFormat'

setPageMeta({ title: 'Statistics', description: 'Site statistics.', path: '/admin/stats', noindex: true })

const RANGES = [1, 7, 30, 90]
// The bar across the page. Reports about the same thing sit under one name, with a switch between them. The keys are what the address holds.
const GROUPS = [
  { label: 'Summary', tabs: [{ key: '' }] },
  { label: 'Visitors', tabs: [{ key: 'visitors' }] },
  { label: 'Traffic and pages', tabs: [{ key: 'pages' }] },
  { label: 'Features', tabs: [{ key: 'usage', label: 'Parts of the site' }, { key: 'features', label: 'Actions' }, { key: 'themes', label: 'Themes' }] },
  { label: 'Funnels', tabs: [{ key: 'conversion' }] },
  { label: 'Sharing', tabs: [{ key: 'sharing' }] },
  { label: 'Discord bot', tabs: [{ key: 'discord' }] },
  { label: 'Imports', tabs: [{ key: 'imports' }] },
  { label: 'Growth', tabs: [{ key: 'overview', label: 'Site growth' }, { key: 'followers', label: 'Most followed' }] },
]
const route = useRoute()
const router = useRouter()
const days = ref(30)
// No tab in the address is the summary. The address is kept, so a refresh or a shared link opens the same report.
const tab = computed(() => (GROUPS.some((g) => g.tabs.some((t) => t.key === route.query.tab)) ? route.query.tab : ''))
const group = computed(() => GROUPS.find((g) => g.tabs.some((t) => t.key === tab.value)))
function setTab(key) {
  pick.value = ''
  router.replace({ query: { tab: key } })
}
// A visitor's key opens that person on the Visitors report.
const pick = ref('')
function goTo(key, person = '') {
  setTab(key)
  pick.value = person
}
watch(tab, () => window.scrollTo?.({ top: 0 }))
</script>
