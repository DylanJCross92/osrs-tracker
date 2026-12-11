<template>
  <!-- Find yourself (large, the main thing to do), or once the site knows you, anyone else. The site's standard name box. -->
  <div ref="root" class="dsc-find" :class="{ 'is-other': other }">
    <PlannerPlayerBox
      v-model:username="typed"
      :placeholder="other ? 'Find a player' : 'Enter your OSRS name'"
      :button="other ? 'Look up' : 'Find my rank'"
      :editing="false"
      :looking-up="loading"
      :suggestions="suggestions"
      :show-recent="focused && !typed.trim()"
      @submit="submit"
      @pick="pick"
      @focus="focused = true"
      @blur="focused = false"
    >
      <!-- Always an element in here: an empty slot would bring back the box's own "Press Enter" line. -->
      <template #hint>
        <div>
        <p v-if="error" class="dsc-find-note is-error" role="alert">{{ error }}</p>
        <p v-else-if="loading" class="dsc-find-note">Looking them up…</p>
        <p v-else-if="!other" class="dsc-find-note">See where you rank. Not tracked yet? We add you for free, no sign-up.</p>
        </div>
      </template>
    </PlannerPlayerBox>
  </div>
</template>

<script setup>
import { onBeforeUnmount, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import PlannerPlayerBox from '@/components/planner/PlannerPlayerBox.vue'
import { ApiError } from '@/api/client'
import { playersApi } from '@/api/players'
import { recordRecent } from '@/composables/useRecentPlayers'
import { usePlayersStore } from '@/stores/players'
import { useToast } from '@/composables/useToast'
import { profileLocation } from '@/utils/characters'
import { sameName } from '@/utils/sameName'
import { track } from '@/utils/analytics'

const props = defineProps({
  // Everyone ranked on the page, to answer a known name at once.
  players: { type: Array, default: () => [] },
  // The site already knows the visitor, so this looks up other people.
  other: { type: Boolean, default: false },
})
// pick(player, { added }): who to show the rank of. `added` is a name the site has only just taken on.
const emit = defineEmits(['pick'])
const router = useRouter()
const store = usePlayersStore()
const { showToast } = useToast()

const root = ref(null)
const typed = ref('')
const focused = ref(false)
const suggestions = ref([])
const loading = ref(false)
const error = ref('')

let timer = null
let typedTracked = false
watch(typed, (q) => {
  clearTimeout(timer)
  const term = (q || '').trim()
  if (term) {
    error.value = ''
    if (!typedTracked) {
      typedTracked = true
      track('search_started', { source: 'discover' })
    }
  }
  if (term.length < 2) {
    suggestions.value = []
    return
  }
  timer = setTimeout(async () => {
    try {
      const rows = await playersApi.search(term, { both: true })
      if (typed.value.trim() !== term) return
      suggestions.value = rows
      track('player_search', { player: term, source: 'discover', username_length: term.length, matches: rows.length })
    } catch {
      suggestions.value = []
    }
  }, 250)
})
onBeforeUnmount(() => clearTimeout(timer))

function done(player, added = false) {
  typed.value = ''
  suggestions.value = []
  error.value = ''
  recordRecent(player)
  // The keyboard goes away on phones, so the answer under the box can be seen.
  root.value?.querySelector('input')?.blur()
  emit('pick', player, { added })
}

function pick(player) {
  // A Hardcore Worlds character is not on these boards: its own page is the answer.
  if (player.mode === 'hardcore') {
    recordRecent(player)
    return router.push(profileLocation(player))
  }
  done(player)
}

async function submit() {
  const wanted = typed.value.trim()
  if (!wanted || loading.value) return
  if (!/^[A-Za-z0-9 _-]{1,12}$/.test(wanted)) {
    error.value = 'Usernames are 1 to 12 characters: letters, numbers, spaces, hyphens or underscores.'
    return
  }
  const is = (p) => sameName(p.username, wanted) || sameName(p.displayName, wanted)
  const known = props.players.find(is) || suggestions.value.find((p) => p.mode !== 'hardcore' && is(p))
  if (known) return done(known)
  loading.value = true
  error.value = ''
  suggestions.value = []
  try {
    await store.addPlayer(wanted)
    const found = store.players.find((p) => sameName(p.username, wanted))
    track('player_added', { source: 'discover', is_new_player: true, player: wanted, player_name: wanted })
    showToast(`Now tracking ${found?.displayName || wanted}, checking Wise Old Man for history in the background.`)
    done({ username: found?.username || wanted, displayName: found?.displayName || wanted }, true)
  } catch (err) {
    // Tracked already (added a moment ago, or not yet on the boards).
    if (err instanceof ApiError && err.status === 409) return done({ username: wanted, displayName: wanted })
    error.value = err instanceof ApiError ? err.message : 'Could not find that player on the OSRS Hiscores.'
    track('player_search_result', { source: 'discover', result: 'error', status: err instanceof ApiError ? err.status : 0 })
  } finally {
    loading.value = false
  }
}

function focus() {
  root.value?.scrollIntoView?.({ behavior: 'smooth', block: 'center' })
  root.value?.querySelector('input')?.focus({ preventScroll: true })
}
defineExpose({ focus })
</script>
