<template>
  <section class="sv2-sec" aria-label="Traffic and pages">
    <StatsV2PageHead title="Traffic and pages" :aside="`Last ${rangeText(days)} · one visit per browser per day`" :line="line" />

    <p v-if="data?.countingSince" class="sv2-note">{{ countingNote(data.countingSince) }}</p>
    <p v-if="error" class="sv2-empty" role="alert">{{ error }}</p>
    <div v-else-if="!data" class="sv2-vsum-sk" aria-busy="true" aria-label="Loading the traffic"><span class="sv2-sk-line" /><span class="sv2-sk-line is-short" /></div>
    <p v-else-if="!data.total" class="sv2-empty">No visits counted in this time yet.</p>
    <template v-else>
      <dl class="sv2-vsum-figs">
        <div>
          <dt>Visits</dt>
          <dd>{{ fmt(data.total) }}</dd>
          <small>{{ change || `${rangeText(days)}` }}</small>
        </div>
        <div>
          <dt>From other sites</dt>
          <dd>{{ fmt(data.referred) }}</dd>
          <small>{{ share(data.referred) }} of visits</small>
        </div>
        <div>
          <dt>Direct</dt>
          <dd>{{ fmt(data.direct) }}</dd>
          <small>{{ share(data.direct) }} of visits</small>
        </div>
        <div>
          <dt>{{ days === 1 ? 'Busiest hour' : 'Busiest day' }}</dt>
          <dd>{{ fmt(busiest.total) }}</dd>
          <small>{{ dayLabel(busiest.day) }}</small>
        </div>
      </dl>

      <div class="sv2-tr-chart">
        <StatChart :labels="data.daily.map((d) => d.day)" :series="series" legend :height="190" empty-text="No visits recorded in this time yet." />
      </div>

      <h3 class="sv2-sub-h sv2-tr-src-h">Where people come from</h3>
      <div class="sv2-split" role="img" :aria-label="`Visits by source: ${data.sources.map((s) => `${s.label} ${s.pct}%`).join(', ')}`">
        <i v-for="(s, i) in data.sources" :key="s.source" :style="{ flex: `${s.visits} 1 0`, opacity: shade(i) }" :title="`${s.label}: ${fmt(s.visits)} (${s.pct}%)`" />
      </div>
      <ul class="sv2-src">
        <li v-for="(s, i) in data.sources" :key="s.source">
          <i :style="{ opacity: shade(i) }" aria-hidden="true" />
          <span>{{ s.label }}</span>
          <b>{{ fmt(s.visits) }}</b>
          <small>{{ s.pct }}%</small>
        </li>
      </ul>

      <div v-if="data.sites.length || data.tags?.length" class="sv2-two sv2-tr-lists">
        <div v-if="data.sites.length">
          <h3 class="sv2-sub-h">Sites that sent people</h3>
          <ul class="sv2-rank is-plain">
            <li v-for="s in data.sites.slice(0, 8)" :key="s.site">
              <span class="sv2-rank-name">{{ s.site }}</span>
              <i class="sv2-bar-track" aria-hidden="true"><u :style="{ width: `${(s.visits / data.sites[0].visits) * 100}%` }" /></i>
              <b>{{ fmt(s.visits) }}</b>
            </li>
          </ul>
        </div>
        <div v-if="data.tags?.length">
          <h3 class="sv2-sub-h">Link tags <small>?utm_source=</small></h3>
          <ul class="sv2-rank is-plain">
            <li v-for="t in data.tags.slice(0, 8)" :key="t.tag">
              <span class="sv2-rank-name">{{ t.tag }}</span>
              <i class="sv2-bar-track" aria-hidden="true"><u :style="{ width: `${(t.visits / data.tags[0].visits) * 100}%` }" /></i>
              <b>{{ fmt(t.visits) }}</b>
            </li>
          </ul>
        </div>
      </div>
      <p class="sv2-note">
        Direct is a typed address, a bookmark, or an app that sends no referrer. Add <code>?utm_source=facebook</code> (or any name) to a link you post and it is counted exactly, under Link tags. Your own
        visits and other admins’ are left out.
      </p>
    </template>
  </section>
  <StatsV2Pages :days="days" :round="round" />
</template>

<script setup>
import { computed, watch } from 'vue'
import { statsApi } from '@/api/stats'
import StatChart from '../stats/StatChart.vue'
import { countingNote, dayLabel, fmt, rangeText } from '../stats/statsFormat'
import { useStatsLoad } from '../stats/useStatsLoad'
import { against, num } from './pageLine'
import StatsV2PageHead from './StatsV2PageHead.vue'
import StatsV2Pages from './StatsV2Pages.vue'

// How many people opened the site and from where, then every page. One report for the range picked at the top of the page.
const props = defineProps({ days: { type: Number, required: true }, round: { type: Number, default: 0 } })
const emit = defineEmits(['loaded'])
const traffic = useStatsLoad((d) => statsApi.traffic(d), 'Could not load the traffic.')
const { data, error } = traffic
watch(data, (d) => d && emit('loaded', new Date()))
watch(
  () => [props.days, props.round],
  () => traffic.load(props.days),
  { immediate: true },
)

const busiest = computed(() => data.value.daily.reduce((best, d) => (d.total > best.total ? d : best), data.value.daily[0]))
// The biggest source is the strongest gold; each one after it a little fainter (never below a third).
const shade = (i) => Math.max(0.33, 1 - i * 0.12)
const line = computed(() => {
  const d = data.value
  if (!d) return error.value ? '' : null
  if (!d.total) return ''
  const top = d.sources.find((s) => s.source !== 'direct')
  return [num(fmt(d.total), against(d.total, d.previous)), ' visits, ', num(`${Math.round((d.referred / d.total) * 100)}%`), ' from other sites', ...(top ? [', most of them from ', num(top.label)] : []), '.']
})
const share = (n) => `${data.value?.total ? Math.round((n / data.value.total) * 100) : 0}%`
const series = computed(() => [
  { key: 'visits', label: 'Visits', color: 'var(--st-b)', values: data.value.daily.map((d) => d.total) },
  { key: 'referred', label: 'From other sites', color: 'var(--st-a)', type: 'line', values: data.value.daily.map((d) => d.referred) },
])
const change = computed(() => {
  const d = data.value
  if (!d?.previous) return ''
  const p = Math.round(((d.total - d.previous) / d.previous) * 100)
  return p === 0 ? 'same as before' : `${p > 0 ? '▲' : '▼'} ${Math.abs(p)}% on the ${rangeText(d.days)} before`
})
</script>
