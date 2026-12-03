<template>
  <!-- The way to the fires from the dashboard's week: your own fire when you have trained today, otherwise the biggest one -->
  <RouterLink class="ov-fact ov-fact-fire" :to="to" @click="track('campfire_link', { source: 'dashboard' })">
    <CampFire :size="26" :stage="(mine || top)?.stage?.key" />
    <span><b>{{ title }}</b><small>{{ note }}</small></span>
    <span class="ov-fact-go" aria-hidden="true">→</span>
  </RouterLink>
</template>

<script setup>
import { computed } from 'vue'
import CampFire from '@/components/campfires/CampFire.vue'
import { useCampfireGlance } from '@/composables/useCampfireGlance'
import { track } from '@/utils/analytics'

const props = defineProps({
  username: { type: String, required: true },
  // Today's XP as the page has it, so a refresh of the player reads the fires again.
  todayXp: { type: Number, default: 0 },
})

const data = useCampfireGlance(() => props.username, () => props.todayXp)

// The fire this player has put the most on today.
const mine = computed(() => {
  const best = Object.entries(data.value?.mine || {}).sort((a, b) => b[1] - a[1])[0]
  return best ? data.value.fires.find((f) => f.skill === best[0]) || null : null
})
const top = computed(() => data.value?.fires?.[0] || null)

const title = computed(() => (mine.value ? `Your ${mine.value.skill} fire is lit` : top.value ? `${top.value.skill} is burning biggest` : 'Campfires'))
const note = computed(() => {
  if (mine.value) return mine.value.count > 1 ? `${mine.value.count.toLocaleString('en-US')} players there today` : 'Only you there so far'
  return top.value ? 'See today’s campfires' : 'See what everyone is training'
})
const to = computed(() => ({ name: 'campfires', params: mine.value ? { skill: mine.value.skill.toLowerCase() } : {} }))
</script>
