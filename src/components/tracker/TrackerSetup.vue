<template>
  <Teleport to="body">
    <div class="modal-overlay tsu-overlay" @pointerdown.self="$emit('close')" @keydown.esc="$emit('close')">
      <div class="modal-card tsu-card" role="dialog" aria-modal="true" aria-label="Set up">
        <div class="share-modal-header">
          <h2 class="tsu-title">Set up</h2>
          <button class="btn-text" type="button" aria-label="Close" @click="$emit('close')">✕</button>
        </div>
        <TrackerPresets :members="members" tab="" :start-open="true" :can-dismiss="false" />
        <TrackerCharacter />
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import TrackerPresets from '@/components/tracker/TrackerPresets.vue'
import TrackerCharacter from '@/components/tracker/TrackerCharacter.vue'

// Quick set-up and whose list this is, in one window: a first-visit chore, so it is not in the way of the page.
defineProps({ members: { type: Boolean, default: true } })
defineEmits(['close'])
</script>
