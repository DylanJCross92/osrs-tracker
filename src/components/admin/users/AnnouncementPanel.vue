<template>
  <section v-if="isOwner && !putAway && (data || error)" class="ann" :aria-labelledby="`ann-h-${KEY}`">
    <div class="ann-head">
      <div>
        <h2 :id="`ann-h-${KEY}`">Announcement email</h2>
        <p v-if="data" class="ann-sub">{{ data.subject }}</p>
      </div>
      <div v-if="data && !finished" class="ann-actions">
        <button type="button" class="btn btn-ghost" :aria-expanded="showPreview" @click="showPreview = !showPreview">{{ showPreview ? 'Hide preview' : 'Preview' }}</button>
        <button type="button" class="btn btn-ghost" :disabled="!!busy || !data.configured" @click="sendTest">{{ busy === 'test' ? 'Sending…' : 'Send me a test' }}</button>
        <button v-if="!running && !asking" type="button" class="btn btn-primary ann-send" :disabled="!!busy || !data.configured || !data.ownSender || !data.remaining" @click="asking = true">
          {{ data.alreadySent ? `Send to the ${n(data.remaining)} left` : `Send to ${people(data.remaining)}` }}
        </button>
      </div>
    </div>

    <p v-if="!data" class="st-empty">{{ error }}</p>
    <p v-else-if="finished" class="ann-ok" role="status">
      Sent to {{ people(data.alreadySent) }}.<template v-if="run?.failed"> {{ n(run.failed) }} could not be sent.</template> This panel will not show here again.
    </p>
    <template v-else>
      <p class="ann-facts">
        The list is <b>{{ people(data.audience.total) }}</b>: {{ n(data.audience.accounts) }} confirmed {{ data.audience.accounts === 1 ? 'account' : 'accounts' }} and
        {{ n(data.audience.subscribers) }} other news {{ data.audience.subscribers === 1 ? 'subscriber' : 'subscribers' }}. Anyone who unsubscribed and the team are left out.
        The test goes only to {{ user.email }}.
      </p>
      <p v-if="!data.configured" class="ann-warn" role="alert">Email is not set up on this server (no RESEND_API_KEY), so nothing can be sent.</p>
      <p v-else-if="!data.ownSender" class="ann-warn" role="alert">The site's own sending address (NOTIFY_FROM) is not set, so the send to the list is switched off. A test to yourself still works.</p>

      <div v-if="asking" class="ann-confirm" role="alertdialog" :aria-labelledby="`ann-confirm-h-${KEY}`">
        <p :id="`ann-confirm-h-${KEY}`"><b>Email {{ people(data.remaining) }} now?</b> This cannot be undone.</p>
        <div class="ann-actions">
          <button type="button" class="btn btn-ghost" @click="asking = false">Cancel</button>
          <button type="button" class="btn btn-primary" :disabled="!!busy" @click="send">{{ busy === 'send' ? 'Starting…' : 'Yes, send it' }}</button>
        </div>
      </div>

      <div v-if="running" class="ann-progress" role="status" aria-live="polite">
        <span class="ann-bar" aria-hidden="true"><i :style="{ width: `${percent}%` }" /></span>
        <span>Sending… {{ n(run.sent) }} of {{ n(run.total) }}<template v-if="run.failed"> · {{ n(run.failed) }} failed</template></span>
      </div>
      <p v-else-if="run" class="ann-warn" role="status">
        Last send: {{ n(run.sent) }} sent, {{ n(run.failed) }} failed. {{ run.stoppedReason || 'Send to the ones left to try them once more.' }}
      </p>

      <p v-if="message" :class="failed ? 'ann-warn' : 'ann-ok'" role="status">{{ message }}</p>
      <iframe v-if="showPreview" class="ann-frame" title="Email preview" sandbox="" :srcdoc="data.html" />
    </template>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { ApiError } from '@/api/client'
import { statsApi } from '@/api/stats'
import { useAuth } from '@/composables/useAuth'

// The owner's announcement email (what it says is in server/src/utils/announcementEmail.js): a preview, a test to your own address, and the
// send to the list. Once it has gone out the panel shows how it went, and from the next visit it is gone. Only the site owner sees it; the
// server refuses anyone else.
// Which announcement (a key in utils/announcementEmail.js). Each one has its own panel, which goes away once it has been sent.
const props = defineProps({ announcementKey: { type: String, default: 'themes-2026-12' } })
const KEY = props.announcementKey
const LOOK_AGAIN_MS = 3000
const { user } = useAuth()
const isOwner = computed(() => !!user.value?.roles?.includes('owner'))

const data = ref(null)
const error = ref('')
const message = ref('')
const failed = ref(false)
const showPreview = ref(false)
const asking = ref(false)
const busy = ref('')
// It had already gone out when the page was opened: nothing to show.
const putAway = ref(false)
let timer = null
let gone = false

const run = computed(() => data.value?.run || null)
const running = computed(() => !!run.value?.running)
const finished = computed(() => !!data.value?.done && !running.value)
const percent = computed(() => (run.value?.total ? Math.min(100, Math.round(((run.value.sent + run.value.failed) / run.value.total) * 100)) : 0))
const n = (count) => Number(count || 0).toLocaleString('en-US')
const people = (count) => `${n(count)} ${count === 1 ? 'person' : 'people'}`

async function load() {
  try {
    const next = await statsApi.announcement(KEY)
    if (!data.value && next.done && !next.run?.running) putAway.value = true
    data.value = next
  } catch (err) {
    error.value = err instanceof ApiError ? err.message : 'Could not load the announcement.'
  }
  clearTimeout(timer)
  // While a send is running, look again every few seconds; otherwise leave it.
  if (running.value && !gone) timer = setTimeout(load, LOOK_AGAIN_MS)
}
onMounted(() => isOwner.value && load())
onBeforeUnmount(() => {
  gone = true
  clearTimeout(timer)
})

async function attempt(what, work, fallback) {
  busy.value = what
  message.value = ''
  failed.value = false
  try {
    await work()
  } catch (err) {
    failed.value = true
    message.value = err instanceof ApiError ? err.message : fallback
  } finally {
    busy.value = ''
  }
}

const sendTest = () =>
  attempt('test', async () => {
    const res = await statsApi.announcementTest(KEY)
    message.value = `A test was sent to ${res.sentTo}.`
  }, 'The test could not be sent.')

const send = () =>
  attempt('send', async () => {
    try {
      await statsApi.announcementSend(KEY)
    } finally {
      asking.value = false
      await load()
    }
  }, 'The send could not be started.')
</script>
