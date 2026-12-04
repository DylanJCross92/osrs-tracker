<template>
  <div class="au-tab">
    <div class="au-switch" role="group" aria-label="How to look at visitors">
      <button v-for="v in VIEWS" :key="v.key" type="button" class="st-range-btn" :class="{ on: view === v.key }" :aria-pressed="view === v.key" @click="view = v.key">{{ v.label }}</button>
    </div>
    <AudienceSummary v-if="view === 'summary'" :days="days" @person="open" />
    <StatsVisitors v-else :days="days" :select="person" />
  </div>
</template>

<script setup>
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import AudienceSummary from './AudienceSummary.vue'
import StatsVisitors from './StatsVisitors.vue'

// The Visitors tab: the numbers for everyone first, and any one person's steps behind the other button. A link to one person (from the
// Overview, or ?v= from another page) opens straight on them.
const props = defineProps({ days: { type: Number, required: true }, select: { type: String, default: '' } })
const route = useRoute()
const VIEWS = [
  { key: 'summary', label: 'Everyone' },
  { key: 'one', label: 'One person at a time' },
]
const view = ref(props.select || route?.query?.v ? 'one' : 'summary')
const person = ref(props.select)
watch(
  () => props.select,
  (key) => key && open(key),
)
// A name in the summary (someone whose share brought people) opens their steps.
function open(key) {
  person.value = key
  view.value = 'one'
}
</script>
