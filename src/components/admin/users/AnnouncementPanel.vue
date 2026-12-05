<template>
  <section v-if="isOwner" class="ann" aria-labelledby="ann-h">
    <div class="ann-head">
      <div>
        <h2 id="ann-h">Announcement email</h2>
        <p v-if="data" class="ann-sub">{{ data.subject }}</p>
      </div>
      <div v-if="data" class="ann-actions">
        <button type="button" class="btn btn-ghost" :aria-expanded="showPreview" @click="showPreview = !showPreview">{{ showPreview ? 'Hide preview' : 'Preview' }}</button>
        <button type="button" class="btn btn-primary" :disabled="busy || !data.configured" @click="sendTest">{{ busy ? 'Sending…' : 'Send me a test' }}</button>
      </div>
    </div>

    <p v-if="error" class="st-empty">{{ error }}</p>
    <p v-else-if="!data" class="st-empty">Loading…</p>
    <template v-else>
      <p class="ann-facts">The test goes only to {{ user.email }}. Nothing here emails your list.</p>
      <p v-if="!data.configured" class="ann-warn" role="alert">Email is not set up on this server (no RESEND_API_KEY), so a test cannot be sent.</p>
      <p v-if="message" :class="failed ? 'ann-warn' : 'ann-ok'" role="status">{{ message }}</p>
      <iframe v-if="showPreview" class="ann-frame" title="Email preview" sandbox="" :srcdoc="data.html" />
    </template>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { ApiError } from '@/api/client'
import { statsApi } from '@/api/stats'
import { useAuth } from '@/composables/useAuth'

// The owner's announcement email (what it says is in server/src/utils/announcementEmail.js): a preview and a test to your own address.
// Only the site owner sees it; the server refuses anyone else.
const KEY = 'themes-2026-12'
const { user } = useAuth()
const isOwner = computed(() => !!user.value?.roles?.includes('owner'))

const data = ref(null)
const error = ref('')
const message = ref('')
const failed = ref(false)
const showPreview = ref(false)
const busy = ref(false)

onMounted(async () => {
  if (!isOwner.value) return
  try {
    data.value = await statsApi.announcement(KEY)
  } catch (err) {
    error.value = err instanceof ApiError ? err.message : 'Could not load the announcement.'
  }
})

async function sendTest() {
  busy.value = true
  message.value = ''
  failed.value = false
  try {
    const res = await statsApi.announcementTest(KEY)
    message.value = `A test was sent to ${res.sentTo}.`
  } catch (err) {
    failed.value = true
    message.value = err instanceof ApiError ? err.message : 'The test could not be sent.'
  } finally {
    busy.value = false
  }
}
</script>
