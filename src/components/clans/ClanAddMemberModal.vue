<template>
  <Teleport to="body">
    <div class="modal-overlay cjm-overlay" @click.self="$emit('close')">
      <div ref="card" class="modal-card cjm cam" role="dialog" aria-modal="true" aria-labelledby="cam-h" tabindex="-1">
        <div class="share-modal-header">
          <h2 id="cam-h">Add a member</h2>
          <button class="btn-text" type="button" aria-label="Close" @click="$emit('close')">✕</button>
        </div>
        <p class="cam-help">Type a RuneScape name and pick the player, then press Add to clan.</p>
        <ClanAddMember :slug="slug" :members="members" confirm @added="onAdded" />
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import ClanAddMember from '@/components/clans/ClanAddMember.vue'

// Adding someone to the clan, from the Members tab's "Add member" button. The shared name box does the work; this is its window.
defineProps({
  slug: { type: String, required: true },
  members: { type: Array, default: () => [] },
})
const emit = defineEmits(['close', 'added'])
// Once the player is added the window closes, and the list behind it reloads.
function onAdded(res) {
  emit('added', res)
  emit('close')
}

const card = ref(null)
const onKey = (e) => e.key === 'Escape' && emit('close')
onMounted(() => {
  window.addEventListener('keydown', onKey)
  nextTick(() => (card.value?.querySelector('input') || card.value)?.focus())
})
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>
