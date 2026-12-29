<template>
  <div class="sv2-rep">
    <section class="sv2-sec" aria-labelledby="sv2-gr-h">
      <StatsV2PageHead title="Site growth" :aside="`New in the last ${rangeText(days)}`" :line="line" />
      <p v-if="overview.error.value" class="sv2-empty" role="alert">{{ overview.error.value }}</p>
      <StatsV2Skeleton v-else-if="!metrics.length" :lines="6" label="Loading the growth numbers" />
      <template v-else>
        <div class="sv2-tr-chart">
          <StatChart :key="current.key" :labels="current.labels" :series="[{ key: current.key, label: current.label, color: 'var(--st-b)', values: current.values }]" :format="current.format" :height="200" empty-text="Nothing new in this time yet." />
        </div>
        <ul class="sv2-grow" aria-label="Pick what to chart">
          <li v-for="m in metrics" :key="m.key">
            <button type="button" :class="{ on: m.key === current.key }" :aria-pressed="m.key === current.key" @click="picked = m.key">
              <span class="sv2-grow-name">{{ m.label }}</span>
              <span class="sv2-pgt-spark" aria-hidden="true"><i v-for="(n, i) in m.values" :key="i" :style="{ height: barHeight(n, m.values) }" /></span>
              <b>{{ m.total }}</b>
              <small :class="{ 'sv2-up': m.added > 0 }">{{ m.addedText }}</small>
              <em v-if="m.chip" :class="m.chipClass">{{ m.chip }}</em>
            </button>
          </li>
        </ul>
        <p class="sv2-note">The chip compares the latest half of the range with the half before it. Pick a line to chart it.</p>
      </template>
    </section>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { statsApi } from '@/api/stats'
import StatChart from '../stats/StatChart.vue'
import { trend, trendLabel } from '../stats/overviewData'
import { compact, fmt, lastBuckets, rangeText } from '../stats/statsFormat'
import { useStatsLoad } from '../stats/useStatsLoad'
import { num } from './pageLine'
import StatsV2PageHead from './StatsV2PageHead.vue'
import StatsV2Skeleton from './StatsV2Skeleton.vue'

// How the site is growing: accounts, players, claims, follows, clans, competitions, visitors and XP, each a line you can open as a chart.
const props = defineProps({ days: { type: Number, required: true }, round: { type: Number, default: 0 } })
const emit = defineEmits(['loaded'])
const overview = useStatsLoad((d) => statsApi.overview(d), 'Could not load the growth numbers.')
const shares = useStatsLoad((d) => statsApi.shares(d), 'Could not load the visitors.')
const xpData = useStatsLoad((d) => statsApi.dailyXp(d), 'Could not load the XP.')
watch(() => [props.days, props.round], ([d]) => { overview.load(d); shares.load(d); xpData.load(d) }, { immediate: true })
watch(overview.data, (d) => d && emit('loaded', new Date()))
const picked = ref('')

const CHIP = { up: 'sv2-up', down: 'sv2-down' }
const metrics = computed(() => {
  const o = overview.data.value
  if (!o) return []
  const labels = lastBuckets(props.days)
  const make = (key, label, total, added, addedText, values, lbls = labels, format) => {
    const t = trend(values)
    return { key, label, total, added, addedText, values, labels: lbls, format, chip: trendLabel(t), chipClass: CHIP[t.dir] || '' }
  }
  const list = []
  const v = shares.data.value?.daily
  if (v) list.push(make('visitors', 'Visitors', fmt(v.reduce((s, d) => s + d.site, 0)), 1, `in ${rangeText(props.days)}`, v.map((d) => d.site), v.map((d) => d.day)))
  for (const g of o.growth) list.push(make(g.key, g.label, fmt(g.total), g.added, g.added > 0 ? `+${fmt(g.added)}` : 'none new', g.daily))
  const xp = xpData.data.value?.days
  if (xp) {
    const rows = props.days === 1 ? xp : xp.slice(-props.days)
    const total = rows.reduce((s, d) => s + d.xp, 0)
    list.push(make('xp', 'XP gained', compact(total), total, `${compact(rows[rows.length - 1].xp)} ${props.days === 1 ? 'this hour' : 'today'}`, rows.map((d) => d.xp), rows.map((d) => d.day), compact))
  }
  return list
})
const line = computed(() => {
  if (!metrics.value.length) return overview.error.value ? '' : null
  const pick = metrics.value.filter((m) => m.key !== 'visitors' && m.key !== 'xp').slice(0, 3)
  const out = []
  pick.forEach((m, i) => out.push(i ? ', ' : '', num(m.total), ` ${m.label.toLowerCase()} (`, num(m.addedText, m.added > 0 ? 'good' : 'bad'), ')'))
  return [...out, '.']
})
const current = computed(() => metrics.value.find((m) => m.key === picked.value) || metrics.value[0])
const barHeight = (n, values) => (n ? `${Math.max(12, (n / Math.max(...values, 1)) * 100)}%` : '2px')
</script>
