<template>
  <div class="sx-head">
    <h2 id="sx-traffic-title">Traffic and pages</h2>
    <div class="st-range" role="group" aria-label="Traffic time range">
      <button v-for="d in [1, 7, 30]" :key="d" type="button" class="st-range-btn" :class="{ on: days === d }" :aria-pressed="days === d" @click="days = d">{{ rangeText(d) }}</button>
    </div>
  </div>
  <div class="sx-cols">
    <div>
      <h3>Where people come from</h3>
      <p v-if="trafficError" class="cl-banner is-error" role="alert">{{ trafficError }}</p>
      <p v-else-if="!traffic" class="st-empty">Loading…</p>
      <p v-else-if="!traffic.total" class="st-empty">No visits counted in this time yet.</p>
      <template v-else>
        <p class="sx-note">{{ count(traffic.total, 'visit') }}<template v-if="traffic.previous">, {{ fmt(traffic.previous) }} in the {{ rangeText(days) }} before</template></p>
        <ul class="sx-bars">
          <li v-for="s in traffic.sources" :key="s.source">
            <span>{{ s.label }}</span><i aria-hidden="true"><u :style="{ width: `${(s.visits / traffic.sources[0].visits) * 100}%` }" /></i><b>{{ fmt(s.visits) }}</b><small>{{ s.pct }}%</small>
          </li>
        </ul>
        <p v-if="traffic.sites?.length" class="sx-note"><b>Sites:</b> {{ traffic.sites.slice(0, 6).map((s) => `${s.site} ${fmt(s.visits)}`).join(' · ') }}</p>
        <p v-if="traffic.tags?.length" class="sx-note"><b>Tagged links:</b> {{ traffic.tags.slice(0, 6).map((t) => `${t.tag} ${fmt(t.visits)}`).join(' · ') }}</p>
      </template>
    </div>
    <div>
      <h3>Most active pages</h3>
      <p v-if="pagesError" class="cl-banner is-error" role="alert">{{ pagesError }}</p>
      <p v-else-if="!pages" class="st-empty">Loading…</p>
      <p v-else-if="!pages.pages.length" class="st-empty">No page views in this time yet.</p>
      <template v-else>
        <label class="sx-check"><input v-model="group" type="checkbox" /> Count all profiles, items and the like as one</label>
        <ul class="sx-bars is-pages">
          <li v-for="p in pages.pages" :key="p.path">
            <span>{{ pageName(p.path) }}<small>{{ p.path }}</small></span><i aria-hidden="true"><u :style="{ width: `${(p.views / pages.pages[0].views) * 100}%` }" /></i><b>{{ fmt(p.views) }}</b><small>{{ peopleCount(p.people) }}</small>
          </li>
        </ul>
      </template>
    </div>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue'
import { statsApi } from '@/api/stats'
import { areaLabel, count, fmt, peopleCount, rangeText } from '../statsFormat'
import { useStatsLoad } from '../useStatsLoad'

// Where visits come from, and the pages they land on and move to.
const days = ref(7)
const group = ref(true)
const sources = useStatsLoad((d) => statsApi.traffic(d), 'Could not load the traffic.')
const { data: traffic, error: trafficError } = sources
const top = useStatsLoad((d, g) => statsApi.topPages(d, g), 'Could not load the pages.')
const { data: pages, error: pagesError } = top
watch(days, (d) => sources.load(d), { immediate: true })
watch([days, group], ([d, g]) => top.load(d, g), { immediate: true })

const pageName = (path) => areaLabel(String(path).split('/')[1] || 'home')
</script>
