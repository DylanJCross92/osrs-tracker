<template>
  <div class="sv2-rep">
    <section class="sv2-sec" aria-labelledby="sv2-im-h">
      <StatsV2PageHead title="Imports" aside="Updates every few seconds" :line="line" />
      <p v-if="error && !data" class="sv2-empty" role="alert">{{ error }}</p>
      <StatsV2Skeleton v-else-if="!data" :lines="4" label="Loading the imports" />
      <template v-else>
        <StatsV2Figures :items="figures" />
        <p class="sv2-im-deploy" :class="{ 'is-safe': safeToDeploy }" role="status">
          <template v-if="safeToDeploy">Safe to deploy: nothing is being imported.</template>
          <template v-else>Deploying now would pause the imports for about 10 to 15 seconds. They carry on by themselves.</template>
        </p>
        <p v-if="stale" class="sv2-note">Could not refresh just now. These numbers are from a moment ago.</p>
      </template>
    </section>

    <template v-if="data">
      <section class="sv2-sec" aria-labelledby="sv2-im-clans">
        <div class="sv2-sec-head"><h2 id="sv2-im-clans" class="sv2-h">Clan imports</h2></div>
        <p v-if="!data.clanImports.length" class="sv2-empty">No clan is being imported, and none finished in the last 24 hours.</p>
        <ul v-else class="sv2-list">
          <li v-for="c in data.clanImports" :key="c.id">
            <span class="sv2-list-main">
              <span><RouterLink :to="{ name: 'clan', params: { slug: c.slug } }">{{ c.name }}</RouterLink> <i class="sv2-chip" :class="`is-${c.status}`">{{ STATE[c.status] || c.status }}</i></span>
              <i class="sv2-bar-track" role="img" :aria-label="`${percent(c)} percent done`"><u :style="{ width: `${percent(c)}%` }" /></i>
              <small>{{ fmt(c.added) }} of {{ fmt(c.total) }} added · {{ fmt(c.remaining) }} to go · {{ fmt(c.skipped) }} skipped · {{ fmt(c.historyFilling) }} filling history · started {{ since(c.startedAt) }}</small>
            </span>
            <span class="sv2-list-num">{{ percent(c) }}%</span>
          </li>
        </ul>
        <p class="sv2-note">A name Wise Old Man has but the OSRS hiscores does not is skipped.</p>
      </section>

      <section class="sv2-sec" aria-labelledby="sv2-im-queue">
        <div class="sv2-sec-head"><h2 id="sv2-im-queue" class="sv2-h">History queue</h2><span>{{ matched.length === queue.length ? `${fmt(queue.length)} in the queue` : `${fmt(matched.length)} of ${fmt(queue.length)}` }}</span></div>
        <p v-if="!queue.length && resuming" class="sv2-empty">{{ fmt(history.unfinished) }} {{ history.unfinished === 1 ? 'player still needs' : 'players still need' }} their history. The server restarted and will pick them up.</p>
        <p v-else-if="!queue.length" class="sv2-empty">Nothing is waiting. Every player’s history is filled in.</p>
        <template v-else>
          <div class="sv2-vis-tools">
            <input v-model.trim="find" class="sv2-search" type="search" maxlength="40" placeholder="Find a player" aria-label="Find a player in the queue" />
            <div class="sv2-vis-filters"><SiteSelect v-model="source" :options="sourceOptions" aria-label="Show players from" /></div>
          </div>
          <p v-if="!matched.length" class="sv2-empty">No one in the queue matches that.</p>
          <ul v-else class="sv2-list">
            <li v-for="r in shown" :key="r.p.playerId">
              <span class="sv2-list-main">
                <span><i class="sv2-chip" :class="{ 'is-running': r.now }">{{ r.now ? 'Now' : fmt(r.n) }}</i> <RouterLink :to="{ name: 'playerDetail', params: { username: r.p.username } }">{{ r.p.displayName }}</RouterLink></span>
                <small>{{ cameFrom(r.p) }} · in the queue {{ waited(r.p.queuedAt) }}</small>
              </span>
              <span class="sv2-list-num">{{ r.p.startedAt ? fmt(r.p.snapshots) : '–' }}<small>{{ r.p.startedAt ? 'snapshots saved' : 'waiting its turn' }}</small></span>
            </li>
          </ul>
          <button v-if="matched.length > FIRST" type="button" class="sv2-more" :aria-expanded="all" @click="all = !all">{{ all ? 'Show fewer' : `Show all ${fmt(matched.length)}` }}</button>
        </template>
        <p v-if="hidden > 0" class="sv2-note">The list stops at {{ fmt(history.waiting.length) }}; {{ fmt(hidden) }} more are waiting behind them.</p>
        <p class="sv2-note">A few histories are fetched at a time, and a player someone adds themselves goes ahead of clan members.</p>
      </section>
    </template>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import SiteSelect from '@/components/SiteSelect.vue'
import '@/assets/css/shared-dashboard+planner+4more.css'
import { ApiError } from '@/api/client'
import { statsApi } from '@/api/stats'
import { ago, duration, fmt } from '../stats/statsFormat'
import StatsV2Figures from './StatsV2Figures.vue'
import { num } from './pageLine'
import StatsV2PageHead from './StatsV2PageHead.vue'
import StatsV2Skeleton from './StatsV2Skeleton.vue'

// What is being imported into clans and which players are waiting for their history. Left open to watch, so it asks again every few seconds and keeps the last answer if one fails.
const emit = defineEmits(['loaded'])
const REFRESH_MS = 5000
const STATE = { running: 'Running', done: 'Done', failed: 'Gave up' }
const data = ref(null)
const error = ref('')
let ticket = 0
async function load() {
  const mine = ++ticket
  try {
    const res = await statsApi.imports()
    if (mine === ticket) {
      data.value = res
      error.value = ''
      emit('loaded', new Date())
    }
  } catch (err) {
    if (mine === ticket) error.value = err instanceof ApiError ? err.message : 'Could not load the imports.'
  }
}
const now = ref(Date.now())
const since = (iso) => (iso ? ago(iso, now.value) : '–')
const waited = (iso) => (iso ? duration(Math.max(now.value - new Date(iso).getTime(), 1000)) : '–')
let timer = null
async function tick() {
  now.value = Date.now()
  if (typeof document !== 'undefined' && document.hidden) return
  await load()
}
onMounted(() => {
  tick()
  timer = setInterval(tick, REFRESH_MS)
})
onBeforeUnmount(() => clearInterval(timer))

const history = computed(() => data.value.history)
const allowance = computed(() => data.value.allowance)
const running = computed(() => data.value.clanImports.filter((c) => c.status === 'running'))
const toAdd = computed(() => running.value.reduce((n, c) => n + c.remaining, 0))
const fetching = computed(() => history.value.running || [])
const queue = computed(() => [...fetching.value, ...history.value.waiting])
const resuming = computed(() => !fetching.value.length && !history.value.waitingTotal && history.value.unfinished > 0)
const safeToDeploy = computed(() => !running.value.length && !fetching.value.length && !history.value.waitingTotal && !history.value.unfinished)
const hidden = computed(() => history.value.waitingTotal - history.value.waiting.length)
const stale = computed(() => Boolean(error.value) && Boolean(data.value))
const nearLimit = computed(() => {
  const a = allowance.value
  return Boolean((a.limits.hour && a.hour >= a.limits.hour * 0.9) || a.minute >= a.limits.minute * 0.9 || a.day >= a.limits.day * 0.9)
})
const figures = computed(() => {
  const h = history.value
  const a = allowance.value
  const fetchingText = fetching.value.length === 0 ? 'Idle' : fetching.value.length === 1 ? fetching.value[0].displayName : `${fetching.value.length} at once`
  return [
    { label: 'Clan imports running', value: fmt(running.value.length), sub: running.value.length ? `${fmt(toAdd.value)} still to add` : 'nothing being added', good: running.value.length > 0 },
    { label: 'History being filled', value: fetchingText, sub: fetching.value.length ? `${fmt(fetching.value.reduce((n, p) => n + p.snapshots, 0))} snapshots saved so far` : resuming.value ? 'starting again after a restart' : 'no history being fetched' },
    { label: 'Waiting for history', value: fmt(h.waitingTotal), sub: `${fmt(h.waitingForPeople)} added by a person` },
    { label: 'Wise Old Man calls', value: `${fmt(a.hour)}${a.limits.hour ? ` / ${fmt(a.limits.hour)}` : ''}`, sub: `this hour${nearLimit.value ? ' · near the limit' : ''}` },
  ]
})
const line = computed(() => {
  if (!data.value) return error.value ? '' : null
  if (safeToDeploy.value) return 'Nothing is being imported, so it is safe to deploy.'
  const bits = []
  if (running.value.length) bits.push([num(fmt(running.value.length)), ` clan ${running.value.length === 1 ? 'import' : 'imports'} running, `, num(fmt(toAdd.value)), ' players still to add'])
  if (fetching.value.length) bits.push(['history being filled in'])
  if (history.value.waitingTotal) bits.push([num(fmt(history.value.waitingTotal)), ' waiting for their history'])
  if (!bits.length) return 'Players still need their history, and will be picked up.'
  return [...bits.flatMap((b, i) => (i ? [', ', ...b] : b)), '.']
})
const percent = (c) => (c.total ? Math.min(100, Math.round(((c.added + c.skipped) / c.total) * 100)) : 0)

// The queue can be filtered by name and by where players came from.
const FIRST = 25
const find = ref('')
const source = ref('')
const all = ref(false)
const rows = computed(() => queue.value.map((p, i) => ({ p, now: i < fetching.value.length, n: i - fetching.value.length + 1 })))
const sourceOf = (p) => (p.lane === 'person' ? 'person' : p.clan ? `clan:${p.clan.slug}` : 'clan:?')
const countOf = (key) => queue.value.filter((p) => sourceOf(p) === key).length
const sourceOptions = computed(() => {
  const found = new Map()
  for (const p of queue.value) if (p.clan) found.set(p.clan.slug, p.clan)
  const clans = [...found.values()].sort((a, b) => countOf(`clan:${b.slug}`) - countOf(`clan:${a.slug}`))
  return [
    { value: '', label: 'Everyone', hint: fmt(queue.value.length) },
    ...(countOf('person') ? [{ value: 'person', label: 'Added by a person', hint: fmt(countOf('person')) }] : []),
    ...clans.map((c) => ({ value: `clan:${c.slug}`, label: c.name, hint: fmt(countOf(`clan:${c.slug}`)) })),
    ...(countOf('clan:?') ? [{ value: 'clan:?', label: 'Other clan imports', hint: fmt(countOf('clan:?')) }] : []),
  ]
})
const matched = computed(() => {
  const text = find.value.toLowerCase()
  return rows.value.filter((r) => (!source.value || sourceOf(r.p) === source.value) && (!text || r.p.displayName.toLowerCase().includes(text) || r.p.username.toLowerCase().includes(text)))
})
const shown = computed(() => (all.value ? matched.value : matched.value.slice(0, FIRST)))
const cameFrom = (p) => (p.lane === 'person' ? 'Added by a person' : p.clan ? `Import of ${p.clan.name}` : 'Clan import')
</script>
