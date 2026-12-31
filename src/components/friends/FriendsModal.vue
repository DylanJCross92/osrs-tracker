<template>
  <div class="modal-overlay" @click.self="$emit('close')">
    <div class="modal-card frn-modal" role="dialog" aria-modal="true" aria-label="Friends">
      <div class="share-modal-header">
        <h2>Friends</h2>
        <button class="btn-text" type="button" aria-label="Close" @click="$emit('close')">✕</button>
      </div>
      <FriendsPanel />
    </div>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted } from 'vue'
import FriendsPanel from '@/components/friends/FriendsPanel.vue'
import { track } from '@/utils/analytics'

// Everything about friends in one window over the home page: requests to answer, adding a friend, your invite link, and your friends this week.
const emit = defineEmits(['close'])
const onKey = (e) => e.key === 'Escape' && emit('close')
onMounted(() => {
  document.addEventListener('keydown', onKey)
  track('friends_open')
})
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
</script>
