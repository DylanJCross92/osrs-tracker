<template>
  <div v-if="needsPicker(players)" class="pst">
    <span class="pst-text">Plans for</span>
    <SiteSelect :model-value="modelValue || viewerKey || ALL" :options="options" aria-label="Show plans made for" @update:model-value="(v) => emit('update:modelValue', v === viewerKey || (!viewerKey && v === ALL) ? '' : v)" />
  </div>
</template>

<script setup>
import { computed } from 'vue'
import SiteSelect from '@/components/SiteSelect.vue'
import { ALL, needsPicker } from '@/utils/planScope'
import { normName } from '@/utils/sameName'

// The dropdown beside a list of saved plans: shown when there are plans for more than one player, it picks whose plans are listed (the selected
// profile's to start with, or any other player's, or everyone's). See utils/planScope.js.
const props = defineProps({
  // '' for the selected profile, ALL, or a player's key.
  modelValue: { type: String, default: '' },
  // From planPlayers().
  players: { type: Array, default: () => [] },
  // The selected profile's name.
  viewer: { type: String, default: '' },
})
const emit = defineEmits(['update:modelValue'])
const viewerKey = computed(() => normName(props.viewer))
const options = computed(() => [
  ...props.players.map((p) => ({ value: p.key, label: p.name, hint: p.count })),
  { value: ALL, label: 'All players', hint: props.players.reduce((n, p) => n + p.count, 0) },
])
</script>
