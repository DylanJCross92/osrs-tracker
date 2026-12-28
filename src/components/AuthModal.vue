<template>
  <Teleport to="body">
    <div v-if="authModal.open" class="modal-overlay am-overlay" @pointerdown.self="close">
      <div class="modal-card am-card" role="dialog" aria-modal="true" :aria-label="authModal.mode === 'signup' ? 'Create your account' : 'Log in'">
        <AuthView :key="authModal.mode" modal :mode="authModal.mode" :next="authModal.goTo" :reason="authModal.reason" @close="close" @switch="(m) => (authModal.mode = m)" />
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { onBeforeUnmount, onMounted } from 'vue'
import { lazyView } from '@/utils/lazyView'
import { authModal, closeAuthModal } from '@/composables/useAuthModal'

// Fetched the first time the window is opened, not by every visitor.
const AuthView = lazyView(() => import('@/views/AuthView.vue'), { waiting: 'Loading…' })

const close = closeAuthModal
const onKey = (e) => e.key === 'Escape' && authModal.open && closeAuthModal()
onMounted(() => document.addEventListener('keydown', onKey))
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
</script>
