<template>
  <p v-if="visible" class="rsoon" :class="`rsoon-${place}`">
    <span class="rsoon-tag">{{ RUNELITE_PLUGIN.badge }}</span>
    <span class="rsoon-text">{{ text }} <RouterLink :to="{ name: 'runelitePlugin' }" @click="track('runelite_soon_open', { place })">Learn more</RouterLink></span>
    <button class="rsoon-x" type="button" aria-label="Hide this" title="Hide this" @click="close">
      <!-- Drawn rather than typed: a "×" character sits below the middle of its circle. -->
      <svg viewBox="0 0 12 12" width="10" height="10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" /></svg>
    </button>
  </p>
</template>

<script setup>
import '@/assets/css/runelite-soon.css'
import { computed } from 'vue'
import { RUNELITE_PLUGIN } from '@/data/runelitePlugin'
import { useRuneliteSoon } from '@/composables/useRuneliteSoon'
import { track } from '@/utils/analytics'

const props = defineProps({
  // Where it sits, for the line it shows and for counting clicks: 'quests' (the quest tracker) or 'dashboard'.
  place: { type: String, default: 'dashboard' },
})

const { visible, hide } = useRuneliteSoon()
const text = computed(() => (props.place === 'quests' ? RUNELITE_PLUGIN.trackerLine : RUNELITE_PLUGIN.pitch))
function close() {
  track('runelite_soon_close', { place: props.place })
  hide()
}
</script>
