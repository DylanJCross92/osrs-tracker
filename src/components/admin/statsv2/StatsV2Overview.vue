<template>
  <div class="sv2-ov">
    <!-- What needs you, only when something does. -->
    <p v-if="attention.length" class="sv2-attn" aria-label="Needs your attention">
      <RouterLink v-for="a in attention" :key="a.key" class="sv2-chip" :to="a.to">{{ a.text }} <span aria-hidden="true">→</span></RouterLink>
    </p>

    <!-- The one sentence: how many people came, and how many came back. -->
    <StatsV2Headline :days="days" :round="round" />

    <!-- Who is here: online now, today and this week against the stretch before. -->
    <StatsV2People :data="homeData" :live="liveData" :error="home.error.value" />

    <!-- The headline figures, each with its own small chart and how the latest stretch compares with the one before it. -->
    <section class="sv2-sec" aria-labelledby="sv2-kpi-h">
    <h2 id="sv2-kpi-h" class="sv2-h">The last {{ rangeText(days) }}</h2>
    <ul class="sv2-kpis">
      <li v-for="t in tiles" :key="t.key" :class="{ 'is-sk': !t.ready }">
        <span class="sv2-kpi-label">{{ t.label }}</span>
        <span class="sv2-kpi-row">
          <b class="sv2-kpi-num">{{ t.ready ? t.num : '000' }}</b>
          <StatSpark v-if="t.ready && t.values.length > 1" class="sv2-kpi-spark" :values="t.values" />
        </span>
        <span class="sv2-kpi-delta">
          <template v-if="t.ready && t.chip"><b class="sv2-delta" :class="`is-${t.trend.dir}`">{{ t.chip }}</b> {{ t.versus }}</template>
          <template v-else-if="t.ready">{{ t.sub }}</template>
          <template v-else>Loading</template>
        </span>
        <small v-if="t.ready && t.chip && t.sub">{{ t.sub }}</small>
      </li>
    </ul>
    </section>

    <!-- People per day. -->
    <section class="sv2-sec" aria-labelledby="sv2-people-h">
      <div class="sv2-sec-head"><h2 id="sv2-people-h" class="sv2-h">Visitors per {{ unit }}</h2><span>First visits of the day, with the accounts that signed in or came back as a line.</span></div>
      <p v-if="shares.error.value" class="sv2-empty">{{ shares.error.value }}</p>
      <div v-else-if="!daily" class="sv2-chart-sk" aria-busy="true" aria-label="Loading the chart" />
      <StatChart v-else :labels="chartDays" :series="peopleSeries" legend :height="210" empty-text="No visitors recorded in this time yet." />
    </section>

    <!-- Where people come from, and which pages they open. -->
    <StatsV2Traffic :days="days" :round="round" />

    <!-- What people use, as a table. -->
    <StatsV2Usage :days="days" :features="featuresData.data.value?.features || null" :events="events" :error="featuresData.error.value || eventsData.error.value" />

    <!-- Which features go with people coming back. -->
    <StatsV2Features :data="homeData" />

    <!-- What just happened. -->
    <section class="sv2-sec" aria-labelledby="sv2-feed-h">
      <h2 id="sv2-feed-h" class="sv2-h">Latest activity</h2>
      <p v-if="overviewData.error.value" class="sv2-empty">{{ overviewData.error.value }}</p>
      <ul v-else-if="!overview" class="sv2-feed is-sk" aria-busy="true" aria-label="Loading"><li v-for="i in 6" :key="i"><span class="sv2-sk-line" /></li></ul>
      <p v-else-if="!overview.feed.length" class="sv2-empty">Nothing yet.</p>
      <ul v-else class="sv2-feed">
        <li v-for="(f, i) in overview.feed.slice(0, 8)" :key="i">
          <i class="sv2-feed-dot" :class="`is-${f.kind}`" aria-hidden="true" />
          <span class="sv2-feed-text"><b>{{ feedTitle(f) }}</b> {{ f.text }}</span>
          <small>{{ ago(f.at) }}</small>
        </li>
      </ul>
      <p class="sv2-note">Newest first: accounts, players, claims, follows, clans, competitions and feedback.</p>
    </section>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, watch } from 'vue'
import { statsApi } from '@/api/stats'
import { eventGroup } from '@/utils/eventGroups'
import StatChart from '../stats/StatChart.vue'
import StatSpark from '../stats/StatSpark.vue'
import StatsV2Usage from './StatsV2Usage.vue'
import StatsV2Headline from './StatsV2Headline.vue'
import StatsV2People from './StatsV2People.vue'
import StatsV2Traffic from './StatsV2Traffic.vue'
import StatsV2Features from './StatsV2Features.vue'
import { conversion, sharingSummary, trend, trendLabel } from '../stats/overviewData'
import { ago, count, fmt, lastBuckets, rangeText } from '../stats/statsFormat'
import { useStatsLoad } from '../stats/useStatsLoad'

const props = defineProps({ days: { type: Number, required: true }, round: { type: Number, default: 0 } })
const emit = defineEmits(['loaded'])

const unit = computed(() => (props.days === 1 ? 'hour' : 'day'))

// The same data the current statistics read, so every number matches the report it comes from.
const live = useStatsLoad(() => statsApi.active(), 'Could not load who is online.')
const home = useStatsLoad(() => statsApi.home(), 'Could not load the people figures.')
const homeData = home.data
const shares = useStatsLoad((d) => statsApi.shares(d), 'Could not load the visitors and shares.')
const overviewData = useStatsLoad((d) => statsApi.overview(d), 'Could not load the overview.')
const activeData = useStatsLoad((d) => statsApi.dailyActive(d), 'Could not load the active accounts.')
const eventsData = useStatsLoad((d) => statsApi.events(d), 'Could not load the actions.')
const featuresData = useStatsLoad((d) => statsApi.features(d), 'Could not load the parts of the site.')
const liveData = live.data
const overview = overviewData.data
const active = computed(() => activeData.data.value?.days || null)
const events = computed(() => eventsData.data.value?.events || null)

function loadAll() {
  shares.load(props.days)
  overviewData.load(props.days)
  activeData.load(props.days)
  eventsData.load(props.days)
  featuresData.load(props.days)
  live.load()
  home.load()
}
watch(() => [props.days, props.round], loadAll, { immediate: true })
// Who is online keeps itself current while the page is in view.
let timer = 0
onMounted(() => (timer = setInterval(() => !document.hidden && live.load(), 60_000)))
onBeforeUnmount(() => clearInterval(timer))
// The page says when it last had everything.
watch(
  () => [shares.data.value, overviewData.data.value, activeData.data.value, eventsData.data.value, featuresData.data.value, home.data.value],
  (all) => all.every(Boolean) && emit('loaded', new Date()),
)

// --- needs attention --------------------------------------------------------------------------------------------------
const attention = computed(() => (overview.value?.pendingClaims ? [{ key: 'claims', text: `${count(overview.value.pendingClaims, 'profile claim')} waiting`, to: { name: 'adminClaims' } }] : []))

// --- headline figures -------------------------------------------------------------------------------------------------
const daily = computed(() => shares.data.value?.daily || null)
const grow = (key) => overview.value?.growth.find((g) => g.key === key) || null
const sumDaily = (list) => lastBuckets(props.days).map((_, i) => list.reduce((s, e) => s + (e.daily[i] || 0), 0))
const isPage = (e) => eventGroup(e.name).key === 'pages'
const share = computed(() => sharingSummary(shares.data.value))
// "▲ 15933%" says nothing more than "a lot more", so a huge rise is capped.
const chipOf = (t) => (t.dir === 'up' && t.pct > 999 ? '▲ 999%+' : trendLabel(t))
const tiles = computed(() => {
  const d = daily.value
  const visits = d ? d.reduce((s, x) => s + x.site, 0) : null
  const accounts = grow('accounts')
  const players = grow('players')
  const act = active.value
  const last = act ? act[act.length - 1] : null
  const actionList = (events.value || []).filter((e) => !isPage(e))
  const pageTotal = (events.value || []).filter(isPage).reduce((s, e) => s + e.total, 0)
  const none = trend([])
  const versus = `vs the ${props.days === 1 ? '12 hours' : `${Math.floor(props.days / 2)} days`} before`
  const make = (key, label, ready, num, sub, t, values = []) => ({ key, label, ready, num, sub, values, trend: t, chip: ready ? chipOf(t) : '', versus })
  return [
    make('visitors', 'Visitors', !!d, fmt(visits), d ? `${fmt(d[d.length - 1].site)} ${props.days === 1 ? 'this hour' : 'today'}` : '', d ? trend(d.map((x) => x.site)) : none, d?.map((x) => x.site)),
    make('signups', 'New accounts', !!accounts, fmt(accounts?.added), accounts ? `${conversion(accounts.added, visits)} of visitors · ${fmt(accounts.total)} in all` : '', accounts ? trend(accounts.daily) : none, accounts?.daily),
    make('active', 'Active accounts', !!act, fmt(act && props.days === 1 ? activeData.data.value.total : last?.active), overview.value ? `${fmt(overview.value.activeWeek)} in the last 7 days` : '', act ? trend(act.map((x) => x.active)) : none, act?.map((x) => x.active)),
    make('actions', 'Things people did', !!events.value, fmt(actionList.reduce((s, e) => s + e.total, 0)), `${fmt(pageTotal)} page views`, events.value ? trend(sumDaily(actionList)) : none, events.value ? sumDaily(actionList) : []),
    make('shares', 'Shares', !!share.value, fmt(share.value?.shares), share.value ? `${count(share.value.visits, 'visit')} from shared links` : '', d ? trend(d.map((x) => x.shares)) : none, d?.map((x) => x.shares)),
    make('players', 'Tracked players', !!players, fmt(players?.total), players ? `+${fmt(players.added)} in ${rangeText(props.days)}` : '', players ? trend(players.daily) : none, players?.daily),
  ]
})

// --- the chart --------------------------------------------------------------------------------------------------------
const chartDays = computed(() => daily.value?.map((d) => d.day) || [])
const peopleSeries = computed(() => {
  const list = [{ key: 'site', label: 'Visitors', color: 'var(--st-b)', values: daily.value.map((x) => x.site) }]
  if (active.value) {
    const byDay = new Map(active.value.map((d) => [d.day, d]))
    list.push({ key: 'active', label: 'Active accounts', color: 'var(--st-a)', type: 'line', values: chartDays.value.map((day) => byDay.get(day)?.active ?? 0) })
  }
  return list
})

// --- latest activity ---------------------------------------------------------------------------------------------------
const TITLES = { player: 'Tracked', account: 'New account', claim: 'Claim', feedback: 'Feedback', follow: 'Followed', clan: 'New clan', competition: 'New competition' }
const feedTitle = (f) => (f.kind === 'claim' ? (f.detail === 'verified' ? 'Profile claimed' : 'Claim started') : f.kind === 'feedback' ? `Feedback (${f.detail})` : TITLES[f.kind] || f.kind)
</script>
