<template>
  <div>
    <p v-if="error" class="cl-banner is-error" role="alert">{{ error }}</p>
    <p v-else-if="!data" class="st-empty">Loading…</p>
    <template v-else>
      <p v-if="data.countingSince" class="st-note sh-lead">{{ countingNote(data.countingSince) }}</p>
      <section class="st-tiles" aria-label="Summary">
        <div class="st-tile">
          <span class="st-tile-label">Shares</span>
          <b class="st-tile-num">{{ fmt(data.totals.shares) }}</b>
          <small>{{ count(data.totals.link, 'link') }} · {{ count(data.totals.image, 'image') }} · {{ count(data.totals.social, 'post') }}</small>
        </div>
        <div class="st-tile">
          <span class="st-tile-label">Visits through shared links</span>
          <b class="st-tile-num is-visits">{{ fmt(data.totals.visits) }}</b>
          <small>{{ perShare }}</small>
        </div>
        <div class="st-tile">
          <span class="st-tile-label">Share of all visits</span>
          <b class="st-tile-num">{{ sharePct }}</b>
          <small>{{ fmt(data.totals.siteVisits) }} visits in total, counted once a day per browser</small>
        </div>
      </section>

      <section class="st-card" aria-labelledby="st-daily">
        <div class="st-card-head"><h2 id="st-daily" class="sec-title">{{ days === 1 ? 'Hour by hour' : 'Day by day' }}</h2></div>
        <StatChart :labels="data.daily.map((d) => d.day)" :series="dailySeries" empty-text="Nothing shared or visited through a shared link in this time yet." />
      </section>

      <!-- Which links get opened, and who they are about -->
      <section class="st-card" aria-labelledby="st-links">
        <div class="st-card-head"><h2 id="st-links" class="sec-title">Links people open</h2></div>
        <p class="st-note sh-lead">Each shared link, busiest first: how many people opened it, how many times it was shared and where those visitors came from.</p>
        <ShareRows :rows="linkRows" empty-text="Nothing recorded yet. From now on each share notes which player, clan, plan or skill it was." />
        <p class="st-note">Visits are only matched to links that name a player; clan invites, plans and calculators are counted as shares only. Where visitors came from is recorded from the day it was added.</p>
      </section>

      <section class="st-card" aria-labelledby="st-players">
        <div class="st-card-head">
          <h2 id="st-players" class="sec-title">Players whose links are shared</h2>
          <div class="st-range sh-period" role="group" aria-label="Period">
            <button v-for="p in periods" :key="p.key" type="button" class="st-range-btn" :class="{ on: period === p.key }" :aria-pressed="period === p.key" @click="period = p.key">{{ p.label }}</button>
          </div>
        </div>
        <p class="st-note sh-lead">{{ periodNote }} Everything that names a player added together: their weekly cards, records, goals, challenges and Wrapped.</p>
        <ShareRows :key="period" :rows="playerRows" empty-text="No player's link has been shared or opened in this time yet." />
      </section>

      <section class="st-card" aria-labelledby="st-signups">
        <div class="st-card-head"><h2 id="st-signups" class="sec-title">Shares that brought sign-ups</h2></div>
        <p class="st-note sh-lead">{{ signupLead }}</p>
        <ShareSignups :lines="data.signups?.lines || []" />
        <p class="st-note">Each new account is credited to the first shared link its browser opened before it signed up. A claim started means a profile claim was opened; claimed means one was approved. How a link was shared is counted for the link as a whole, so it says how it was passed around, not what this person saw. People who browse without an id (Do Not Track) or sign up in another browser cannot be matched, so these are minimums.</p>
      </section>

      <div class="st-pair">
        <section class="st-card" aria-labelledby="st-kinds">
          <div class="st-card-head"><h2 id="st-kinds" class="sec-title">What is being shared</h2></div>
          <ShareRows :rows="kindRows" :limit="9" empty-text="Nothing shared in this time yet." />
          <p v-if="quietKinds" class="st-note">Nothing yet for: {{ quietKinds }}.</p>
          <p class="st-note">Links are copied links and links sent with Copy message. Images are saved or copied pictures. Posts are X, Reddit and the phone share sheet.</p>
        </section>
        <section class="st-card" aria-labelledby="st-sources">
          <div class="st-card-head"><h2 id="st-sources" class="sec-title">Where visitors came from</h2></div>
          <StatBars :items="sources" empty-text="No visits through shared links yet." />
          <p class="st-note">Discord and most phone apps do not tell the site where a click came from, so those show as "Direct or app".</p>
        </section>
      </div>
    </template>
    <p class="st-foot">Counting began when this page shipped, so earlier shares are not included. What was shared is kept from the day it was added, and which site brought each link's visitors is kept from the day that was added, so older visits show as "source not recorded". Visits by you and other admins, and link previews fetched by Discord or X, are not counted. The share numbers keep only tallies, by the day and, for a few days, by the hour. Events keep no IP address and no cookie; a signed-in account is stored with an event only to count different accounts, and events are deleted after about 13 months.</p>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { statsApi } from '@/api/stats'
import StatBars from './StatBars.vue'
import ShareRows from './ShareRows.vue'
import ShareSignups from './ShareSignups.vue'
import StatChart from './StatChart.vue'
import { count, countingNote, fmt, rangeText } from './statsFormat'
import { useStatsLoad } from './useStatsLoad'

const props = defineProps({ days: { type: Number, required: true } })
const shares = useStatsLoad((d) => statsApi.shares(d), 'Could not load the statistics.')
const data = shares.data
const error = shares.error
watch(() => props.days, (d) => shares.load(d), { immediate: true })

// A line a person can read: where it goes (a player's page), what kind of link it is and its numbers. Visits are only matched to links that name a player.
const playerTo = (name) => (name ? { name: 'playerDetail', params: { username: name } } : null)
const linkRows = computed(() =>
  (data.value.items || []).map((i) => ({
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
const periodPlayers = computed(() => (period.value === 'range' ? data.value.players : data.value.playersBy?.[period.value]) || [])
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
const kindRows = computed(() =>
  data.value.byKind
    .filter((k) => k.shares || k.visits)
    .map((k) => ({ key: k.kind, name: k.label, tracked: true, shares: k.shares, visits: k.visits, methods: { link: k.link, image: k.image, social: k.social } })),
)
const quietKinds = computed(() => data.value.byKind.filter((k) => !k.shares && !k.visits).map((k) => k.label).join(', '))

const dailySeries = computed(() => [
  { key: 'shares', label: 'Shares', color: 'var(--st-a)', values: data.value.daily.map((d) => d.shares) },
  { key: 'visits', label: 'Visits through shared links', color: 'var(--st-b)', type: 'line', values: data.value.daily.map((d) => d.visits) },
])
const signupLead = computed(() => {
  const s = data.value.signups
  if (!s) return ''
  const accounts = `${fmt(s.accounts)} ${s.accounts === 1 ? 'account was' : 'accounts were'} made in this time`
  return s.fromShares
    ? `${accounts}: ${fmt(s.fromShares)} after opening a shared link, and ${fmt(s.claimed)} of those went on to claim a profile (${fmt(s.started)} started one).`
    : `${accounts}; none could be traced to a shared link.`
})
const sources = computed(() => data.value.sources.map((s) => ({ key: s.source, label: s.label, value: s.visits })))
const perShare = computed(() => (data.value.totals.shares ? `About ${(data.value.totals.visits / data.value.totals.shares).toFixed(1)} per share` : 'No shares yet'))
const sharePct = computed(() => {
  const t = data.value.totals
  if (!t.siteVisits) return '-'
  const p = (t.visits / t.siteVisits) * 100
  return `${p > 0 && p < 10 ? p.toFixed(1) : Math.round(p)}%`
})
</script>
