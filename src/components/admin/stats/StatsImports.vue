<template>
  <div>
    <p v-if="error && !data" class="cl-banner is-error" role="alert">{{ error }}</p>

    <!-- The report's own layout with placeholder text, until the first answer. -->
    <div v-else-if="!data" class="dash-sk" aria-busy="true" aria-label="Loading the imports">
      <section class="st-tiles is-four" aria-hidden="true">
        <div v-for="n in 4" :key="n" class="st-tile"><span class="st-tile-label sk sk-w100">Label here</span><b class="st-tile-num sk sk-w60">00</b><small class="sk sk-w140">A short line of detail</small></div>
      </section>
      <section class="st-card" aria-hidden="true">
        <div class="st-card-head"><h2 class="sec-title sk sk-w140">Clan imports</h2></div>
        <p v-for="n in 3" :key="n" class="sk sk-w180">A clan name and its progress</p>
      </section>
    </div>

    <template v-else>
      <section class="st-tiles is-four" aria-label="Summary">
        <div class="st-tile">
          <span class="st-tile-label">Clan imports running</span>
          <b class="st-tile-num" :class="{ 'is-visits': running.length }">{{ fmt(running.length) }}</b>
          <small>{{ running.length ? `${fmt(toAdd)} ${toAdd === 1 ? 'person' : 'people'} still to add` : 'Nothing being added to a clan' }}</small>
        </div>
        <div class="st-tile">
          <span class="st-tile-label">History being filled</span>
          <b class="st-tile-num is-text" :class="{ 'is-visits': fetching.length }">{{ fetching.length === 0 ? 'Idle' : fetching.length === 1 ? fetching[0].displayName : `${fetching.length} at once` }}</b>
          <small v-if="fetching.length === 1">{{ fmt(fetching[0].snapshots) }} snapshots saved so far · started {{ since(fetching[0].startedAt) }}<template v-if="fetching[0].clan"> · from {{ fetching[0].clan.name }}</template><template v-if="atHourLimit"> · at Wise Old Man's hourly limit, carries on as calls free up</template></small>
          <small v-else-if="fetching.length">{{ fetchingNames }} · {{ fmt(fetchingSnapshots) }} snapshots saved so far<template v-if="atHourLimit"> · at Wise Old Man's hourly limit, carries on as calls free up</template></small>
          <small v-else-if="resuming">Starting again after a restart</small>
          <small v-else>No player's history is being fetched</small>
        </div>
        <div class="st-tile">
          <span class="st-tile-label">Waiting for history</span>
          <b class="st-tile-num">{{ fmt(history.waitingTotal) }}</b>
          <small>{{ fmt(history.waitingForPeople) }} added by a person · {{ waitingFrom }}</small>
        </div>
        <div class="st-tile">
          <span class="st-tile-label">Wise Old Man calls</span>
          <b class="st-tile-num" :class="{ 'is-warn': nearLimit }">{{ fmt(allowance.hour) }}<span class="sti-of">{{ allowance.limits.hour ? ` of ${fmt(allowance.limits.hour)}` : '' }}</span></b>
          <small>this hour · {{ fmt(allowance.minute) }} of {{ fmt(allowance.limits.minute) }} this minute · {{ fmt(allowance.day) }} of {{ fmt(allowance.limits.day) }} today · {{ allowance.keyed ? 'with an API key' : 'no API key' }}</small>
        </div>
      </section>

      <p class="sti-deploy" :class="{ 'is-safe': safeToDeploy }" role="status">
        <template v-if="safeToDeploy">Safe to deploy: nothing is being imported.</template>
        <template v-else>Deploying now would pause the imports for about 10 to 15 seconds. They carry on by themselves from the page they reached.</template>
      </p>

      <section class="st-card" aria-labelledby="st-im-clans">
        <div class="st-card-head"><h2 id="st-im-clans" class="sec-title">Clan imports</h2></div>
        <p v-if="!data.clanImports.length" class="st-empty">No clan is being imported, and none finished in the last 24 hours.</p>
        <div v-else class="st-table-wrap">
          <table class="st-table">
            <thead><tr><th>Clan</th><th>Added</th><th>Still to add</th><th>Skipped</th><th>History still filling</th><th>Started</th><th>State</th></tr></thead>
            <tbody>
              <tr v-for="c in data.clanImports" :key="c.id">
                <th scope="row"><RouterLink :to="{ name: 'clan', params: { slug: c.slug } }">{{ c.name }}</RouterLink></th>
                <td>
                  <span class="sti-bar" role="img" :aria-label="`${percent(c)} percent done`"><i :style="{ width: `${percent(c)}%` }" /></span>
                  {{ fmt(c.added) }} of {{ fmt(c.total) }}
                </td>
                <td>{{ fmt(c.remaining) }}</td>
                <td>{{ fmt(c.skipped) }}</td>
                <td>{{ fmt(c.historyFilling) }}</td>
                <td>{{ since(c.startedAt) }}</td>
                <td><span class="sti-state" :class="`is-${c.status}`">{{ STATE[c.status] || c.status }}</span></td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="st-note">Running imports, and any that finished in the last 24 hours. A name Wise Old Man has but the OSRS hiscores does not is skipped.</p>
      </section>

      <section class="st-card" aria-labelledby="st-im-history">
        <div class="st-card-head"><h2 id="st-im-history" class="sec-title">History queue</h2></div>
        <p v-if="!queue.length && resuming" class="st-empty">{{ fmt(history.unfinished) }} {{ history.unfinished === 1 ? 'player still needs' : 'players still need' }} their history, and the server has not picked them back up yet. It does that about ten seconds after every restart, so they start filling in again shortly.</p>
        <p v-else-if="!queue.length" class="st-empty">Nothing is waiting. Every player's Wise Old Man history is filled in.</p>
        <template v-else>
          <div class="sti-tools">
            <input v-model.trim="find" class="st-search" type="search" maxlength="40" placeholder="Find a player" aria-label="Find a player in the queue" />
            <select v-model="source" class="sti-source" aria-label="Show players from">
              <option value="">Everyone ({{ fmt(queue.length) }})</option>
              <option v-if="history.waitingForPeople || personRunning" value="person">Added by a person ({{ fmt(count('person')) }})</option>
              <option v-for="c in clans" :key="c.slug" :value="`clan:${c.slug}`">{{ c.name }} ({{ fmt(count(`clan:${c.slug}`)) }})</option>
              <option v-if="count('clan:?')" value="clan:?">Other clan imports ({{ fmt(count('clan:?')) }})</option>
            </select>
            <span class="sti-count" aria-live="polite">{{ matched.length === queue.length ? `${fmt(queue.length)} in the queue` : `${fmt(matched.length)} of ${fmt(queue.length)}` }}</span>
          </div>
          <p v-if="!matched.length" class="st-empty">No one in the queue matches that.</p>
          <div v-else class="st-table-wrap">
            <table class="st-table">
              <thead><tr><th>Player</th><th>Came from</th><th>In the queue for</th><th>Progress</th></tr></thead>
              <tbody>
                <tr v-for="r in shown" :key="r.p.playerId" :class="{ 'is-running': r.now }">
                  <th scope="row"><span class="sti-order">{{ r.now ? 'Now' : fmt(r.n) }}</span><RouterLink :to="{ name: 'playerDetail', params: { username: r.p.username } }">{{ r.p.displayName }}</RouterLink></th>
                  <td v-if="r.p.lane === 'person'">Added by a person</td>
                  <td v-else-if="r.p.clan">Import of <RouterLink :to="{ name: 'clan', params: { slug: r.p.clan.slug } }">{{ r.p.clan.name }}</RouterLink></td>
                  <td v-else>Clan import</td>
                  <td>{{ waited(r.p.queuedAt) }}</td>
                  <td>{{ r.p.startedAt ? `${fmt(r.p.snapshots)} snapshots saved` : 'Waiting its turn' }}</td>
                </tr>
              </tbody>
            </table>
          </div>
          <button v-if="matched.length > FIRST" type="button" class="btn-text sti-more" :aria-expanded="all" @click="all = !all">{{ all ? 'Show fewer' : `Show all ${fmt(matched.length)}` }}</button>
        </template>
        <p v-if="hidden > 0" class="st-note">The list stops at {{ fmt(history.waiting.length) }}; {{ fmt(hidden) }} more are waiting behind them.</p>
        <p class="st-note">A few histories are fetched at a time (three with a Wise Old Man API key, otherwise one), and a player someone adds themselves goes ahead of clan members. The order number is the place in the whole queue. {{ history.failed ? `${fmt(history.failed)} players have a history import that failed. ` : '' }}This page refreshes every few seconds{{ stale ? ', but the last refresh did not work' : '' }}.</p>
      </section>
    </template>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { statsApi } from '@/api/stats'
import { fmt, ago, duration } from './statsFormat'
import { ApiError } from '@/api/client'

const REFRESH_MS = 5000
const STATE = { running: 'Running', done: 'Done', failed: 'Gave up' }

// Unlike the other reports, a refresh that fails keeps the last answer on screen: this page is left open to watch.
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
    }
  } catch (err) {
    if (mine === ticket) error.value = err instanceof ApiError ? err.message : 'Could not load the imports.'
  }
}

const now = ref(Date.now())
const since = (iso) => (iso ? ago(iso, now.value) : '-')
const waited = (iso) => (iso ? duration(Math.max(now.value - new Date(iso).getTime(), 1000)) : '-')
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
// The histories being fetched right now (several at once with an API key), then the ones waiting, in the order they will run.
const fetching = computed(() => history.value.running || [])
const fetchingNames = computed(() => {
  const names = fetching.value.map((p) => p.displayName)
  return names.length > 3 ? `${names.slice(0, 3).join(', ')} and ${names.length - 3} more` : names.join(', ')
})
const fetchingSnapshots = computed(() => fetching.value.reduce((n, p) => n + p.snapshots, 0))
const queue = computed(() => [...fetching.value, ...history.value.waiting])
const personRunning = computed(() => fetching.value.some((p) => p.lane === 'person'))

// The queue can be filtered by name and by where players came from. Each row keeps its place in the whole queue.
const FIRST = 25
const find = ref('')
const source = ref('')
const all = ref(false)
const rows = computed(() => queue.value.map((p, i) => ({ p, now: i < fetching.value.length, n: i - fetching.value.length + 1 })))
const sourceOf = (p) => (p.lane === 'person' ? 'person' : p.clan ? `clan:${p.clan.slug}` : 'clan:?')
const count = (key) => queue.value.filter((p) => sourceOf(p) === key).length
// Every clan that has someone in the queue, biggest first (it can include the one running now).
const clans = computed(() => {
  const found = new Map()
  for (const p of queue.value) if (p.clan) found.set(p.clan.slug, p.clan)
  return [...found.values()].sort((a, b) => count(`clan:${b.slug}`) - count(`clan:${a.slug}`))
})
const matched = computed(() => {
  const text = find.value.toLowerCase()
  return rows.value.filter((r) => (!source.value || sourceOf(r.p) === source.value) && (!text || r.p.displayName.toLowerCase().includes(text) || r.p.username.toLowerCase().includes(text)))
})
const shown = computed(() => (all.value ? matched.value : matched.value.slice(0, FIRST)))
// Right after a restart the queue is empty (it lives in the server's memory) while the database still lists who is unfinished.
const resuming = computed(() => !fetching.value.length && !history.value.waitingTotal && history.value.unfinished > 0)
// Nothing running, waiting or unfinished: a deploy would not interrupt anything.
const safeToDeploy = computed(() => !running.value.length && !fetching.value.length && !history.value.waitingTotal && !history.value.unfinished)
const hidden = computed(() => history.value.waitingTotal - history.value.waiting.length)
const atHourLimit = computed(() => Boolean(allowance.value.limits.hour) && allowance.value.hour >= allowance.value.limits.hour)
// "259 from Wrath", or "from clan imports" when the clan is not known.
const waitingFrom = computed(() => {
  const h = history.value
  if (!h.waitingForClans) return '0 from clan imports'
  const named = (h.waitingByClan || []).slice(0, 3).map((c) => `${fmt(c.n)} from ${c.name}`)
  const unnamed = h.waitingForClans - (h.waitingByClan || []).reduce((n, c) => n + c.n, 0)
  return [...named, ...(unnamed > 0 ? [`${fmt(unnamed)} from other clan imports`] : [])].join(' · ')
})
const percent = (c) => (c.total ? Math.min(100, Math.round(((c.added + c.skipped) / c.total) * 100)) : 0)
// A failed refresh keeps the last answer on screen; the note says so.
const stale = computed(() => Boolean(error.value) && Boolean(data.value))
const nearLimit = computed(() => {
  const a = allowance.value
  return (a.limits.hour && a.hour >= a.limits.hour * 0.9) || a.minute >= a.limits.minute * 0.9 || a.day >= a.limits.day * 0.9
})
</script>
