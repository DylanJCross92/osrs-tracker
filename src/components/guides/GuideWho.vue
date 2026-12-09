<template>
  <div class="gw">
    <!-- A player is loaded: who. Nothing to fill in; their level is used without being shown. -->
    <template v-if="player && !editing">
      <RouterLink class="gw-av" :to="profile" :aria-label="`Open ${player.displayName}'s profile`"><PlayerAvatar :name="player.username" /></RouterLink>
      <span class="gw-id">
        <RouterLink class="gw-name" :to="profile">{{ player.displayName }}</RouterLink>
        <small>Overall {{ player.latest.overallLevel.toLocaleString('en-US') }} · updated {{ formatRelative(player.latest.capturedAt) }}</small>
      </span>
      <button type="button" class="gw-change" @click="startChange">Change player</button>
    </template>

    <!-- No player (or changing it): a slider for someone who just wants to try a level, and the name box at the right -->
    <template v-else>
      <label v-if="!player && !editing && skill" class="gw-slide">
        <span>Try a {{ skill }} level</span>
        <input :value="modelValue" type="range" min="1" max="99" step="1" :aria-label="`${skill} level`" @input="$emit('update:modelValue', Number($event.target.value)); $emit('slide')" />
        <output>{{ modelValue }}</output>
      </label>
      <div class="gw-find">
        <QtPlayerBox mode="select" compact :editing="editing" placeholder="Your OSRS name, to use your stats" />
        <button v-if="editing" type="button" class="gw-change" @click="cancel">Cancel</button>
      </div>
    </template>
  </div>
</template>

<script setup>
import { computed, nextTick, ref, watch } from 'vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import QtPlayerBox from '@/components/tools/QtPlayerBox.vue'
import { useTrackerPlayer } from '@/composables/useTrackerPlayer'
import { formatRelative } from '@/utils/time'

// The top of a guide: whose stats are in use and the level the guide works from (or, with no player, a name box and a slider). Changing the player
// here only changes the guide's player; it does not change who you are across the site.
defineProps({
  // Without a skill (the guides page) there is no slider: only who is playing.
  skill: { type: String, default: '' },
  modelValue: { type: Number, default: 50 },
})
defineEmits(['update:modelValue', 'slide'])

const tracker = useTrackerPlayer()
const player = tracker.player
const profile = computed(() => ({ name: 'playerDetail', params: { username: player.value?.username || '' }, ...(player.value?.mode === 'hardcore' ? { query: { world: 'hardcore' } } : {}) }))

const editing = ref(false)
function startChange() {
  editing.value = true
  // The box opens with its list of recent players
  nextTick(() => document.querySelector('.gw-find input')?.focus())
}
const cancel = () => { editing.value = false }
// Someone was picked: back to showing them.
watch(() => player.value?.username, () => { editing.value = false })
</script>
