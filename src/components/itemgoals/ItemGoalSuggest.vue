<template>
  <form class="ig-suggest" @submit.prevent="send">
    <h2 class="sec-title">Missing an item?</h2>
    <p class="ig-fine">A short list to start. Tell us which item you want here, and where it comes from if you know.</p>
    <div class="ig-suggest-row">
      <label class="ig-suggest-field">
        <span class="gv-sr">The item you would like added</span>
        <input v-model.trim="item" type="text" maxlength="80" placeholder="For example, Dragon hunter lance" autocomplete="off" :disabled="state === 'sending'" />
      </label>
      <button class="btn btn-ghost" type="submit" :disabled="state === 'sending' || item.length < 3">{{ state === 'sending' ? 'Sending…' : 'Suggest it' }}</button>
    </div>
    <p v-if="state === 'sent'" class="ig-fine ig-ok" role="status">Thanks. It goes on the list we read.</p>
    <p v-else-if="state === 'error'" class="auth-error" role="alert">{{ error }}</p>
    <input v-model="website" class="ig-honey" type="text" name="website" tabindex="-1" autocomplete="off" aria-hidden="true" />
  </form>
</template>

<script setup>
import { ref } from 'vue'
import { feedbackApi } from '@/api/feedback'
import { track } from '@/utils/analytics'

// "Suggest an item": goes in with the other feedback, as an idea from this page, for the owner to read.
const item = ref('')
const website = ref('')
const state = ref('idle')
const error = ref('')

async function send() {
  if (item.value.length < 3 || state.value === 'sending') return
  state.value = 'sending'
  try {
    await feedbackApi.send({ kind: 'idea', message: `Item goal suggestion: ${item.value}`, page: '/planner/items', website: website.value })
    track('item_goal_suggest')
    state.value = 'sent'
    item.value = ''
  } catch (err) {
    error.value = err?.response?.data?.error || err?.message || 'Could not send that. Please try again.'
    state.value = 'error'
  }
}
</script>
