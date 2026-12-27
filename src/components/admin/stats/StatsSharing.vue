<template>
  <div class="shp">
    <p v-if="driversError" class="cl-banner is-error" role="alert">{{ driversError }}</p>
    <p v-else-if="!drivers" class="st-empty">Loading…</p>
    <template v-else>
      <p v-if="data?.countingSince" class="st-note shp-lead">{{ countingNote(data.countingSince) }}</p>
      <ShareFlow :drivers="drivers" :shares="data" :days="days" />
      <ShareTypes :drivers="drivers" :days="days" />

      <section class="st-card" aria-labelledby="shp-daily">
        <div class="st-card-head"><h2 id="shp-daily" class="sec-title">{{ days === 1 ? 'Hour by hour' : 'Day by day' }}</h2></div>
        <StatChart :labels="drivers.daily.map((d) => d.day)" :series="dailySeries" legend empty-text="Nobody shared a link or opened one in this time yet." />
        <p class="st-note">People sharing, and people who opened a shared link for the first time in this time (new or not). Each person counts once a day.</p>
      </section>

      <div class="st-pair">
        <section class="st-card" aria-labelledby="shp-sources">
          <div class="st-card-head"><h2 id="shp-sources" class="sec-title">Where visitors came from</h2></div>
          <p v-if="error" class="cl-banner is-error" role="alert">{{ error }}</p>
          <p v-else-if="!data" class="st-empty">Loading…</p>
          <template v-else>
            <StatBars :items="sources" empty-text="No visits through shared links yet." />
            <p class="st-note">Visits through shared links, by the site that sent them. Discord and most phone apps do not say where a click came from, so those show as "Direct or app".</p>
          </template>
        </section>

        <section v-if="compare" class="st-card" aria-labelledby="shp-compare">
          <div class="st-card-head"><h2 id="shp-compare" class="sec-title">Do they stay?</h2></div>
          <div class="st-table-wrap">
            <table class="st-table shp-table">
              <thead>
                <tr><th scope="col"><span class="shp-sr">Measure</span></th><th v-for="c in compare.columns" :key="c" scope="col">{{ c }}</th></tr>
              </thead>
              <tbody>
                <tr v-for="r in compare.rows" :key="r.label">
                  <th scope="row">{{ r.label }}</th>
                  <td v-for="(v, i) in r.values" :key="i">{{ v }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="st-note">New visitors only. Someone who first came today has had no chance to come back yet, so they are not in "came back".</p>
        </section>
      </div>

      <section class="st-card" aria-labelledby="st-links">
        <div class="st-card-head">
          <h2 id="st-links" class="sec-title">Most opened</h2>
          <div class="st-range shp-view" role="group" aria-label="Show">
            <button v-for="v in VIEWS" :key="v.key" type="button" class="st-range-btn" :class="{ on: view === v.key }" :aria-pressed="view === v.key" @click="view = v.key">{{ v.label }}</button>
          </div>
        </div>
        <p v-if="error" class="cl-banner is-error" role="alert">{{ error }}</p>
        <p v-else-if="!data" class="st-empty">Loading…</p>
        <template v-else-if="view === 'links'">
          <p class="st-note shp-lead">Each shared link, busiest first: how many people opened it, how many times it was shared and where those visitors came from.</p>
          <ShareRows :rows="linkRows" empty-text="Nothing recorded yet. From now on each share notes which player, clan, plan or skill it was." />
          <p class="st-note">Visits are only matched to links that name a player; clan invites, plans and calculators are counted as shares only.</p>
        </template>
        <div v-else id="st-players" aria-labelledby="st-links">
          <div class="st-range shp-period" role="group" aria-label="Period">
            <button v-for="p in periods" :key="p.key" type="button" class="st-range-btn" :class="{ on: period === p.key }" :aria-pressed="period === p.key" @click="period = p.key">{{ p.label }}</button>
          </div>
          <p class="st-note shp-lead">{{ periodNote }} Everything that names a player added together: their weekly cards, records, goals, challenges and Wrapped.</p>
          <ShareRows :key="period" :rows="playerRows" empty-text="No player's link has been shared or opened in this time yet." />
        </div>
      </section>

      <section v-if="data" class="st-card" aria-labelledby="st-signups">
        <div class="st-card-head"><h2 id="st-signups" class="sec-title">Shares that brought sign-ups</h2></div>
        <p class="st-note shp-lead sh-lead">{{ signupLead }}</p>
        <ShareSignups :lines="data.signups?.lines || []" />
        <p class="st-note">Each new account is credited to the first shared link its browser opened before it signed up. A claim started means a profile claim was opened; claimed means one was approved.</p>
      </section>
    </template>
    <p class="st-foot">Counting began when this page shipped, so earlier shares are not included. What was shared is kept from the day it was added, and which site brought each link's visitors is kept from the day that was added, so older visits show as "source not recorded". Visits by you and other admins, and link previews fetched by Discord or X, are not counted, and the numbers of people leave out owner and admin accounts altogether. The share numbers keep only tallies, by the day and, for a few days, by the hour. Events keep no IP address and no cookie; a signed-in account is stored with an event only to count different accounts, and events are deleted after about 13 months.</p>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { statsApi } from '@/api/stats'
import StatBars from './StatBars.vue'
import ShareFlow from './ShareFlow.vue'
import ShareRows from './ShareRows.vue'
import ShareSignups from './ShareSignups.vue'
import ShareTypes from './ShareTypes.vue'
import StatChart from './StatChart.vue'
import { countingNote, duration, fmt, rangeText } from './statsFormat'
import { useStatsLoad } from './useStatsLoad'

// The Sharing report, written around people: how many share links (not the site's own owner and admins), how many come through them, which kinds of link do
// it, and where those visitors came from. The numbers of people come from one report (drivers); the site's own tallies of shares and visits come from another.
const props = defineProps({ days: { type: Number, required: true } })
const driversLoad = useStatsLoad((d) => statsApi.shareDrivers(d), 'Could not load who shares and who comes.')
const sharesLoad = useStatsLoad((d) => statsApi.shares(d), 'Could not load the shares and visits.')
const drivers = driversLoad.data
const driversError = driversLoad.error
const data = sharesLoad.data
const error = sharesLoad.error
watch(() => props.days, (d) => { driversLoad.load(d); sharesLoad.load(d) }, { immediate: true })

const dailySeries = computed(() => [
  { key: 'sharers', label: 'People sharing', color: 'var(--st-a)', values: drivers.value.daily.map((d) => d.sharers) },
  { key: 'visitors', label: 'People who opened a shared link', color: 'var(--st-b)', type: 'line', values: drivers.value.daily.map((d) => d.visitors) },
])
const sources = computed(() => (data.value?.sources || []).map((s) => ({ key: s.source, label: s.label, value: s.visits })))

// New visitors who came through a shared link next to new visitors who came some other way.
function pct(part, whole) {
  if (!whole) return '-'
  const p = (part / whole) * 100
  return `${p > 0 && p < 1 ? '<1' : Math.round(p)}%`
}
// A percentage of a handful of people says more than it should, so small groups are given as they are.
function back(g) {
  const { n, of } = g.cameBack
  if (!of) return '-'
  return of < 10 ? `${fmt(n)} of ${fmt(of)}` : pct(n, of)
}
const compare = computed(() => {
  const d = drivers.value
  if (!d?.all?.fresh && !d?.others?.fresh) return null
  const groups = [d.all, d.others]
  const each = (fn) => groups.map((g) => (g.fresh ? fn(g) : '-'))
  return {
    columns: ['Through a shared link', 'Some other way'],
    rows: [
      { label: 'New visitors', values: groups.map((g) => fmt(g.fresh)) },
      { label: 'Signed up', values: each((g) => `${fmt(g.signups)} (${pct(g.signups, g.fresh)})`) },
      { label: 'Came back', values: groups.map(back) },
      { label: 'Pages each', values: each((g) => String(g.pages)) },
      { label: 'Time on site', values: each((g) => duration(g.ms)) },
    ],
  }
})

// Which links get opened, and who they are about (links) or whose links bring the most people (players).
const VIEWS = [
  { key: 'links', label: 'Links' },
  { key: 'players', label: 'Players' },
]
const view = ref('links')
const playerTo = (name) => (name ? { name: 'playerDetail', params: { username: name } } : null)
const linkRows = computed(() =>
  (data.value?.items || []).map((i) => ({
    key: `${i.kind}:${i.item}`,
    name: i.item,
    to: playerTo(i.player),
    tag: i.label,
    tracked: !!i.player,
    shares: i.shares,
    visits: i.visits,
    methods: i.methods,
    sources: i.sources,
  })),
)
// Whose links bring the most people: today, yesterday, the last 7 days, or the range picked above (when that is not already one of those).
const period = ref('range')
const periods = computed(() => [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  ...(props.days === 1 ? [{ key: 'range', label: 'Last 24 hours' }] : []),
  { key: 'week', label: 'Last 7 days' },
  ...(props.days > 7 ? [{ key: 'range', label: `Last ${props.days} days` }] : []),
])
// Picking 24 hours at the top shows the 24 hours here too.
watch(() => props.days, (d) => { if (d === 1) period.value = 'range' }, { immediate: true })
watch(periods, (list) => { if (!list.some((p) => p.key === period.value)) period.value = 'week' }, { immediate: true })
const periodNote = computed(() => ({ today: 'Visits so far today.', yesterday: 'Visits yesterday.', week: 'Visits in the last 7 days.', range: `Visits in the last ${rangeText(props.days)}.` })[period.value])
const periodPlayers = computed(() => (period.value === 'range' ? data.value?.players : data.value?.playersBy?.[period.value]) || [])
const playerRows = computed(() =>
  periodPlayers.value.map((p) => ({
    key: p.player.toLowerCase(),
    name: p.player,
    to: playerTo(p.player),
    tracked: true,
    shares: p.shares,
    visits: p.visits,
    methods: p.methods,
    sources: p.sources,
    parts: p.kinds.map((k) => `${k.label}: ${fmt(k.visits)} ${k.visits === 1 ? 'visit' : 'visits'}, ${fmt(k.shares)} ${k.shares === 1 ? 'share' : 'shares'}`),
  })),
)

const signupLead = computed(() => {
  const s = data.value?.signups
  if (!s) return ''
  const accounts = `${fmt(s.accounts)} ${s.accounts === 1 ? 'account was' : 'accounts were'} made in this time`
  return s.fromShares
    ? `${accounts}: ${fmt(s.fromShares)} after opening a shared link, and ${fmt(s.claimed)} of those went on to claim a profile (${fmt(s.started)} started one).`
    : `${accounts}; none could be traced to a shared link.`
})
</script>
