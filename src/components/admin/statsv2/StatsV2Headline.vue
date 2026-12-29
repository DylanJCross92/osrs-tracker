<template>
  <StatsV2PageHead title="Overview" :aside="`Last ${rangeText(days)}`" :line="line" />
</template>

<script setup>
import { computed, watch } from 'vue'
import { statsApi } from '@/api/stats'
import { fmt, rangeText } from '../stats/statsFormat'
import { against, num } from './pageLine'
import StatsV2PageHead from './StatsV2PageHead.vue'
import { useStatsLoad } from '../stats/useStatsLoad'

// The one sentence at the top of the Overview: how many people came in the range picked, and how many of them have been on more than one day.
const props = defineProps({ days: { type: Number, required: true }, round: { type: Number, default: 0 } })
const { data, error, load } = useStatsLoad((d) => statsApi.audience(d), 'Could not load the visitor numbers.')
watch(() => [props.days, props.round], () => load(props.days), { immediate: true })

const t = computed(() => data.value.totals)
const line = computed(() => {
  if (!data.value) return error.value ? '' : null
  if (!t.value.people) return 'Nobody has visited in this time yet.'
  const people = [num(fmt(t.value.people), against(t.value.people, t.value.previous)), ` ${t.value.people === 1 ? 'person' : 'people'} visited`]
  if (!t.value.cameBack.of) return [...people, '.']
  const share = (t.value.cameBack.n / t.value.cameBack.of) * 100
  return [...people, ', ', num(percent(t.value.cameBack.n, t.value.cameBack.of), share >= 40 ? 'good' : share < 15 ? 'bad' : ''), ' of them on more than one day.']
})
const percent = (n, of) => {
  if (!of) return '0%'
  const p = (n / of) * 100
  return p > 0 && p < 1 ? 'under 1%' : `${Math.round(p)}%`
}
</script>
