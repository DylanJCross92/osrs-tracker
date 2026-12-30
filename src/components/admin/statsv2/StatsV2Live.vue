<template>
  <div class="sv2-rep sv2-live">
    <section class="sv2-sec" aria-labelledby="sv2-live-h">
      <StatsV2PageHead title="Live activity" :line="line">
        <template #aside>
          <button type="button" class="sv2-live-state" :class="{ 'is-paused': paused }" :aria-pressed="paused" @click="paused = !paused">
            <i class="sv2-dot" :class="{ on: !paused && !error }" aria-hidden="true" />{{ paused ? 'Paused' : 'Live' }}<span>{{ paused ? ' · tap to resume' : ' · updates every few seconds' }}</span>
          </button>
        </template>
      </StatsV2PageHead>
      <p v-if="error" class="sv2-empty" role="alert">{{ error }}</p>
      <StatsV2Skeleton v-else-if="!data" :lines="4" label="Loading live activity" />
      <template v-else>
        <StatsV2Figures :items="figures" />
        <div class="sv2-live-chart">
          <p class="sv2-ppl-chart-title">People per minute, the last 30 minutes</p>
          <div class="sv2-hours" role="img" :aria-label="`People in each of the last 30 minutes. ${data.counts.m5} in the last 5 minutes.`" @mouseleave="hover = -1">
            <span v-for="(m, i) in bars" :key="m.at" class="sv2-hour" @mouseenter="hover = i"><i :style="{ height: m.height }" :class="{ on: hover === i }" /></span>
            <p v-if="hover >= 0" class="sv2-tip" role="status" :style="{ left: `${((hover + 0.5) / bars.length) * 100}%`, transform: `translateX(${hover < 4 ? '-10%' : hover > bars.length - 5 ? '-90%' : '-50%'})` }">
              <b>{{ fmt(bars[hover].people) }}</b> {{ bars[hover].people === 1 ? 'person' : 'people' }}
              <small>{{ minuteText(bars[hover].at) }}<template v-if="hover === bars.length - 1"> · so far</template></small>
            </p>
          </div>
          <p class="sv2-ppl-axis"><span>30 minutes ago</span><span>now</span></p>
        </div>
      </template>
    </section>

    <template v-if="data">
      <section class="sv2-sec" aria-labelledby="sv2-live-people">
        <div class="sv2-sec-head"><h2 id="sv2-live-people" class="sv2-h">People on the site</h2><span>Seen in the last 30 minutes, latest first</span></div>
        <p v-if="!data.people.length" class="sv2-empty">Nobody has been on the site in the last 30 minutes.</p>
        <ul v-else class="sv2-live-people">
          <li v-for="p in people" :key="p.key">
            <component :is="p.to ? 'button' : 'div'" class="sv2-live-row" :type="p.to ? 'button' : undefined" :aria-label="p.to ? `Open everything ${p.label} did` : undefined" @click="p.to && show(p)">
              <i class="sv2-dot" :class="{ on: p.here }" aria-hidden="true" />
              <span class="sv2-live-who">
                <b>{{ p.label }}</b>
                <small v-if="p.sub">{{ p.sub }}</small>
              </span>
              <span class="sv2-live-page">{{ p.page || 'No page seen' }}</span>
              <span class="sv2-live-did">{{ p.did }}</span>
              <small class="sv2-live-when">{{ p.when }}</small>
            </component>
          </li>
        </ul>
        <p v-if="data.untracked" class="sv2-note">{{ fmt(data.untracked) }} more {{ data.untracked === 1 ? 'action' : 'actions' }} in the last 5 minutes came from browsers that asked not to be tracked, so they cannot be counted as people.</p>
        <p class="sv2-note">Your own visits and other admins' are never recorded. A person counts as here for 2 minutes after their last click or page.</p>
      </section>
      <section class="sv2-sec sv2-two" aria-label="Where people are and what they just did">
        <div>
          <h3 class="sv2-sub-h">Where they are</h3>
          <StatsV2Ranking :items="pages" :limit="8" empty="Nobody has opened a page in the last 5 minutes." />
        </div>
        <div>
          <h3 class="sv2-sub-h">What just happened</h3>
          <p v-if="!feed.length" class="sv2-empty">Nothing in the last 30 minutes.</p>
          <ul v-else class="sv2-feed sv2-live-feed">
            <li v-for="f in feed.slice(0, 14)" :key="f.at + f.name + f.key">
              <i class="sv2-feed-dot" :class="{ 'is-account': f.key.startsWith('a:') }" aria-hidden="true" />
              <span class="sv2-feed-text"><b>{{ f.who }}</b> {{ f.text }}<template v-if="f.detail"> <em>{{ f.detail }}</em></template></span>
              <small>{{ since(f.at) }}</small>
            </li>
          </ul>
        </div>
      </section>

    </template>
    <StatsV2VisitorPanel v-if="open" :visitor="panelVisitor" :sessions="journey?.key === open.key ? journey.sessions : null" :error="journeyError" :can-remove="false" @close="open = null" />
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { statsApi } from '@/api/stats'
import { describeEvent } from '@/utils/describeEvent'
import { fmt } from '../stats/statsFormat'
import { useStatsLoad } from '../stats/useStatsLoad'
import StatsV2Figures from './StatsV2Figures.vue'
import { num } from './pageLine'
import StatsV2PageHead from './StatsV2PageHead.vue'
import StatsV2Ranking from './StatsV2Ranking.vue'
import StatsV2Skeleton from './StatsV2Skeleton.vue'
import StatsV2VisitorPanel from './StatsV2VisitorPanel.vue'
import { liveFeed, livePeople, liveBars, shortAgo } from './liveModel'

// Who is on the site right now and what they are doing: the last 30 minutes, asked for again every few seconds (and straight away on Refresh).
// It ignores the page's time range. Stops asking while the tab is hidden or when paused.
const props = defineProps({ round: { type: Number, default: 0 } })
const emit = defineEmits(['loaded'])
const { data, error, load } = useStatsLoad(() => statsApi.live(), 'Could not load live activity.')
const paused = ref(false)
const hover = ref(-1)
const now = ref(Date.now())
let poll = null
let tick = null

const refresh = () => {
  if (!paused.value && document.visibilityState !== 'hidden') load()
}
onMounted(() => {
  load()
  poll = setInterval(refresh, 5000)
  tick = setInterval(() => { now.value = Date.now() }, 1000)
  document.addEventListener('visibilitychange', refresh)
})
onBeforeUnmount(() => {
  clearInterval(poll)
  clearInterval(tick)
  document.removeEventListener('visibilitychange', refresh)
})
watch(() => props.round, () => load())
watch(paused, (p) => { if (!p) load() })
watch(data, (d) => d && emit('loaded', new Date()))

// Opening a person shows everything they did in the panel on the right, as on the Visitors page, so this page stays where it is.
const open = ref(null)
const one = useStatsLoad((key) => statsApi.journey(key, 30), 'Could not load this person.')
const { data: journey, error: journeyError } = one
function show(p) {
  const raw = (data.value?.people || []).find((x) => x.key === p.key)
  open.value = { key: p.key, kind: p.key.startsWith('a:') ? 'account' : 'visitor', label: p.label, sub: p.sub, last: raw?.last, events: raw?.events || 0, areas: [], did: [], partial: true }
  one.load(p.key)
}
const panelVisitor = computed(() => (journey.value?.key === open.value.key ? { ...open.value, events: journey.value.count ?? open.value.events } : open.value))

const bars = computed(() => liveBars(data.value?.minutes))
const people = computed(() => livePeople(data.value?.people, now.value, describeEvent))
const feed = computed(() => liveFeed(data.value?.feed, describeEvent))
const pages = computed(() => (data.value?.pages || []).map((p) => ({ key: p.page, label: p.page, value: p.people })))
const since = (iso) => shortAgo(iso, now.value)
const minuteText = (iso) => new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })

const figures = computed(() => {
  const c = data.value.counts
  return [
    { label: 'Right now', value: fmt(c.m1), sub: 'in the last minute' },
    { label: 'Last 5 minutes', value: fmt(c.m5), sub: `${fmt(signedIn(5))} signed in` },
    { label: 'Last 15 minutes', value: fmt(c.m15), sub: `${fmt(signedIn(15))} signed in` },
    { label: 'Last 30 minutes', value: fmt(c.m30), sub: `${fmt(signedIn(30))} signed in` },
  ]
})
const signedIn = (minutes) => (data.value.people || []).filter((p) => p.signedIn && now.value - new Date(p.last).getTime() <= minutes * 60_000).length
const line = computed(() => {
  const d = data.value
  if (error.value) return ''
  if (!d) return null
  const n = d.counts.m5
  if (!n) return ['Nobody on the site in the last 5 minutes', d.counts.m30 ? [', ', num(fmt(d.counts.m30)), ` in the last 30.`] : '.'].flat()
  const top = d.pages[0]
  return [num(fmt(n)), ` ${n === 1 ? 'person' : 'people'} on the site in the last 5 minutes`, top ? [', most of them on ', num(top.page), '.'] : '.'].flat()
})
</script>
