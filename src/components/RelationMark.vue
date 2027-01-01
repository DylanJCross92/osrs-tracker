<template>
  <span v-if="kind" class="player-badge is-relation" :class="`is-${kind}`" :data-tip="kind === 'friend' ? 'Friend' : 'You follow this player'" :aria-label="kind === 'friend' ? 'Friend' : 'You follow this player'" role="img" tabindex="0">
    <svg v-if="kind === 'friend'" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></svg>
    <svg v-else viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
  </span>
</template>

<script setup>
import { computed } from 'vue'
import { useRelation } from '@/composables/useFriends'

// How you stand with a player: two people for a friend (agreed both ways), an eye for one you follow (one way), nothing for anyone else.
// The one mark for "you follow them" and "you are friends", used beside a player's name everywhere it shows. `name` is their username (or display name).
const props = defineProps({ name: { type: String, default: '' } })
const relation = useRelation()
const kind = computed(() => relation(props.name))
</script>
