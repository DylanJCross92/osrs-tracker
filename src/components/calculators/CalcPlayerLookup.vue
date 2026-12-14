<template>
  <div class="calc-lookup">
    <div v-if="player && !editing" class="calc-lookup-loaded">
      <b>{{ player.displayName }}</b><HardcoreTag v-if="player.mode === 'hardcore'" />
      <span v-if="skill === 'Overall'">Total level {{ formatNum(player.latest.overallLevel) }}</span>
      <span v-else>{{ skill }} level {{ level }} · {{ formatNum(xp) }} XP</span>
      <span class="calc-muted">Stats updated {{ formatRelative(player.latest.capturedAt) }}</span>
      <button v-if="viewingOther" class="btn-text" type="button" :title="`Back to ${ownName}`" @click="loadOwn">Back to me</button>
      <span class="mpp-wrap">
        <button class="btn-text" type="button" :aria-expanded="picking" aria-haspopup="dialog" @click="picking = !picking">Change player</button>
        <MyPlayerPicker v-if="picking" @pick="useThem" @other="lookSomeoneElse" @close="picking = false" />
      </span>
      <button class="btn-text" type="button" @click="clear">Clear</button>
    </div>
    <div v-else class="suggest-wrap">
      <form class="add-player-form" autocomplete="off" @submit.prevent="find()">
        <input v-model="name" v-tab-complete="suggestions" type="search" name="osrs-player-lookup" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" placeholder="OSRS name (optional)" autocomplete="off" maxlength="12" :disabled="loading" aria-label="OSRS player name" data-1p-ignore data-lpignore="true" @focus="searchFocused = true" @blur="searchFocused = false" />
        <button class="btn btn-primary" type="submit" :disabled="loading || !name.trim()">{{ loading ? 'Finding…' : 'Load my stats' }}</button>
        <button v-if="player" class="btn btn-ghost" type="button" @click="editing = false">Cancel</button>
      </form>
      <RecentPlayers v-if="searchFocused && !name.trim()" @pick="pick" />
      <ul v-if="suggestions.length" class="search-suggest">
        <li class="suggest-head">Already tracked</li>
        <li v-for="sg in suggestions" :key="characterKey(sg)">
          <a href="#" class="suggest-row" @click.prevent="pick(sg)"><PlayerSuggestRow :player="sg" /></a>
        </li>
      </ul>
      <p v-if="error" class="planner-error">{{ error }} You can still enter your XP by hand.</p>
      
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { usePlayersStore } from '@/stores/players'
import { playersApi } from '@/api/players'
import MyPlayerPicker from '@/components/MyPlayerPicker.vue'
import PlayerSuggestRow from '@/components/PlayerSuggestRow.vue'
import RecentPlayers from '@/components/RecentPlayers.vue'
import HardcoreTag from '@/components/HardcoreTag.vue'
import { characterKey, findCharacter } from '@/utils/characters'
import { recordRecent } from '@/composables/useRecentPlayers'
import { track } from '@/utils/analytics'
import { useAuth, waitForAuth } from '@/composables/useAuth'
import { sameName } from '@/utils/sameName'
import { formatRelative } from '@/utils/time'
import { levelAtXp, formatNum } from '@/utils/planner'
import { vTabComplete } from '@/directives/tabComplete'

const props = defineProps({ skill: { type: String, required: true } })
const emit = defineEmits(['loaded', 'cleared'])

const store = usePlayersStore()
const name = ref('')
const player = ref(null)
const editing = ref(false)
const picking = ref(false)
const loading = ref(false)
const error = ref('')
const searchFocused = ref(false)

const xp = computed(() => (props.skill === 'Overall' ? player.value?.latest?.overallXp : player.value?.latest?.skills?.[props.skill]?.xp) ?? 0)
const level = computed(() => levelAtXp(xp.value, true))

// Someone chosen in the picker is the visitor's own player now (the picker already saved that): their stats are loaded here. "Look up someone else" is the
// plain name box, for viewing another player without changing who you are.
function useThem(p) {
  name.value = p.displayName || p.username
  find(p.mode, { auto: true })
}
function lookSomeoneElse() {
  picking.value = false
  editing.value = true
}
// Typeahead among already-tracked players.
const suggestions = ref([])
let timer = null
watch(name, (q) => {
  clearTimeout(timer)
  const term = (q || '').trim()
  if (term.length < 2) {
    suggestions.value = []
    return
  }
  timer = setTimeout(async () => {
    try {
      const rows = await playersApi.search(term, { both: true })
      if ((name.value || '').trim() === term) suggestions.value = rows
    } catch {
      suggestions.value = []
    }
  }, 250)
})

function pick(sg) {
  suggestions.value = []
  name.value = sg.displayName
  find(sg.mode)
}

// The box starts with the visitor's own stats (the selected profile, or the name saved as theirs). Someone else looked up here stays until the page
// is left or the visitor chooses a different player as theirs.
const { ownName } = useAuth()
const viewingOther = computed(() => !!player.value && !!ownName.value && !sameName(player.value.displayName, ownName.value))
async function loadOwn() {
  await waitForAuth()
  const want = ownName.value
  if (!want || loading.value || player.value?.username?.toLowerCase() === want.toLowerCase()) return
  name.value = want
  await find('main', { auto: true })
}
// A link someone shared already carries its own numbers: it keeps them.
const sharedNumbers = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('currentXp')
onMounted(() => {
  if (!player.value && !sharedNumbers) loadOwn()
})
// Choosing another player as yours (the account menu, any Change button) loads them here.
watch(ownName, (now, was) => {
  if (now && was && now.toLowerCase() !== was.toLowerCase()) loadOwn()
})

// `mode` is the character to use ('hardcore' for a Hardcore Worlds one); typing a name and pressing Enter uses the normal character, or the Hardcore Worlds one
// when that is all the name has.
async function find(mode = 'main', { auto = false } = {}) {
  suggestions.value = []
  const rsn = name.value.trim()
  if (!rsn) return
  if (!/^[A-Za-z0-9 _-]{1,12}$/.test(rsn)) {
    error.value = 'Usernames are 1 to 12 characters: letters, numbers, spaces, hyphens or underscores.'
    return
  }
  loading.value = true
  error.value = ''
  track('calc_lookup', { skill: props.skill })
  try {
    await store.loadPlayer(rsn)
    let side = mode === 'hardcore' ? 'hardcore' : 'main'
    const lookup = () => findCharacter(store, rsn, side)
    // Unknown names go through the normal tracking flow (Hiscores lookup and history import).
    if (!lookup() && !(side === 'main' && findCharacter(store, rsn, 'hardcore'))) {
      await store.addPlayer(rsn)
      track('player_added', { source: 'calculator', is_new_player: true, player: rsn, player_name: rsn })
    }
    // A name that only exists on Hardcore Worlds is used as that character.
    if (!lookup() && side === 'main') side = 'hardcore'
    const found = lookup()
    if (!found?.latest) throw new Error('No stats found for that player yet.')
    player.value = found
    if (!auto) recordRecent(found)
    name.value = found.displayName
    editing.value = false
    emit('loaded', found)
  } catch (err) {
    error.value = err?.message || 'Could not find that player on the OSRS Hiscores.'
  } finally {
    loading.value = false
  }
}

function clear() {
  player.value = null
  name.value = ''
  emit('cleared')
}

defineExpose({ player })
</script>
