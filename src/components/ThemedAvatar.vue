<template>
  <!-- A player's picture as others see it: ringed in their profile theme's colour. Plain without a theme. -->
  <span class="tav" :data-player="name" :class="{ 'is-themed': worn, 'has-ring': worn && ring }" :style="colours(name)" :title="off ? explainOff(off) : worn ? `${worn.name} theme` : null" :aria-hidden="off ? null : 'true'">
    <span :class="['tav-frame', frame]"><PlayerAvatar :name="name" /></span>
    <i v-if="off" class="tav-off" aria-label="Not on the hiscores"><svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M7 12h10" /></svg></i>
  </span>
</template>

<script setup>
import { computed } from 'vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import { useWornThemes } from '@/composables/useWornThemes'
import { useOffHiscores } from '@/composables/useOffHiscores'

const props = defineProps({
  name: { type: String, required: true },
  // The class that gives the picture its size and corners where it is used.
  frame: { type: String, default: '' },
  // Off where the picture's border already means something, as on Compare: the theme then rings it from outside.
  ring: { type: Boolean, default: true },
})
const { theme, colours } = useWornThemes()
const worn = computed(() => theme(props.name))
const { daysOff, explainOff } = useOffHiscores()
const off = computed(() => daysOff(props.name))
</script>
