<template>
  <Teleport to="body">
    <div class="modal-overlay cjm-overlay" @click.self="$emit('close')">
      <div ref="card" class="modal-card cjm" role="dialog" aria-modal="true" aria-labelledby="cjm-h" tabindex="-1">
        <div class="share-modal-header">
          <h2 id="cjm-h">{{ clan.openJoin ? `Join ${clan.name}` : `Ask to join ${clan.name}` }}</h2>
          <button class="btn-text" type="button" aria-label="Close" @click="$emit('close')">✕</button>
        </div>
        <ClanAskToJoin :slug="clan.slug" :instant="clan.openJoin" :requirements="clan.requirements" from="clan_page" :members="members" @joined="$emit('joined')" />
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import ClanAskToJoin from '@/components/clans/ClanAskToJoin.vue'

// Asking to join from the clan page: the clan's page shows a button, and this is what it opens. Lower case member names, so someone already in is told so.
defineProps({
  clan: { type: Object, required: true },
  members: { type: Array, default: () => [] },
})
const emit = defineEmits(['close', 'joined'])

const card = ref(null)
const onKey = (e) => e.key === 'Escape' && emit('close')
onMounted(() => {
  window.addEventListener('keydown', onKey)
  nextTick(() => (card.value?.querySelector('input') || card.value)?.focus())
})
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>
