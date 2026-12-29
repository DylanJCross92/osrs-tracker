<template>
  <section class="sv2-sec" aria-label="Funnels">
    <StatsV2PageHead title="Funnels" :aside="scopeText" :line="line" />

    <div class="sv2-vis-tools">
      <SiteSelect v-model="funnelKey" :options="FUNNEL_OPTIONS" aria-label="Which funnel" align="left" />
      <div class="sv2-vis-filters">
        <SiteSelect v-model="segment" :options="segmentOptions" aria-label="Which people" />
        <SiteSelect v-model="period" :options="periodOptions" aria-label="When people were first seen" />
      </div>
    </div>

    <p v-if="error" class="sv2-empty" role="alert">{{ error }}</p>
    <div v-else-if="!data" class="sv2-fn is-sk" aria-busy="true" aria-label="Loading the funnel"><span v-for="i in 5" :key="i" class="sv2-sk-line" /></div>
    <p v-else-if="!summary" class="sv2-empty">Nobody has been recorded for this funnel yet.</p>
    <template v-else>
      <p v-if="summary.worst" class="sv2-fn-worst" role="note">
        <b>Biggest drop:</b> between “{{ summary.worst.from }}” and “{{ summary.worst.to }}”, {{ peopleCount(summary.worst.lost) }} ({{ summary.worst.lostPct }}%) did not go on.
      </p>

      <ol class="sv2-fn" :aria-label="`${funnel.label} steps`">
        <template v-for="r in rows" :key="r.key">
          <li v-if="r.drop" class="sv2-fn-drop" :class="{ 'is-worst': r.drop.worst }">
            <span class="sv2-fn-drop-main">
              <span aria-hidden="true">↓</span>
              <b>{{ pctText(r.drop.carried) }}</b> carried on
              <span class="sv2-fn-lost">{{ fmt(r.drop.lost) }} lost</span>
              <em v-if="r.drop.worst">Biggest drop</em>
              <em v-if="r.drop.small" class="is-warn" title="Few people reached the step before, so this percentage may be chance">Small sample</em>
            </span>
            <small v-if="r.drop.time">typically {{ r.drop.time }} after the step before</small>
          </li>
          <li class="sv2-fn-step">
            <div class="sv2-fn-head">
              <span class="sv2-fn-label">{{ r.label }}</span>
              <b>{{ fmt(r.value) }}</b>
              <small>{{ pctText(r.ofFirst) }}</small>
            </div>
            <i class="sv2-fn-track" role="img" :aria-label="`${r.label}: ${fmt(r.value)} people in order`">
              <u v-if="r.ghost" class="is-ghost" :style="{ width: `${r.ghost}%` }" />
              <u :class="{ 'is-worst': r.drop?.worst }" :style="{ width: `${r.width}%` }" />
            </i>
            <p v-if="r.skipped" class="sv2-fn-skip">{{ fmt(r.skipped.did) }} did this at any point, {{ fmt(r.skipped.without) }} of them without getting here in order</p>
          </li>
        </template>
      </ol>
      <p class="sv2-fn-key"><i aria-hidden="true" /> Solid bar: people who reached the step in order. <i class="is-ghost" aria-hidden="true" /> Faint bar: everyone who did it at all, in any order.</p>
      <p v-if="data.capped" class="sv2-note">Only the first 400,000 events are read, so the oldest people may be missing.</p>

      <ul v-if="notes.length" class="sv2-fn-notes">
        <li v-for="(n, i) in shownNotes" :key="i">
          <b>{{ n.title }}</b>
          <span>{{ n.text }}</span>
        </li>
      </ul>
      <button v-if="notes.length > NOTES" type="button" class="sv2-more" @click="allNotes = !allNotes">{{ allNotes ? 'Show fewer' : `Show ${notes.length - NOTES} more` }}</button>

      <p class="sv2-note">Steps are counted in order. Fewer than 10 people at a step, or 30 in the view, is a small sample, so one person can move the percentages a lot.</p>
    </template>
  </section>
  <StatsV2PageFlow :days="period" :segment="segment" />
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import SiteSelect from '@/components/SiteSelect.vue'
import '@/assets/css/shared-dashboard+planner+4more.css'
import { statsApi } from '@/api/stats'
import { fmt, peopleCount, rangeText } from '../stats/statsFormat'
import { useStatsLoad } from '../stats/useStatsLoad'
import { FUNNEL_OPTIONS, funnelSummary, insightsFor, pctText, stepRows } from './funnelModel'
import StatsV2PageFlow from './StatsV2PageFlow.vue'
import { num } from './pageLine'
import StatsV2PageHead from './StatsV2PageHead.vue'

// How far people get through the steps of one part of the site, and where they stop. The people are those first seen in the range at the top of
// the page (or everyone ever recorded), in one group.
const props = defineProps({ days: { type: Number, required: true }, round: { type: Number, default: 0 } })
const emit = defineEmits(['loaded'])
const NOTES = 3
const funnelKey = ref('registration')
const segment = ref('all')
// 0 is everyone ever recorded; anything else follows the page's range, and goes back to it when the range changes.
const period = ref(props.days)
watch(() => props.days, (d) => (period.value = d))

const { data, error, load } = useStatsLoad((days, seg) => statsApi.funnels(days, seg), 'Could not load the funnels.')
watch(() => [period.value, segment.value, props.round], () => load(period.value, segment.value), { immediate: true })

watch(data, (d) => d && emit('loaded', new Date()))
const funnel = computed(() => data.value.funnels.find((f) => f.key === funnelKey.value) || data.value.funnels[0])
const rows = computed(() => stepRows(funnel.value))
const summary = computed(() => funnelSummary(funnel.value))
const line = computed(() => {
  if (!data.value) return error.value ? '' : null
  const s = summary.value
  if (!s) return ''
  const name = FUNNEL_OPTIONS.find((o) => o.value === funnelKey.value)?.label || funnel.value.label
  const tone = s.finishedPct >= 25 ? 'good' : s.finishedPct < 10 ? 'bad' : ''
  return [num(name), ': ', num(fmt(s.finished), tone), ' of ', num(fmt(s.started)), ' people got all the way through (', num(`${s.finishedPct}%`, tone), ').']
})
const segmentOptions = computed(() => (data.value?.segments || [{ key: 'all', label: 'Everyone' }]).map((s) => ({ value: s.key, label: s.label, hint: s.people != null ? fmt(s.people) : undefined })))
const periodOptions = computed(() => [
  { value: props.days, label: `Last ${rangeText(props.days)}` },
  { value: 0, label: 'All time' },
])
const scopeText = computed(() => (period.value ? `People first seen in the last ${rangeText(period.value)}` : 'Everyone recorded, all time'))
const allNotes = ref(false)
const notes = computed(() => (data.value ? insightsFor(data.value.insights, funnelKey.value, funnel.value.label) : []))
const shownNotes = computed(() => (allNotes.value ? notes.value : notes.value.slice(0, NOTES)))
</script>
