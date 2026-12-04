<template>
  <div class="lb-find">
    <PlannerPlayerBox
      v-model:username="typed"
      placeholder="Find a player"
      :editing="false"
      :looking-up="loading"
      :suggestions="suggestions"
      :show-recent="focused && !typed.trim()"
      @submit="use(typed)"
      @pick="pick"
      @focus="focused = true"
      @blur="focused = false"
    >
      <template #hint>
        <p v-if="error" class="lb-find-error" role="alert">{{ error }}</p>
        <p v-else-if="loading" class="pt-hint">Looking them up…</p>
        <p v-else-if="focused" class="pt-hint">{{ hardcore ? 'Press Enter to jump to them.' : 'Press Enter to jump to them. A name we do not track yet is added.' }}</p>
        <!-- Something has to be here, or the box shows its own hint instead. -->
        <span v-else />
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
import { usePlayersStore } from '@/stores/players'
import { track } from '@/utils/analytics'

// The site's standard player name box, for jumping to someone on a leaderboard: typeahead of tracked players, recent players on focus, and on
// the main boards a name we do not know yet is added in one go.
const props = defineProps({
  // Everyone on the world being looked at.
  players: { type: Array, default: () => [] },
  hardcore: { type: Boolean, default: false },
})
// found(username): someone already on the boards. added(username): a name just taken on, which the boards need reading again for.
const emit = defineEmits(['found', 'added'])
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
  if (term) error.value = ''
  if (term.length < 2) {
    suggestions.value = []
    return
  }
  suggestTimer = setTimeout(async () => {
    try {
      const rows = await playersApi.search(term, { both: props.hardcore })
      if ((typed.value || '').trim() === term) suggestions.value = rows.filter((r) => (r.mode === 'hardcore') === props.hardcore)
    } catch {
      suggestions.value = []
    }
  }, 250)
})
watch(() => props.hardcore, () => ((typed.value = ''), (error.value = '')))
onBeforeUnmount(() => clearTimeout(suggestTimer))

const onBoard = (name) => props.players.find((p) => [p.username, p.displayName].some((n) => String(n).toLowerCase() === name.toLowerCase()))

function done(event, player) {
  typed.value = ''
  suggestions.value = []
  error.value = ''
  recordRecent(player)
  track('leaderboard_search', { username_length: player.username.length })
  emit(event, player.username)
}
async function use(raw) {
  const wanted = String(raw || '').trim()
  if (!wanted || loading.value) return
  if (!/^[A-Za-z0-9 _-]{1,12}$/.test(wanted)) {
    error.value = 'Usernames are 1 to 12 characters: letters, numbers, spaces, hyphens or underscores.'
    return
  }
  const known = onBoard(wanted)
  if (known) return done('found', known)
  if (props.hardcore) {
    error.value = `${wanted} has no Hardcore Worlds character on these boards.`
    return
  }
  suggestions.value = []
  loading.value = true
  error.value = ''
  try {
    await store.addPlayer(wanted)
    done('added', { username: wanted, displayName: wanted })
  } catch (err) {
    error.value = err instanceof ApiError ? err.message : 'Could not find that player on the OSRS Hiscores.'
  } finally {
    loading.value = false
  }
}
function pick(player) {
  done(onBoard(player.username) ? 'found' : 'added', player)
}
</script>
