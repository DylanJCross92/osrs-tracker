<template>
  <!-- Shown to the owner and moderators of a clan that was imported: how the import is going (adding the members, then filling in their past
       progress), and what could not be added. -->
  <section v-if="info && !dismissed && (running || info.skippedCount || info.historyFilling)" class="cimp-strip" :class="{ 'is-quiet': !live, 'is-live': live, 'is-collapsed': live && !expanded }" aria-live="polite" aria-label="Import from Wise Old Man">
    <template v-if="running || info.historyFilling">
      <div class="cimp-top">
        <span class="cimp-live" aria-hidden="true" />
        <b class="cimp-title">Importing your clan from Wise Old Man</b>
        <span class="cimp-pct" :title="running ? 'Step 1 of 2' : 'Step 2 of 2'">{{ running ? percent : historyPercent }}%</span>
        <button type="button" class="cimp-collapse" :class="{ 'is-open': expanded }" :aria-expanded="expanded" aria-controls="cimp-details" :aria-label="expanded ? 'Hide the import details' : 'Show the import details'" @click="toggle">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
        </button>
      </div>
      <!-- Folded: the progress is a thin bar along the bottom edge -->
      <span v-if="!expanded" class="cimp-edge" role="progressbar" :aria-label="running ? 'Players created' : 'Members with their past progress'" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="running ? percent : historyPercent"><i :style="{ width: `${running ? percent : historyPercent}%` }" /></span>
      <div v-show="expanded" id="cimp-details" class="cimp-details">
      <ol class="cimp-steps">
        <li class="cimp-step" :class="running ? 'is-active' : 'is-done'">
          <span class="cimp-step-mark" aria-hidden="true">{{ running ? '1' : '✓' }}</span>
          <div class="cimp-step-body">
            <b>Step 1: Create players</b>
            <template v-if="running">
              <span class="cimp-bar is-thick" role="progressbar" aria-label="Players created" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="percent"><i :style="{ width: `${percent}%` }" /></span>
              <p class="cimp-nums">
                <span><b>{{ done }}</b> of <b>{{ info.total }}</b> done</span>
                <span v-if="info.remaining"><b>{{ info.remaining }}</b> to go</span>
                <span v-if="info.skippedCount"><b>{{ info.skippedCount }}</b> skipped</span>
                <span v-if="eta">{{ eta }}</span>
              </p>
              <p class="cimp-sub">Adding each member to TickGains. New people appear here as they are added.</p>
            </template>
            <p v-else class="cimp-sub">{{ info.added }} {{ info.added === 1 ? 'player' : 'players' }} added.</p>
          </div>
        </li>
        <li class="cimp-step" :class="running ? 'is-waiting' : 'is-active'">
          <span class="cimp-step-mark" aria-hidden="true">2</span>
          <div class="cimp-step-body">
            <b>Step 2: Import historical data from Wise Old Man</b>
            <template v-if="running">
              <p class="cimp-sub">Starts once everyone is in. Each member's past progress is fetched from Wise Old Man a few at a time, which takes longer.</p>
            </template>
            <template v-else>
              <span class="cimp-bar is-thick" role="progressbar" aria-label="Members with their past progress" aria-valuemin="0" aria-valuemax="100" :aria-valuenow="historyPercent"><i :style="{ width: `${historyPercent}%` }" /></span>
              <p class="cimp-nums">
                <span><b>{{ historyReady }}</b> of <b>{{ info.added }}</b> members ready</span>
                <span><b>{{ info.historyFilling }}</b> still waiting</span>
              </p>
              <p class="cimp-sub">Weekly gains fill in for each member as theirs finishes.</p>
            </template>
          </div>
        </li>
      </ol>
      <p class="cimp-note">You can use the clan while this runs. It carries on in the background, so you can leave this page.</p>
      </div>
    </template>
    <template v-else>
      <b>{{ info.status === 'failed' ? 'Some members could not be added in time' : 'Imported from Wise Old Man' }}</b>
    </template>
    <div v-if="info.skippedCount && (expanded || !live)" class="cimp-skipped">
      <button type="button" class="btn-text cimp-toggle" :aria-expanded="open" @click="open = !open">{{ info.skippedCount }} {{ info.skippedCount === 1 ? 'name was' : 'names were' }} not added {{ open ? '↑' : '↓' }}</button>
      <ul v-if="open">
        <li v-for="s in info.skipped" :key="s.name + s.reason"><b>{{ s.name }}</b> <span>{{ s.reason }}</span></li>
      </ul>
      <p v-if="open" class="cimp-hint">A renamed player can be added by their new name with Add a player below.</p>
    </div>
    <!-- Once the import is over the notice can be closed, and it stays closed for this clan in this browser -->
    <button v-if="!live" type="button" class="cimp-close" aria-label="Close this notice" title="Close this notice" @click="dismiss">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
    </button>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { clansApi } from '@/api/clans'

// Polls while the import runs, and one more time after, so the "not added" list is final. `done` tells the page to reload its member list.
const props = defineProps({ slug: { type: String, required: true } })
const emit = defineEmits(['progress'])
const info = ref(null)
const open = ref(false)
// While the import is on, its steps can be folded away to leave the top line. The choice is kept for the next visit.
const KEY = 'tickgains-import-folded'
const stored = () => {
  try {
    return localStorage.getItem(KEY) !== '1'
  } catch {
    return true
  }
}
const expanded = ref(stored())
function toggle() {
  expanded.value = !expanded.value
  try {
    localStorage.setItem(KEY, expanded.value ? '0' : '1')
  } catch {
    // Not kept, but it still works for this visit.
  }
}
// Closing the finished notice is remembered for this clan, for good (in this browser).
const dismissKey = () => `tickgains-import-closed:${props.slug}`
const dismissed = ref(false)
try {
  dismissed.value = localStorage.getItem(dismissKey()) === '1'
} catch {
  // Not readable: the notice simply shows.
}
function dismiss() {
  dismissed.value = true
  try {
    localStorage.setItem(dismissKey(), '1')
  } catch {
    // Not kept, but it is closed for this visit.
  }
}
let timer = null
let last = -1
// How fast it is going, from the last minute or so of answers.
let samples = []

const RUNNING_MS = 5000
const HISTORY_MS = 15000

const running = computed(() => info.value?.status === 'running')
const live = computed(() => Boolean(running.value || info.value?.historyFilling))
const done = computed(() => (info.value ? info.value.total - info.value.remaining : 0))
const percent = computed(() => (info.value?.total ? Math.min(100, Math.round((done.value / info.value.total) * 100)) : 0))
const historyReady = computed(() => (info.value ? Math.max(0, info.value.added - info.value.historyFilling) : 0))
const historyPercent = computed(() => (info.value?.added ? Math.min(100, Math.round((historyReady.value / info.value.added) * 100)) : 0))

const eta = ref('')
function updateEta(next) {
  const now = Date.now()
  samples = [...samples, { at: now, done: next.total - next.remaining }].filter((s) => now - s.at <= 90_000)
  const first = samples[0]
  const gained = samples.at(-1).done - first.done
  if (samples.length < 2 || gained <= 0 || !next.remaining) {
    eta.value = ''
    return
  }
  const seconds = next.remaining / (gained / ((now - first.at) / 1000))
  if (seconds > 2 * 3600) eta.value = 'more than 2 hours left'
  else if (seconds < 90) eta.value = 'about a minute left'
  else eta.value = `about ${Math.round(seconds / 60)} minutes left`
}

async function load() {
  try {
    const { import: next } = await clansApi.importProgress(props.slug)
    info.value = next
    if (next?.status === 'running') updateEta(next)
    // The members list changes as people are added: ask the page to refresh it when the count moved.
    if (next && next.added !== last) {
      if (last !== -1) emit('progress')
      last = next.added
    }
    // Keeps asking while members are being added, and more slowly while their past progress is still filling in.
    if (next?.status === 'running') timer = setTimeout(load, RUNNING_MS)
    else if (next?.historyFilling) timer = setTimeout(load, HISTORY_MS)
  } catch {
    timer = setTimeout(load, 20000)
  }
}
onMounted(load)
onBeforeUnmount(() => clearTimeout(timer))
</script>
