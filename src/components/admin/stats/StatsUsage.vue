<template>
  <div>
    <p v-if="error" class="cl-banner is-error" role="alert">{{ error }}</p>
    <p v-else-if="!usage" class="st-empty">Loading…</p>
    <template v-else>
      <section class="st-card" aria-labelledby="st-use-h">
        <div class="st-card-head">
          <h2 id="st-use-h" class="sec-title">How much each part of the site is used</h2>
          <div v-if="days > 1" class="st-range" role="group" aria-label="Group by">
            <button v-for="m in MODES" :key="m.key" type="button" class="st-range-btn" :class="{ on: mode === m.key }" :aria-pressed="mode === m.key" @click="picked = m.key">{{ m.label }}</button>
          </div>
        </div>
        <StatChart :labels="usage.labels" :series="series" legend :empty-text="'No page views in this time yet.'">
          <template #tooltip="{ index, label }">
            <b>{{ mode === 'week' ? `Week of ${dayLong(label)}${index === usage.labels.length - 1 ? ' (so far)' : ''}` : dayLong(label) }}</b>
            <p v-for="s in series" :key="s.key"><i class="sc-sw is-line" :style="{ background: s.color }" />{{ s.label }}<em>{{ fmt(s.values[index]) }}</em></p>
          </template>
        </StatChart>
        <p class="st-note">Page views of the four busiest parts of the site. {{ mode === 'week' ? 'Weeks run Monday to Sunday, Eastern time; the last one is still going.' : days === 1 ? 'The last 24 hours, Eastern time.' : `The last ${days} days, midnight to midnight Eastern time.` }}</p>
      </section>

      <section class="st-card" aria-labelledby="st-use-list">
        <div class="st-card-head"><h2 id="st-use-list" class="sec-title">Every part of the site</h2></div>
        <p v-if="!usage.rows.length" class="st-empty">No page views recorded in this time yet.</p>
        <div v-else class="st-table-wrap">
          <table class="st-table st-use">
            <thead>
              <tr>
                <th>Part of the site</th>
                <th><span class="sr-only">{{ mode === 'week' ? 'Per week' : days === 1 ? 'Per hour' : 'Per day' }}</span></th>
                <th>Page views</th>
                <th>Last {{ days === 1 ? '12 hours' : '7 days' }}</th>
                <th>Change</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="r in usage.rows" :key="r.key">
                <th scope="row">{{ r.label }}</th>
                <td class="st-spark" aria-hidden="true"><i v-for="(n, i) in r.values" :key="i" :style="{ height: barHeight(n, r) }" :title="`${mode === 'week' ? 'Week of ' : ''}${dayLong(usage.labels[i])}: ${fmt(n)} ${n === 1 ? 'view' : 'views'}`" /></td>
                <td>{{ fmt(r.total) }}</td>
                <td>{{ fmt(r.recent) }}</td>
                <td :class="changeClass(r)">{{ changeText(r) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="st-note">Page views, grouped by the first part of the page address, from everyone who is counted (signed in or not; anyone who asks not to be tracked is left out). Change compares the last {{ days === 1 ? '12 hours with the 12 hours' : '7 days with the 7 days' }} before.</p>
      </section>
    </template>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { statsApi } from '@/api/stats'
import { buildUsage } from '@/utils/featureUsage'
import StatChart from './StatChart.vue'
import { dayLong, fmt } from './statsFormat'
import { useStatsLoad } from './useStatsLoad'

// `days` is the range picked at the top of the page; it sets how many days the daily view shows. The weekly view shows every whole week there is data for.
const props = defineProps({ days: { type: Number, required: true } })
const MODES = [
  { key: 'day', label: 'Daily' },
  { key: 'week', label: 'Weekly' },
]
const COLORS = ['var(--st-a)', 'var(--st-b)', 'var(--st-c)', 'var(--st-d)']
const picked = ref('day')
// The 24 hour view has no weeks to show.
const mode = computed(() => (props.days === 1 ? 'day' : picked.value))

// Ninety days are fetched for every longer range, so the weekly view and the "last 7 days" comparison never depend on the range picked.
// The last 24 hours are fetched on their own, an hour at a time.
const loader = useStatsLoad((d) => statsApi.features(d), 'Could not load feature use.')
const error = loader.error
const wanted = computed(() => (props.days === 1 ? 1 : 90))
watch(wanted, (d) => loader.load(d), { immediate: true })

const usage = computed(() => (loader.data.value ? buildUsage(loader.data.value, { mode: mode.value, days: props.days }) : null))
const series = computed(() => (usage.value?.top || []).map((r, i) => ({ key: r.key, label: r.label, color: COLORS[i], type: 'line', values: shownValues(r) })))
// The chart's lines follow the same slots as the list.
function shownValues(top) {
  const row = usage.value.rows.find((r) => r.key === top.key)
  return row ? row.values : []
}

const barHeight = (n, r) => (n ? `${Math.max(12, (n / Math.max(...r.values, 1)) * 100)}%` : '2px')
const changeText = (r) => {
  if (r.change == null) return r.recent > 0 ? 'New' : '-'
  const pct = Math.round(Math.abs(r.change) * 100)
  return r.change > 0.005 ? `+${pct}%` : r.change < -0.005 ? `-${pct}%` : 'No change'
}
const changeClass = (r) => ({ 'is-up': r.change > 0.005 || (r.change == null && r.recent > 0), 'is-down': r.change < -0.005 })
</script>
