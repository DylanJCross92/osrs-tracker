<template>
  <Teleport to="body">
    <div class="modal-overlay qpm-overlay" @pointerdown.self="$emit('close')">
      <div class="modal-card qpm-card" role="dialog" aria-modal="true" :aria-label="r.name">
        <div class="share-modal-header">
          <span class="qpm-kicker">Quest</span>
          <button class="btn-text" type="button" aria-label="Close" @click="$emit('close')">✕</button>
        </div>
        <QuestDetail :r="r" @toggle="(v) => $emit('toggle', v)" @route="$emit('close')" />
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { onBeforeUnmount, onMounted } from 'vue'
import QuestDetail from '@/components/tracker/QuestDetail.vue'

// A quest's details over the page, so whatever the person was doing stays where it is. Escape, the cross or a press outside closes it.
// r: a row from useQuestRows.
defineProps({ r: { type: Object, required: true } })
const emit = defineEmits(['close', 'toggle'])
const onKey = (e) => e.key === 'Escape' && emit('close')
onMounted(() => document.addEventListener('keydown', onKey))
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
</script>
