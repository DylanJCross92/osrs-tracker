<template>
  <div class="sv2-two">
    <!-- Where visits come from. -->
    <section class="sv2-sec" aria-labelledby="sv2-src-h">
      <div class="sv2-sec-head"><h2 id="sv2-src-h" class="sv2-h">Where people come from</h2></div>
      <p v-if="traffic.error.value" class="sv2-empty">{{ traffic.error.value }}</p>
      <ul v-else-if="!traffic.data.value" class="sv2-rank is-sk" aria-busy="true" aria-label="Loading"><li v-for="i in 6" :key="i"><span class="sv2-sk-line" /></li></ul>
      <p v-else-if="!traffic.data.value.total" class="sv2-empty">No visits counted in this time yet.</p>
      <template v-else>
        <p class="sv2-lede"><b>{{ fmt(traffic.data.value.total) }}</b> {{ traffic.data.value.total === 1 ? 'visit' : 'visits' }}<template v-if="traffic.data.value.previous"></template></p>
        <ul class="sv2-rank">
          <li v-for="s in traffic.data.value.sources.slice(0, 6)" :key="s.source">
            <span class="sv2-rank-name">{{ s.label }}</span>
            <i class="sv2-bar-track" aria-hidden="true"><u :style="{ width: `${(s.visits / traffic.data.value.sources[0].visits) * 100}%` }" /></i>
            <b>{{ fmt(s.visits) }}</b><small>{{ s.pct }}%</small>
          </li>
        </ul>
      </template>
    </section>

    <!-- The pages people open most. -->
    <section class="sv2-sec" aria-labelledby="sv2-pg-h">
      <div class="sv2-sec-head">
        <h2 id="sv2-pg-h" class="sv2-h">Most active pages</h2>
        
      </div>
      <p v-if="pages.error.value" class="sv2-empty">{{ pages.error.value }}</p>
      <ul v-else-if="!pages.data.value" class="sv2-rank is-sk" aria-busy="true" aria-label="Loading"><li v-for="i in 6" :key="i"><span class="sv2-sk-line" /></li></ul>
      <p v-else-if="!pages.data.value.pages.length" class="sv2-empty">No page views in this time yet.</p>
      <ul v-else class="sv2-rank is-pages">
        <li v-for="p in pages.data.value.pages.slice(0, 6)" :key="p.path">
          <span class="sv2-rank-name">{{ pageName(p.path) }}<small>{{ p.path }}</small></span>
          <i class="sv2-bar-track" aria-hidden="true"><u :style="{ width: `${(p.views / pages.data.value.pages[0].views) * 100}%` }" /></i>
          <b>{{ fmt(p.views) }}</b><small>{{ peopleCount(p.people) }}</small>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup>
import { watch } from 'vue'
import { statsApi } from '@/api/stats'
import { areaLabel, fmt, peopleCount } from '../stats/statsFormat'
import { useStatsLoad } from '../stats/useStatsLoad'

// Where visits come from, and the pages people open most, for the range picked at the top of the page.
const props = defineProps({ days: { type: Number, required: true }, round: { type: Number, default: 0 } })
const group = true
const traffic = useStatsLoad((d) => statsApi.traffic(d), 'Could not load the traffic.')
const pages = useStatsLoad((d, g) => statsApi.topPages(d, g), 'Could not load the pages.')
watch(() => [props.days, props.round], () => traffic.load(props.days), { immediate: true })
watch(() => [props.days, props.round], () => pages.load(props.days, group), { immediate: true })

const pageName = (path) => areaLabel(String(path).split('/')[1] || 'home')
</script>
