<template>
  <!-- A player's picture as others see it: ringed in their profile theme's colour. Plain without a theme. -->
  <span class="tav" :class="{ 'is-themed': worn, 'has-ring': worn && ring }" :style="colours(name)" :title="worn ? `${worn.name} theme` : null" aria-hidden="true">
    <span :class="['tav-frame', frame]"><PlayerAvatar :name="name" /></span>
  </span>
</template>

<script setup>
import { computed } from 'vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import { useWornThemes } from '@/composables/useWornThemes'

const props = defineProps({
  name: { type: String, required: true },
  // The class that gives the picture its size and corners where it is used.
  frame: { type: String, default: '' },
  // Off where the picture's border already means something, as on Compare: the theme then rings it from outside.
  ring: { type: Boolean, default: true },
})
const { theme, colours } = useWornThemes()
const worn = computed(() => theme(props.name))
</script>
