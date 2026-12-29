<template>
  <section class="sv2-sec sv2-people" aria-labelledby="sv2-ppl-h">
    <div class="sv2-sec-head">
      <h2 id="sv2-ppl-h" class="sv2-h">People</h2>
    </div>

    <p v-if="error" class="sv2-empty">{{ error }}</p>
    <div v-else-if="!data" class="sv2-ppl is-sk" aria-busy="true" aria-label="Loading the people figures"><div v-for="i in 3" :key="i"><span class="sv2-sk-line is-short" /><span class="sv2-sk-line sv2-sk-big" /><span class="sv2-sk-line" /></div></div>
    <template v-else>
      <div class="sv2-ppl">
        <!-- Right now -->
        <div class="sv2-ppl-col">
          <h3><i class="sv2-dot" :class="{ on: live?.online > 0 }" aria-hidden="true" />Online now</h3>
          <p class="sv2-ppl-big"><b>{{ live ? fmt(live.online) : '–' }}</b> <span>{{ live?.online === 1 ? 'person' : 'people' }}</span></p>
          <p v-if="lastHour != null" class="sv2-ppl-sub"><b>{{ fmt(lastHour) }}</b> in the last hour</p>
          <div v-if="bars.length" class="sv2-hours" role="img" :aria-label="`People in each of the last 24 hours. ${busiestText}`" @mouseleave="hover = -1">
            <span v-for="(h, i) in bars" :key="h.at" class="sv2-hour" @mouseenter="hover = i"><i :style="{ height: h.height }" :class="{ on: hover === i }" /></span>
            <p v-if="hover >= 0" class="sv2-tip" role="status" :style="{ left: `${((hover + 0.5) / bars.length) * 100}%`, transform: `translateX(${hover < 4 ? '-10%' : hover > bars.length - 5 ? '-90%' : '-50%'})` }">
              <b>{{ fmt(bars[hover].people) }}</b> {{ bars[hover].people === 1 ? 'person' : 'people' }}
              <small>{{ hourRange(bars[hover].at) }}<template v-if="hover === bars.length - 1"> · so far</template></small>
            </p>
          </div>
          <p v-if="bars.length" class="sv2-ppl-axis"><span>24 hours ago</span><span>now</span></p>
        </div>

        <!-- Today and this week -->
        <div v-for="p in periods" :key="p.key" class="sv2-ppl-col">
          <h3>{{ p.title }}</h3>
          <p class="sv2-ppl-big">
            <b>{{ fmt(p.now.people) }}</b> <span>{{ p.now.people === 1 ? 'person' : 'people' }}</span>
            <em v-if="p.change" class="sv2-pill" :class="`is-${p.change.dir}`"><span aria-hidden="true">{{ p.change.arrow }}</span><span class="sr-only">{{ p.change.said }}</span> {{ p.change.text }}</em>
          </p>
          <ul v-if="p.before" class="sv2-compare">
            <li v-for="bar in p.bars" :key="bar.label" :class="{ 'is-before': bar.before }"><span>{{ bar.label }}</span><i aria-hidden="true"><u :style="{ width: bar.width }" /></i><b>{{ fmt(bar.n) }}</b></li>
          </ul>
          <p class="sv2-ppl-sub"><b class="is-back">{{ fmt(p.now.returning) }}</b> returning · <b>{{ fmt(p.now.fresh) }}</b> new</p>
        </div>
      </div>

      <div class="sv2-ppl-chart">
        <p class="sv2-ppl-chart-title">People per day, the last two weeks</p>
        <StatChart :labels="data.daily.map((d) => d.day)" :series="series" :height="190" legend />
      </div>
    </template>
  </section>
</template>

<script setup>
import { computed, ref } from 'vue'
import StatChart from '../stats/StatChart.vue'
import { busiestHour, fmt } from '../stats/statsFormat'
import { buildPeriods, hourBars } from './peopleModel'

// Online now, today and this week against the stretch before, and the last two weeks day by day. Kept short on purpose.
const props = defineProps({ data: { type: Object, default: null }, live: { type: Object, default: null }, error: { type: String, default: '' } })

const periods = computed(() => (props.data ? buildPeriods(props.data) : []))
const lastHour = computed(() => props.live?.windows.find((w) => w.key === 'hour')?.people ?? null)
const bars = computed(() => hourBars(props.live?.hourly))
const hover = ref(-1)
const hourRange = (iso) => `${hourText(iso)} – ${hourText(new Date(new Date(iso).getTime() + 3_600_000))}`
const hourText = (iso) => new Date(iso).toLocaleTimeString([], { hour: 'numeric' })
const busiestText = computed(() => {
  const b = busiestHour(props.live?.hourly)
  return b ? `Busiest hour: ${hourText(b.at)}, ${fmt(b.people)} ${b.people === 1 ? 'person' : 'people'}.` : 'Nobody in the last 24 hours.'
})
const series = computed(() => [
  { key: 'people', label: 'People', color: 'var(--st-a)', values: props.data.daily.map((d) => d.people) },
  { key: 'returning', label: 'Had been before', color: 'var(--st-b)', type: 'line', values: props.data.daily.map((d) => d.returning) },
])
</script>
