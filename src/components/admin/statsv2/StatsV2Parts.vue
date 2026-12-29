<template>
  <div class="sv2-rep">
    <section class="sv2-sec" aria-labelledby="sv2-parts-h">
      <StatsV2PageHead title="Parts of the site" :aside="`Last ${rangeText(days)}`" :line="line" />
      <div class="sv2-rep-tools">
        <SiteSelect v-model="who" :options="WHO" aria-label="Who to count" align="left" />
        <SiteSelect v-if="days > 1" v-model="mode" :options="MODES" aria-label="Group by" />
      </div>

      <p v-if="timeError" class="sv2-empty" role="alert">{{ timeError }}</p>
      <StatsV2Skeleton v-else-if="!time" :lines="3" label="Loading time on the site" />
      <p v-else-if="!time.people" class="sv2-empty">{{ nobody }} did anything in the last {{ rangeText(days) }}.</p>
      <template v-else>
        <StatsV2Figures :items="figures" />
        <div class="sv2-two sv2-tr-lists">
          <div>
            <h3 class="sv2-sub-h">Where the time goes</h3>
            <StatsV2Ranking :items="byTime" :format="duration" empty="No time worked out yet." :limit="8" />
          </div>
          <div>
            <h3 class="sv2-sub-h">Most visited</h3>
            <StatsV2Ranking :items="byViews" empty="No page views yet." :limit="8" />
          </div>
        </div>
        <p class="sv2-note">
          A person is an account, or a browser that has not signed in. The team, anyone who asks not to be tracked and visitors who left straight away are not counted. Time passes only while the tab is in
          view and the person has clicked, typed, touched or scrolled in the last minute.
        </p>
      </template>
    </section>

    <section class="sv2-sec" aria-labelledby="sv2-parts-trend">
      <div class="sv2-sec-head"><h2 id="sv2-parts-trend" class="sv2-h">Page views over time</h2><span>The four busiest parts, everyone counted</span></div>
      <p v-if="error" class="sv2-empty" role="alert">{{ error }}</p>
      <div v-else-if="!usage" class="sv2-chart-sk" aria-busy="true" aria-label="Loading the chart" />
      <template v-else>
        <StatChart :labels="usage.labels" :series="series" legend :height="200" empty-text="No page views in this time yet.">
          <template #tooltip="{ index, label }">
            <b>{{ mode === 'week' ? `Week of ${dayLong(label)}${index === usage.labels.length - 1 ? ' (so far)' : ''}` : dayLong(label) }}</b>
            <p v-for="s in series" :key="s.key"><i class="sc-sw is-line" :style="{ background: s.color }" />{{ s.label }}<em>{{ fmt(s.values[index]) }}</em></p>
          </template>
        </StatChart>
        <p v-if="!usage.rows.length" class="sv2-empty">No page views recorded in this time yet.</p>
        <table v-else class="sv2-table sv2-pgt">
          <thead>
            <tr>
              <th>Part of the site</th>
              <th class="sv2-wide"><span class="sr-only">{{ mode === 'week' ? 'Per week' : days === 1 ? 'Per hour' : 'Per day' }}</span></th>
              <th class="is-num">Page views</th>
              <th class="is-num sv2-wide">Last {{ days === 1 ? '12 hours' : '7 days' }}</th>
              <th class="is-num">Change</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="r in usage.rows" :key="r.key">
              <th scope="row"><b class="sv2-pgt-name">{{ r.label }}</b></th>
              <td class="sv2-wide" aria-hidden="true"><span class="sv2-pgt-spark"><i v-for="(n, i) in r.values" :key="i" :style="{ height: barHeight(n, r) }" /></span></td>
              <td class="is-num">{{ fmt(r.total) }}</td>
              <td class="is-num sv2-wide">{{ fmt(r.recent) }}</td>
              <td class="is-num" :class="changeClass(r)">{{ changeText(r) }}</td>
            </tr>
          </tbody>
        </table>
        <p class="sv2-note">Page views grouped by the first part of the page address. Change compares the last {{ days === 1 ? '12 hours' : '7 days' }} with the same stretch before.{{ mode === 'week' ? ' Weeks run Monday to Sunday, Eastern time.' : '' }}</p>
      </template>
    </section>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import SiteSelect from '@/components/SiteSelect.vue'
import '@/assets/css/shared-dashboard+planner+4more.css'
import { statsApi } from '@/api/stats'
import { buildUsage } from '@/utils/featureUsage'
import StatChart from '../stats/StatChart.vue'
import { areaLabel, dayLong, duration, fmt, peopleCount, rangeText, count } from '../stats/statsFormat'
import { useStatsLoad } from '../stats/useStatsLoad'
import StatsV2Figures from './StatsV2Figures.vue'
import { num } from './pageLine'
import StatsV2PageHead from './StatsV2PageHead.vue'
import StatsV2Ranking from './StatsV2Ranking.vue'
import StatsV2Skeleton from './StatsV2Skeleton.vue'

// What parts of the site people use and where their time goes, for the range picked at the top of the page.
const props = defineProps({ days: { type: Number, required: true }, round: { type: Number, default: 0 } })
const emit = defineEmits(['loaded'])
const WHO = [
  { value: 'all', label: 'Everyone' },
  { value: 'accounts', label: 'Signed in' },
  { value: 'visitors', label: 'Not signed in' },
]
const NOBODY = { all: 'Nobody', accounts: 'No signed-up account', visitors: 'No visitor without an account' }
const MODES = [
  { value: 'day', label: 'Daily' },
  { value: 'week', label: 'Weekly' },
]
const COLORS = ['var(--st-a)', 'var(--st-b)', 'var(--st-c)', 'var(--st-d)']
const who = ref('all')
const picked = ref('day')
const mode = computed({ get: () => (props.days === 1 ? 'day' : picked.value), set: (v) => (picked.value = v) })

const timeLoad = useStatsLoad((d, w) => statsApi.siteUsage(d, w), 'Could not load time on the site.')
const time = timeLoad.data
const timeError = timeLoad.error
watch(
  () => [props.days, who.value, props.round],
  () => {
    time.value = null
    timeLoad.load(props.days, who.value)
  },
  { immediate: true },
)
// Ninety days are fetched for every longer range, so the weekly view and the 7 day comparison never depend on the range picked.
const loader = useStatsLoad((d) => statsApi.features(d), 'Could not load feature use.')
const error = loader.error
watch(() => [props.days === 1 ? 1 : 90, props.round], ([d]) => loader.load(d), { immediate: true })
watch(loader.data, (d) => d && emit('loaded', new Date()))

const line = computed(() => {
  if (!time.value) return timeError.value ? '' : null
  if (!time.value.people) return ''
  const top = byTime.value[0]
  return [num(fmt(time.value.people)), ' people spent ', num(duration(totalMs.value)), ' on the site', ...(top ? [', most of it on ', num(top.label)] : []), '.']
})
const nobody = computed(() => NOBODY[who.value])
const totalMs = computed(() => (time.value?.areas || []).reduce((s, a) => s + a.ms, 0))
const figures = computed(() => [
  { label: 'People', value: fmt(time.value.people), sub: `${count(time.value.visits, 'visit')}` },
  { label: 'Time on the site', value: duration(totalMs.value), sub: 'in all' },
  { label: 'Each person', value: duration(totalMs.value / Math.max(1, time.value.people)), sub: 'on average' },
  { label: 'Each visit', value: duration(totalMs.value / Math.max(1, time.value.visits)), sub: 'on average' },
])
const byTime = computed(() =>
  (time.value?.areas || [])
    .filter((a) => a.ms > 0)
    .map((a) => ({ key: a.key, label: areaLabel(a.key), value: a.ms, sub: `${Math.round((a.ms / totalMs.value) * 100)}% of the time · ${peopleCount(a.people)}` })),
)
const byViews = computed(() =>
  [...(time.value?.areas || [])]
    .sort((a, b) => b.views - a.views || b.ms - a.ms)
    .filter((a) => a.views > 0)
    .map((a) => ({ key: a.key, label: areaLabel(a.key), value: a.views, sub: peopleCount(a.people) })),
)

const usage = computed(() => (loader.data.value ? buildUsage(loader.data.value, { mode: mode.value, days: props.days }) : null))
const series = computed(() => (usage.value?.top || []).map((r, i) => ({ key: r.key, label: r.label, color: COLORS[i], type: 'line', values: usage.value.rows.find((x) => x.key === r.key)?.values || [] })))
const barHeight = (n, r) => (n ? `${Math.max(12, (n / Math.max(...r.values, 1)) * 100)}%` : '2px')
const changeText = (r) => {
  if (r.change == null) return r.recent > 0 ? 'New' : '–'
  const pct = Math.round(Math.abs(r.change) * 100)
  return r.change > 0.005 ? `▲ ${pct}%` : r.change < -0.005 ? `▼ ${pct}%` : 'No change'
}
const changeClass = (r) => ({ 'sv2-up': r.change > 0.005 || (r.change == null && r.recent > 0), 'sv2-down': r.change < -0.005 })
</script>
