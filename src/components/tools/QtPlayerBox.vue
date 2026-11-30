<template>
  <div class="qt-who">
    <PlannerPlayerBox
      v-model:username="typed"
      :player="player"
      :editing="false"
      :looking-up="loading"
      :lookup-error="error"
      :suggestions="suggestions"
      :show-recent="focused && !typed.trim()"
      placeholder="Search a player"
      @submit="submit"
      @change="change"
      @pick="pick"
      @focus="focused = true"
      @blur="onBlur"
    >
      <template #hint>
        <p v-if="loading" class="pt-hint">{{ mode === 'go' ? 'Looking them up…' : 'Reading stats…' }}</p>
        <p v-else class="pt-hint">{{ hint }}</p>
      </template>
    </PlannerPlayerBox>
  </div>
</template>

<script setup>
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import PlannerPlayerBox from '@/components/planner/PlannerPlayerBox.vue'
import { playersApi } from '@/api/players'
import { ApiError } from '@/api/client'
import { recordRecent } from '@/composables/useRecentPlayers'
import { useTrackerPlayer } from '@/composables/useTrackerPlayer'
import { usePlayersStore } from '@/stores/players'
import { profileLocation } from '@/utils/characters'
import { track } from '@/utils/analytics'

// The site's standard player name box (the planner's and the tracker's: typeahead of tracked players, recent players on focus, and a name we
// do not know yet is added and loaded in one step with Enter), for the Quick tools panel. Two ways to use it:
//   'select': the player the panel works with (the one chosen on the quest tracker, else the visitor's own player). Picking one loads it and
//             shows its card with "Change". The Combat tool reads their levels.
//   'go':     a way to a player's profile: picking one (or adding a new name) opens it.
const props = defineProps({ mode: { type: String, default: 'select' }, hint: { type: String, default: 'Press Enter to load a player. A name we do not track yet is added.' } })

const router = useRouter()
const store = usePlayersStore()
const tracker = useTrackerPlayer()
const player = props.mode === 'select' ? tracker.player : ref(null)
const loading = props.mode === 'select' ? tracker.loading : ref(false)
const error = props.mode === 'select' ? tracker.error : ref('')

const typed = ref('')
const focused = ref(false)
const suggestions = ref([])

// Typeahead among tracked players, the same as the planner's name box.
let suggestTimer = null
watch(typed, (q) => {
  clearTimeout(suggestTimer)
  const term = (q || '').trim()
  if (term.length < 2 || (player.value && term.toLowerCase() === player.value.displayName.toLowerCase())) {
    suggestions.value = []
    return
  }
  suggestTimer = setTimeout(async () => {
    try {
      const rows = await playersApi.search(term, { both: props.mode === 'go' })
      if ((typed.value || '').trim() === term) suggestions.value = rows
    } catch {
      suggestions.value = []
    }
  }, 250)
})

// 'go': find the player (adding a name we do not track yet) and open their profile.
async function goTo(raw) {
  const wanted = String(raw || '').trim()
  if (!wanted) return
  if (!/^[A-Za-z0-9 _-]{1,12}$/.test(wanted)) {
    error.value = 'Usernames are 1 to 12 characters: letters, numbers, spaces, hyphens or underscores.'
    return
  }
  loading.value = true
  error.value = ''
  try {
    if (!store.loaded) await store.loadPlayers()
    const find = () => store.players.find((p) => p.username.toLowerCase() === wanted.toLowerCase())
    if (!find()) await store.addPlayer(wanted)
    const found = find()
    if (!found) throw new Error('Could not find that player on the OSRS Hiscores.')
    recordRecent(found)
    track('quick_tool_player', { source: 'submit' })
    suggestions.value = []
    typed.value = ''
    router.push(profileLocation(found))
  } catch (err) {
    error.value = err instanceof ApiError || err instanceof Error ? err.message : 'Could not find that player on the OSRS Hiscores.'
  } finally {
    loading.value = false
  }
}

const submit = () => {
  suggestions.value = []
  if (props.mode === 'go') goTo(typed.value)
  else tracker.load(typed.value, { typed: true })
}
function change() {
  if (props.mode === 'select') tracker.clear()
  typed.value = ''
}
// A name picked from the list (or the recent players) loads straight away.
function pick(p) {
  suggestions.value = []
  if (props.mode === 'go') {
    recordRecent(p)
    track('quick_tool_player', { source: 'pick' })
    typed.value = ''
    router.push(profileLocation(p))
    return
  }
  typed.value = p.displayName || p.username
  tracker.load(typed.value, { typed: true })
}
// Leaving the box with a name typed loads it (selected player only, so stats arrive without a button), unless a suggestion is about to be clicked.
function onBlur() {
  focused.value = false
  if (props.mode === 'select' && !player.value && typed.value.trim().length > 1 && !suggestions.value.length) {
    setTimeout(() => !suggestions.value.length && !player.value && tracker.load(typed.value, { typed: true }), 150)
  }
}
</script>
