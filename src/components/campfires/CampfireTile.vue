<template>
  <!-- The biggest fire of the day, as one of the figures at the top of Discover -->
  <RouterLink class="disc-stat-tile is-action disc-stat-fire" :to="{ name: 'campfires' }" @click="track('campfire_link', { source: 'discover' })">
    <span class="disc-stat-icon"><CampFire :size="22" :stage="top?.stage?.key" /></span>
    <span><b>{{ top ? top.skill : 'Campfires' }}</b><small>{{ top ? 'biggest fire today' : 'today’s training' }}</small></span>
  </RouterLink>
</template>

<script setup>
import { computed } from 'vue'
import CampFire from '@/components/campfires/CampFire.vue'
import { useCampfireGlance } from '@/composables/useCampfireGlance'
import { track } from '@/utils/analytics'

const data = useCampfireGlance()
const top = computed(() => data.value?.fires?.[0] || null)
</script>
