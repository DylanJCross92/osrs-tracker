<template>
  <!-- Plans, and the other thing the planner keeps: items you are chasing. The same bar, in the same place, on both pages. A count shows once there is one. -->
  <nav class="pl-tabs" aria-label="Planner sections">
    <RouterLink :to="{ name: 'planner' }" exact-active-class="is-on">Plans<span v-if="planCount > 0" class="pl-count"> ({{ planCount }})</span></RouterLink>
    <RouterLink :to="{ name: 'itemGoals' }" exact-active-class="is-on">Item goals<span v-if="goals.length > 0" class="pl-count"> ({{ goals.length }})</span></RouterLink>
  </nav>
</template>

<script setup>
import '@/assets/css/planner-tabs.css'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { SYNCED_EVENT } from '@/utils/accountData'
import { useItemGoals } from '@/composables/useItemGoals'
import { listSavedPlans } from '@/utils/plannerTools'

// `refresh` is anything that changes when the saved plans do (the overview passes its list's length), so the count follows a delete or a duplicate.
const props = defineProps({ refresh: { type: [Number, String], default: 0 } })
const { goals } = useItemGoals()
const planCount = ref(0)
const read = () => {
  try {
    planCount.value = listSavedPlans().length
  } catch {
    planCount.value = 0
  }
}
read()
watch(() => props.refresh, read)
onMounted(() => {
  window.addEventListener('storage', read)
  window.addEventListener(SYNCED_EVENT, read)
})
onBeforeUnmount(() => {
  window.removeEventListener('storage', read)
  window.removeEventListener(SYNCED_EVENT, read)
})
</script>
