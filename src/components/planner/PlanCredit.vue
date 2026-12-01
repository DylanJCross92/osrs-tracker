<template>
  <p class="pcr" role="note">
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 20v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2" /><circle cx="10" cy="8" r="4" /><path d="M21 20v-2a4 4 0 0 0-3-3.9M16 4.1a4 4 0 0 1 0 7.8" /></svg>
    <span class="pcr-text">
      Based on <RouterLink :to="{ name: 'playerDetail', params: { username: origin.username }, query: origin.planId ? { tab: 'goals', plan: origin.planId } : { tab: 'goals' } }">{{ origin.planName || 'a plan' }}</RouterLink>
      by <RouterLink :to="{ name: 'playerDetail', params: { username: origin.username } }">{{ origin.displayName }}</RouterLink>
    </span>
    <span v-if="usage" class="pcr-stats"><b>{{ usage.using }}</b> using it · <b>{{ usage.completed }}</b> finished</span>
  </p>
</template>

<script setup>
import { ref, watch } from 'vue'
import { goalsApi } from '@/api/goals'

// The credit on a plan that was started from someone else's: who made it, and (when they show it) how many people use it and how many finished it.
const props = defineProps({ origin: { type: Object, required: true } })
const usage = ref(null)
watch(
  () => props.origin.username,
  async (name) => {
    usage.value = null
    try {
      const { plans } = await goalsApi.list(name)
      usage.value = (plans || []).find((p) => p.planId === props.origin.planId)?.usage || null
    } catch {
      usage.value = null
    }
  },
  { immediate: true },
)
</script>
