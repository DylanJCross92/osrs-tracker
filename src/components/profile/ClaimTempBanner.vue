<template>
  <section class="ctb" role="status" aria-labelledby="ctb-h">
    <span class="ctb-ico" aria-hidden="true">
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
    </span>
    <div class="ctb-main">
      <h2 id="ctb-h" class="ctb-title">You're in for now, but {{ displayName }} is not yours yet</h2>
      <p class="ctb-text">
        You can use it until <b>{{ until }}</b> ({{ left }}). It only becomes yours for good once your code is checked. Send
        <code class="ctb-code" aria-label="Claim code">{{ code }}</code> in game to <b>{{ contact || 'the owner' }}</b> from {{ displayName }}. If the code is not checked in time, access ends and the profile is unclaimed again.
      </p>
      <div class="ctb-actions">
        <button class="btn btn-primary" type="button" :disabled="pinging || wait > 0" @click="ping">
          {{ wait > 0 ? `Pinged, again in ${wait} min` : pinging ? 'Pinging…' : `I'm online, ping ${contact || 'the owner'}` }}
        </button>
        <button class="btn btn-ghost" type="button" @click="copy">Copy code</button>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { ApiError } from '@/api/client'
import { claimsApi } from '@/api/claims'
import { useToast } from '@/composables/useToast'
import { track } from '@/utils/analytics'
import { pingWaitLeft } from '@/utils/claimWindow'

// Shown to someone the site owner has let in before checking their claim code: what they can do, until when, and that the claim is only
// valid once the code is sent. Used on the dashboard and on the profile itself.
const props = defineProps({
  username: { type: String, required: true },
  displayName: { type: String, required: true },
  code: { type: String, default: '' },
  provisionalUntil: { type: String, required: true },
  contact: { type: String, default: '' },
  lastPingAt: { type: String, default: null },
})
const emit = defineEmits(['pinged'])
const { showToast } = useToast()

const now = ref(new Date())
const pingedAt = ref(null)
let timer
onMounted(() => (timer = setInterval(() => (now.value = new Date()), 30_000)))
onBeforeUnmount(() => clearInterval(timer))

const until = computed(() => new Date(props.provisionalUntil).toLocaleString('en-US', { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))
const left = computed(() => {
  const hours = (new Date(props.provisionalUntil).getTime() - now.value.getTime()) / 3_600_000
  if (hours <= 0) return 'ending now'
  if (hours < 24) return 'under a day left'
  const d = Math.floor(hours / 24)
  return `${d} day${d === 1 ? '' : 's'} left`
})
const wait = computed(() => pingWaitLeft(pingedAt.value || props.lastPingAt, now.value))

const pinging = ref(false)
async function ping() {
  pinging.value = true
  try {
    await claimsApi.ping(props.username)
    pingedAt.value = new Date().toISOString()
    now.value = new Date()
    showToast(`${props.contact || 'The owner'} has been pinged. Stay logged in.`)
    track('claim_pinged', { place: 'temporary_banner' })
    emit('pinged')
  } catch (err) {
    showToast(err instanceof ApiError ? err.message : 'Could not send the ping. Please try again.')
  } finally {
    pinging.value = false
  }
}
async function copy() {
  try {
    await navigator.clipboard.writeText(props.code)
    showToast('Code copied!')
  } catch {
    showToast('Could not copy. Select the code and copy it by hand.')
  }
}
</script>
