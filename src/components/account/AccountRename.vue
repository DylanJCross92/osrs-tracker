<template>
  <button v-if="state.canRename" type="button" class="acr-edit" title="Changed your name in game?" aria-label="Rename this profile" @click="show">
    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-6" /><path d="M18.4 2.6a2.1 2.1 0 0 1 3 3L12 15l-4 1 1-4z" /></svg>
  </button>
  <Teleport to="body">
    <div v-if="open" class="modal-overlay" @click.self="cancel">
      <div class="modal-card share-modal-card cpw-modal" role="dialog" aria-modal="true" aria-label="Rename profile">
        <div class="share-modal-header">
          <h2>Changed your name in game?</h2>
          <button class="btn-text" type="button" aria-label="Close" @click="cancel">✕</button>
        </div>
        <form class="auth-form" novalidate @submit.prevent="submit">
          <p class="auth-fine">Rename <b>{{ profile.displayName }}</b> to your new name. Its history, goals, followers and settings stay with it, and links to the old name keep working.</p>
          <label class="auth-field">
            <span>New name</span>
            <input ref="field" v-model="name" type="text" maxlength="12" autocomplete="off" autocapitalize="off" spellcheck="false" :disabled="busy || state.waitDays > 0" :placeholder="profile.displayName" />
          </label>
          <p v-if="state.waitDays > 0" class="auth-fine acr-wait">It was renamed lately. You can rename it again in {{ state.waitDays }} day{{ state.waitDays === 1 ? '' : 's' }}.</p>
          <p v-else class="auth-fine">The new name has to be on the hiscores already, with at least the experience this profile has. After a name change in game it can take a little while to show up there.</p>
          <p v-if="error" class="auth-error" role="alert">{{ error }}</p>
          <div class="cpw-actions">
            <button class="btn btn-ghost" type="button" :disabled="busy" @click="cancel">Cancel</button>
            <button class="btn btn-primary" type="submit" :disabled="busy || !name.trim() || state.waitDays > 0">{{ busy ? 'Renaming…' : 'Rename profile' }}</button>
          </div>
        </form>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { claimsApi } from '@/api/claims'
import { useRenamedNames } from '@/composables/useRenamedNames'
import { useToast } from '@/composables/useToast'
import { track } from '@/utils/analytics'

// The owner of a profile renames it after changing their name in game. The server checks the new name is the same character (see
// server/src/services/playerRename.service.js); this moves everything this browser saved under the old name.
const props = defineProps({ profile: { type: Object, required: true } })
const emit = defineEmits(['renamed'])

const { renamedMine } = useRenamedNames()
const { showToast } = useToast()
const state = ref({ canRename: false, waitDays: 0 })
const open = ref(false)
const name = ref('')
const busy = ref(false)
const error = ref('')
const field = ref(null)

onMounted(async () => {
  try {
    state.value = await claimsApi.renameState(props.profile.username)
  } catch {
    state.value = { canRename: false, waitDays: 0 }
  }
})

function show() {
  open.value = true
  nextTick(() => field.value?.focus())
}

const onKey = (e) => e.key === 'Escape' && open.value && !busy.value && cancel()
onMounted(() => document.addEventListener('keydown', onKey))
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))

function cancel() {
  open.value = false
  error.value = ''
  name.value = ''
}

async function submit() {
  if (busy.value) return
  busy.value = true
  error.value = ''
  const from = props.profile.displayName
  try {
    const res = await claimsApi.rename(props.profile.username, name.value.trim())
    track('profile_renamed')
    await renamedMine(from, res.displayName)
    showToast(`Renamed to ${res.displayName}.`)
    open.value = false
    emit('renamed', res)
  } catch (err) {
    error.value = err?.message || 'Could not rename this profile.'
    await nextTick()
    field.value?.focus()
  } finally {
    busy.value = false
  }
}
</script>
