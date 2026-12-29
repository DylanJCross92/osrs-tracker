<template>
  <div class="sv2-rep">
    <section class="sv2-sec" aria-labelledby="sv2-act-h">
      <StatsV2PageHead title="Actions" :aside="`Last ${rangeText(days)} · clicks and features used`" :line="line" />
      <p v-if="error" class="sv2-empty" role="alert">{{ error }}</p>
      <StatsV2Skeleton v-else-if="!events" :lines="4" label="Loading the actions" />
      <p v-else-if="!actionEvents.length" class="sv2-empty">Nothing has been used in this time yet.</p>
      <template v-else>
        <StatsV2Figures :items="figures" />
        <div class="sv2-tr-chart">
          <StatChart :labels="labels" :series="daySeries" legend :height="190" />
        </div>
      </template>
    </section>

    <section v-if="events && actionEvents.length" class="sv2-sec sv2-two sv2-act-two" aria-label="Where actions happen">
      <div>
        <h3 class="sv2-sub-h">Where people use the site</h3>
        <StatsV2Ranking :items="areas" :limit="8" />
      </div>
      <div>
        <h3 class="sv2-sub-h">From search to a tracked player</h3>
        <StatsV2Ranking :items="funnel" :limit="8" />
      </div>
    </section>

    <section v-if="events && actionEvents.length" class="sv2-sec" aria-labelledby="sv2-act-top">
      <div class="sv2-sec-head"><h2 id="sv2-act-top" class="sv2-h">Most used</h2><span>Signed-in accounts only</span></div>
      <StatsV2Ranking :items="topActions" :limit="10" />
    </section>

    <section v-if="events" class="sv2-sec" aria-labelledby="sv2-act-all">
      <div class="sv2-sec-head"><h2 id="sv2-act-all" class="sv2-h">Every event</h2></div>
      <div class="sv2-vis-tools">
        <input v-model.trim="filter" class="sv2-search" type="search" placeholder="Filter events" aria-label="Filter events" />
      </div>
      <p v-if="!shownEvents.length" class="sv2-empty">{{ filter ? 'No event matches that.' : 'No events recorded in this time yet.' }}</p>
      <table v-else class="sv2-table sv2-pgt">
        <thead>
          <tr>
            <th>Event</th>
            <th class="sv2-wide"><span class="sr-only">{{ days === 1 ? 'Per hour' : 'Per day' }}</span></th>
            <th class="is-num">Total</th>
            <th class="is-num">Today</th>
            <th class="is-num sv2-wide">Users</th>
          </tr>
        </thead>
        <tbody>
          <template v-for="e in shownEvents.slice(0, limit)" :key="e.name">
            <tr>
              <th scope="row">
                <button type="button" class="sv2-pgt-page" :aria-expanded="open === e.name" @click="toggle(e.name)">
                  <b>{{ describeEvent(e.name).text }}</b>
                  <small>{{ e.name }}</small>
                </button>
              </th>
              <td class="sv2-wide" aria-hidden="true"><span class="sv2-pgt-spark"><i v-for="(n, i) in e.daily" :key="i" :style="{ height: sparkHeight(n, e) }" /></span></td>
              <td class="is-num">{{ fmt(e.total) }}</td>
              <td class="is-num">{{ fmt(e.today) }}</td>
              <td class="is-num sv2-wide">{{ e.accounts ? fmt(e.accounts) : '–' }}</td>
            </tr>
            <tr v-if="open === e.name" class="sv2-pgt-detail">
              <td colspan="5">
                <p v-if="!detail" class="sv2-empty">Loading…</p>
                <div v-else-if="Object.keys(detail.breakdown).length" class="sv2-pgt-cols">
                  <div v-for="(list, key) in detail.breakdown" :key="key">
                    <h3>{{ key }}</h3>
                    <ol><li v-for="v in list" :key="v.value"><span>{{ v.value }}</span><b>{{ fmt(v.n) }}</b></li></ol>
                  </div>
                </div>
                <p v-else class="sv2-empty">This event carries no details.</p>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
      <button v-if="shownEvents.length > limit" type="button" class="sv2-more" @click="limit += 20">Show more</button>
      <p class="sv2-note">Users is the number of different signed-in accounts behind an event. Signed-out visitors are not counted here; open them in Visitors.</p>
    </section>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { statsApi } from '@/api/stats'
import { describeEvent } from '@/utils/describeEvent'
import { eventGroup, groupTotals } from '@/utils/eventGroups'
import StatChart from '../stats/StatChart.vue'
import { funnelRows } from '../stats/overviewData'
import { fmt, lastBuckets, rangeText } from '../stats/statsFormat'
import { useStatsLoad } from '../stats/useStatsLoad'
import StatsV2Figures from './StatsV2Figures.vue'
import { against, num, positive } from './pageLine'
import StatsV2PageHead from './StatsV2PageHead.vue'
import StatsV2Ranking from './StatsV2Ranking.vue'
import StatsV2Skeleton from './StatsV2Skeleton.vue'

// Everything people did on the site that is not opening a page: how much, where, which things most, and every event on its own.
const props = defineProps({ days: { type: Number, required: true }, round: { type: Number, default: 0 } })
const emit = defineEmits(['loaded'])
const { data, error, load } = useStatsLoad((d) => statsApi.events(d), 'Could not load the actions.')
const events = computed(() => data.value?.events || null)
const open = ref('')
const detail = ref(null)
const filter = ref('')
const limit = ref(20)
watch(() => [props.days, props.round], ([d]) => { open.value = ''; limit.value = 20; load(d) }, { immediate: true })
watch(data, (d) => d && emit('loaded', new Date()))

const labels = computed(() => lastBuckets(props.days))
const isPage = (e) => eventGroup(e.name).key === 'pages'
const sumDaily = (list) => labels.value.map((_, i) => list.reduce((s, e) => s + (e.daily[i] || 0), 0))
const actionEvents = computed(() => (events.value || []).filter((e) => !isPage(e)))
const pageEvents = computed(() => (events.value || []).filter(isPage))
const total = (list, key) => list.reduce((s, e) => s + e[key], 0)
const areas = computed(() => groupTotals(events.value || []).map((a) => ({ ...a, sub: '' })))
const figures = computed(() => [
  { label: 'Things people did', value: fmt(total(actionEvents.value, 'total')), sub: `${fmt(total(actionEvents.value, 'today'))} today` },
  { label: 'Page views', value: fmt(total(pageEvents.value, 'total')), sub: `${fmt(total(pageEvents.value, 'today'))} today` },
  { label: 'Most used part', value: areas.value[0]?.label || '–', sub: areas.value[0] ? `${fmt(areas.value[0].value)} actions` : '' },
  { label: 'Kinds of action', value: fmt(actionEvents.value.length), sub: 'different things used' },
])
const line = computed(() => {
  if (!events.value) return error.value ? '' : null
  if (!actionEvents.value.length) return ''
  const top = areas.value[0]
  const days = sumDaily(actionEvents.value)
  const half = Math.floor(days.length / 2)
  const sum = (list) => list.reduce((s, n) => s + n, 0)
  const todayN = total(actionEvents.value, 'today')
  return [num(fmt(total(actionEvents.value, 'total')), against(sum(days.slice(half)), sum(days.slice(0, half)))), ' things done, ', num(fmt(todayN), positive(todayN)), ' today', ...(top ? [', most of them in ', num(top.label)] : []), '.']
})
const daySeries = computed(() => [
  { key: 'actions', label: 'Actions', color: 'var(--st-a)', values: sumDaily(actionEvents.value) },
  { key: 'pages', label: 'Page views', color: 'var(--st-b)', type: 'line', values: sumDaily(pageEvents.value) },
])
const funnel = computed(() => funnelRows(events.value))
const topActions = computed(() =>
  actionEvents.value.slice(0, 20).map((e) => ({ key: e.name, label: describeEvent(e.name).text, value: e.total, sub: e.accounts ? `${fmt(e.accounts)} ${e.accounts === 1 ? 'user' : 'users'}` : '' })),
)
const shownEvents = computed(() => (events.value || []).filter((e) => !filter.value || e.name.includes(filter.value.toLowerCase()) || describeEvent(e.name).text.toLowerCase().includes(filter.value.toLowerCase())))
const sparkHeight = (n, e) => (n ? `${Math.max(12, (n / Math.max(...e.daily, 1)) * 100)}%` : '2px')
async function toggle(name) {
  if (open.value === name) {
    open.value = ''
    return
  }
  open.value = name
  detail.value = null
  try {
    const res = await statsApi.eventDetail(name, props.days)
    if (open.value === name) detail.value = res
  } catch {
    if (open.value === name) detail.value = { breakdown: {} }
  }
}
</script>
