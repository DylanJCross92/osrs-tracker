<template>
  <section class="sv2-vsum" aria-label="Visitors at a glance">
    <StatsV2PageHead title="Visitors" :aside="`Last ${rangeText(days)}`" :line="line" />
    <p v-if="error" class="sv2-empty" role="alert">{{ error }}</p>
    <div v-else-if="!data" class="sv2-vsum-sk" aria-busy="true" aria-label="Loading the visitor numbers"><span class="sv2-sk-line" /><span class="sv2-sk-line is-short" /></div>
    <p v-else-if="!t.people" class="sv2-empty">Nobody has visited in this time yet.</p>
    <template v-else>
      <p v-if="data.since && data.since > data.daily[0].day" class="sv2-note">Visitor records start on {{ dayLabel(data.since) }}, so this covers less than {{ rangeText(days) }}.</p>
      <dl class="sv2-vsum-figs">
        <div>
          <dt>People</dt>
          <dd>{{ fmt(t.people) }}</dd>
          <small><template v-if="change">{{ change }} · </template>{{ fmt(t.signedIn) }} signed in</small>
        </div>
        <div>
          <dt>{{ days === 1 ? 'In a typical hour' : 'On a typical day' }}</dt>
          <dd>{{ fmt(t.perDay) }}</dd>
          <small>{{ fmt(t.today) }} {{ days === 1 ? 'this hour' : 'today' }}</small>
        </div>
        <div>
          <dt>First time here</dt>
          <dd>{{ fmt(t.fresh) }}</dd>
          <small>{{ percent(t.fresh, t.people) }} of everyone</small>
        </div>
        <div>
          <dt>Came back</dt>
          <dd class="is-good">{{ fmt(t.cameBack.n) }}</dd>
          <small>of {{ fmt(t.cameBack.of) }} who could have</small>
        </div>
      </dl>
    </template>
  </section>
</template>

<script setup>
import { computed, watch } from 'vue'
import { statsApi } from '@/api/stats'
import { dayLabel, fmt, rangeText } from '../stats/statsFormat'
import { useStatsLoad } from '../stats/useStatsLoad'
import { against, num, positive } from './pageLine'
import StatsV2PageHead from './StatsV2PageHead.vue'

// The top of the Visitors page: four figures on how many people came and how many came back. The range is the
// page's own (24h, 7, 30 or 90 days), unlike the list below it, which only reaches back a week.
const props = defineProps({ days: { type: Number, required: true }, round: { type: Number, default: 0 } })
const { data, error, load } = useStatsLoad((d) => statsApi.audience(d), 'Could not load the visitor numbers.')
watch(() => [props.days, props.round], () => load(props.days), { immediate: true })

const t = computed(() => data.value.totals)
const percent = (n, of) => {
  if (!of) return '0%'
  const p = (n / of) * 100
  return p > 0 && p < 1 ? 'under 1%' : `${Math.round(p)}%`
}
const line = computed(() => {
  if (!data.value) return error.value ? '' : null
  if (!t.value.people) return ''
  return [num(fmt(t.value.people), against(t.value.people, t.value.previous)), ` ${t.value.people === 1 ? 'person' : 'people'}, `, num(fmt(t.value.fresh)), ' new, ', num(fmt(t.value.cameBack.n), positive(t.value.cameBack.n)), ' came back, ', num(fmt(t.value.signedIn), positive(t.value.signedIn)), ' signed in.']
})
const change = computed(() => {
  const { people, previous } = t.value
  if (!previous) return ''
  const p = Math.round(((people - previous) / previous) * 100)
  return p === 0 ? 'same as before' : `${p > 0 ? '▲' : '▼'} ${Math.abs(p)}%`
})
</script>
