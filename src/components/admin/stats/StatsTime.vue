<template>
  <section class="st-card st-time" aria-labelledby="st-time-h">
    <div class="st-card-head">
      <h2 id="st-time-h" class="sec-title">What people use and where their time goes</h2>
      <div class="st-range" role="group" aria-label="Who to count">
        <button v-for="w in WHO" :key="w.key" type="button" class="st-range-btn" :class="{ on: who === w.key }" :aria-pressed="who === w.key" @click="who = w.key">{{ w.label }}</button>
      </div>
    </div>
    <p v-if="error" class="cl-banner is-error" role="alert">{{ error }}</p>
    <p v-else-if="!data" class="st-empty">Loading…</p>
    <p v-else-if="!data.people" class="st-empty">{{ nobody }} did anything in the last {{ span }}.</p>
    <template v-else>
      <p class="uu-facts">
        <b>{{ peopleCount(data.people) }}</b> did something in the last {{ span }}, about <b>{{ duration(totalMs) }}</b> in all over <b>{{ count(data.visits, 'visit') }}</b>.
      </p>
      <UsageLists :data="data" id="st-time" />
      <p class="st-note">
        A person is an account, or a browser that has not signed in. The team, anyone who asks not to be tracked and visitors who opened a page and left straight away are not counted.
        Time is counted by the browser: seconds pass only while the tab is in view and the person has clicked, typed, touched or scrolled in the last minute, so a tab left open earns nothing.
        Visits from before this was added (and browsers that have not loaded the newer page yet) are worked out from the gaps between what each person did, and a pause over 5 minutes counts as 5.
      </p>
    </template>
  </section>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { statsApi } from '@/api/stats'
import UsageLists from '@/components/admin/users/UsageLists.vue'
import { count, duration, peopleCount, rangeText } from './statsFormat'
import { useStatsLoad } from './useStatsLoad'

// What User Management shows for signed-up accounts, for everybody: time per part of the site, the most visited parts and the most used features.
const props = defineProps({ days: { type: Number, required: true } })
const WHO = [
  { key: 'all', label: 'Everyone', nobody: 'Nobody' },
  { key: 'accounts', label: 'Signed in', nobody: 'No signed-up account' },
  { key: 'visitors', label: 'Not signed in', nobody: 'No visitor without an account' },
]
const who = ref('all')
const { data, error, load } = useStatsLoad((d, w) => statsApi.siteUsage(d, w), 'Could not load time on the site.')
watch(
  [() => props.days, who],
  () => {
    // Figures for another range or group would read as this one's, so they are not left up while the new ones load.
    data.value = null
    load(props.days, who.value)
  },
  { immediate: true },
)

const span = computed(() => rangeText(props.days))
const nobody = computed(() => WHO.find((w) => w.key === who.value).nobody)
const totalMs = computed(() => (data.value?.areas || []).reduce((s, a) => s + a.ms, 0))
</script>
