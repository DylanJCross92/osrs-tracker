<template>
  <!-- A small mark beside a name that the hiscores have not had for days: most likely a name change, so it says that rather than "outdated". -->
  <span v-if="days" class="ohs-tag" :title="explain"><svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3M8 8l6 6" /></svg>Not on hiscores</span>
</template>

<script setup>
import { computed } from 'vue'
import { useOffHiscores } from '@/composables/useOffHiscores'

const props = defineProps({ name: { type: String, required: true } })
const { daysOff, explainOff } = useOffHiscores()
const days = computed(() => daysOff(props.name))
const explain = computed(() => explainOff(days.value))
</script>
