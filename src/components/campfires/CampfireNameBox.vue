<template>
  <div class="cf-name-box">
    <PlannerPlayerBox
      v-model:username="typed"
      :editing="false"
      :looking-up="loading"
      :lookup-error="error"
      :suggestions="suggestions"
      :show-recent="focused && !typed.trim()"
      @submit="use(typed)"
      @pick="pick"
      @focus="focused = true"
      @blur="onBlur"
    >
      <template #hint>
        <p class="pt-hint">{{ loading ? 'Looking you up…' : 'Press Enter. A name we do not track yet is added.' }}</p>
      </template>
    </PlannerPlayerBox>
  </div>
</template>

<script setup>
import { onBeforeUnmount, ref, watch } from 'vue'
import PlannerPlayerBox from '@/components/planner/PlannerPlayerBox.vue'
import { ApiError } from '@/api/client'
import { playersApi } from '@/api/players'
import { recordRecent } from '@/composables/useRecentPlayers'
import { useRivals } from '@/composables/useRivals'
import { usePlayersStore } from '@/stores/players'
import { track } from '@/utils/analytics'

// The site's standard player name box, for saying who you are so your fires can be shown: typeahead of tracked players, recent players on
// focus, and a name we do not know yet is added in one go. The name is saved in this browser, like everywhere else.
const { setMe } = useRivals()
const store = usePlayersStore()

const typed = ref('')
const focused = ref(false)
const suggestions = ref([])
const loading = ref(false)
const error = ref('')

let suggestTimer = null
watch(typed, (q) => {
  clearTimeout(suggestTimer)
  const term = (q || '').trim()
  if (term.length < 2) {
    suggestions.value = []
    return
  }
  suggestTimer = setTimeout(async () => {
    try {
      const rows = await playersApi.search(term)
      if ((typed.value || '').trim() === term) suggestions.value = rows
    } catch {
      suggestions.value = []
    }
  }, 250)
})
onBeforeUnmount(() => clearTimeout(suggestTimer))

function save(player) {
  recordRecent(player)
  track('campfire_name')
  setMe(player.displayName || player.username)
}
async function use(raw) {
  const wanted = String(raw || '').trim()
  if (!wanted || loading.value) return
  if (!/^[A-Za-z0-9 _-]{1,12}$/.test(wanted)) {
    error.value = 'Usernames are 1 to 12 characters: letters, numbers, spaces, hyphens or underscores.'
    return
  }
  suggestions.value = []
  loading.value = true
  error.value = ''
  try {
    if (!store.loaded) await store.loadPlayers()
    const find = () => store.players.find((p) => p.username.toLowerCase() === wanted.toLowerCase())
    if (!find()) await store.addPlayer(wanted)
    const found = find()
    if (!found) throw new Error('Could not find that player on the OSRS Hiscores.')
    save(found)
  } catch (err) {
    error.value = err instanceof ApiError || err instanceof Error ? err.message : 'Could not find that player on the OSRS Hiscores.'
  } finally {
    loading.value = false
  }
}
function pick(player) {
  suggestions.value = []
  save(player)
}
// Leaving the box with a name typed uses it, unless a suggestion is about to be clicked.
function onBlur() {
  focused.value = false
  if (typed.value.trim().length > 1 && !suggestions.value.length) setTimeout(() => !suggestions.value.length && use(typed.value), 150)
}
</script>
