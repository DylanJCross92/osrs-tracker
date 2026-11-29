<template>
  <section class="cchat" :aria-label="label">
    <div ref="list" class="cchat-list" role="log" aria-live="polite">
      <p v-if="loading" class="cchat-empty">Loading…</p>
      <p v-else-if="!messages.length" class="cchat-empty">{{ emptyText }}</p>
      <template v-else>
        <div v-for="m in messages" :key="m.id" class="cchat-msg" :class="m.fromOwner === isOwner ? 'is-mine' : 'is-theirs'">
          <p class="cchat-body">{{ m.body }}</p>
          <span class="cchat-time">{{ m.fromOwner === isOwner ? 'You' : otherName }} · {{ stamp(m.createdAt) }}</span>
        </div>
      </template>
    </div>
    <p v-if="closed" class="cchat-closed">This claim is not open any more, so messages cannot be sent.</p>
    <form v-else class="cchat-form" @submit.prevent="send">
      <textarea
        v-model="draft"
        class="cchat-input"
        rows="2"
        :maxlength="MAX"
        :placeholder="placeholder"
        :aria-label="`Message to ${otherName}`"
        @keydown.enter.exact.prevent="send"
      />
      <div class="cchat-row">
        <span class="cchat-hint">{{ hint }}</span>
        <button class="btn btn-primary" type="submit" :disabled="sending || !draft.trim()">{{ sending ? 'Sending…' : 'Send' }}</button>
      </div>
    </form>
    <p v-if="error" class="cchat-error" role="alert">{{ error }}</p>
  </section>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { ApiError } from '@/api/client'
import { claimsApi } from '@/api/claims'
import { track } from '@/utils/analytics'

// A conversation about one claim, for the site owner (on the claims page) or the person claiming (on their dashboard, profile and claim
// window). It loads the thread, shows the newest at the bottom, checks for replies every half minute while it is open, and sends with the
// button or Enter (Shift+Enter for a new line).
const props = defineProps({
  // 'owner' talks to the claimant through the claim's id; 'claimant' talks to the owner through the profile's name.
  mode: { type: String, required: true },
  claimId: { type: Number, default: null },
  username: { type: String, default: '' },
  // Who is on the other end: the claimed name for the owner, the owner's in-game name for the claimant.
  otherName: { type: String, default: 'them' },
})
const emit = defineEmits(['read', 'sent'])

const MAX = 1000
const isOwner = computed(() => props.mode === 'owner')
const label = computed(() => `Messages with ${props.otherName}`)
const messages = ref([])
const loading = ref(true)
const closed = ref(false)
const draft = ref('')
const sending = ref(false)
const error = ref('')
const list = ref(null)

const emptyText = computed(() => (isOwner.value ? 'No messages yet. Suggest a time to meet in game.' : `No messages yet. Tell ${props.otherName} when you will be in game, or ask for a time that suits.`))
const placeholder = computed(() => (isOwner.value ? 'For example: I can be online tomorrow at 9 AM your time. Does that work?' : 'For example: I am free from 8 PM to midnight (UTC+2). Message me then?'))
const hint = computed(() => (isOwner.value ? 'They are told in the app and by email.' : `${props.otherName} is told in the app and on Discord.`))

const stamp = (iso) => new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })
const fetchThread = () => (isOwner.value ? claimsApi.admin.messages(props.claimId) : claimsApi.messages(props.username))

async function scrollEnd() {
  await nextTick()
  if (list.value) list.value.scrollTop = list.value.scrollHeight
}
async function load(first = false) {
  try {
    const res = await fetchThread()
    closed.value = res.open === false
    const grew = res.messages.length !== messages.value.length
    messages.value = res.messages
    if (first || grew) scrollEnd()
    emit('read')
  } catch (err) {
    if (first) error.value = err instanceof ApiError ? err.message : 'Could not load the messages.'
    if (err instanceof ApiError && err.status === 404) closed.value = true
  } finally {
    loading.value = false
  }
}

async function send() {
  const body = draft.value.trim()
  if (!body || sending.value) return
  sending.value = true
  error.value = ''
  try {
    const res = isOwner.value ? await claimsApi.admin.sendMessage(props.claimId, body) : await claimsApi.sendMessage(props.username, body)
    messages.value = [...messages.value, res.message]
    draft.value = ''
    track('claim_message_sent', { from: props.mode })
    emit('sent', res.message)
    scrollEnd()
  } catch (err) {
    error.value = err instanceof ApiError ? err.message : 'Could not send. Please try again.'
  } finally {
    sending.value = false
  }
}

let timer
onMounted(() => {
  load(true)
  timer = setInterval(() => document.visibilityState === 'visible' && load(), 30_000)
})
onBeforeUnmount(() => clearInterval(timer))
</script>
