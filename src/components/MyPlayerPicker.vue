<template>
  <div ref="root" class="mpp" role="dialog" :aria-label="hasClaims ? 'Switch profile' : 'Choose your player'" @keydown.esc.stop="$emit('close')">
    <p class="mpp-h">{{ hasClaims ? 'Switch profile' : ownName ? `You are ${ownName}` : 'Your player' }}</p>

    <!-- An account that owns profiles picks between them -->
    <template v-if="hasClaims">
      <button v-for="p in ordered" :key="p.username" type="button" class="mpp-row" :class="{ on: isSelected(p) }" :aria-pressed="isSelected(p)" @click="pickClaim(p)">
        <span class="mpp-av"><PlayerAvatar :name="p.username" /></span>
        <span class="mpp-name">{{ p.displayName }}</span>
        <span v-if="isDefault(p) && profiles.length > 1" class="mpp-def">Default</span>
        <svg v-if="isSelected(p)" class="mpp-check" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
      </button>
    </template>

    <!-- Everyone else searches for themselves once -->
    <template v-else>
      <form class="mpp-find" autocomplete="off" @submit.prevent="submit">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
        <input ref="input" v-model="query" v-tab-complete="list" type="search" name="osrs-my-player" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" placeholder="Your OSRS name" autocomplete="off" maxlength="12" :disabled="busy" aria-label="Your OSRS name" data-1p-ignore data-lpignore="true" />
      </form>
      <ul v-if="list.length" class="mpp-list">
        <li v-for="o in list" :key="characterKey(o)"><button type="button" class="mpp-row is-find" @click="pickRow(o)"><PlayerSuggestRow :player="o" /></button></li>
      </ul>
      <p v-if="busy" class="mpp-note">Looking you up…</p>
      <p v-else-if="error" class="mpp-note is-bad" role="alert">{{ error }}</p>
      <p v-else-if="!list.length" class="mpp-note">Type your name, then press Enter.</p>
    </template>

    <button v-if="showOther" type="button" class="mpp-other" @click="$emit('other')">Look up someone else instead</button>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import PlayerSuggestRow from '@/components/PlayerSuggestRow.vue'
import { ApiError } from '@/api/client'
import { playersApi } from '@/api/players'
import { recordRecent, useRecentPlayers } from '@/composables/useRecentPlayers'
import { useMyPlayer } from '@/composables/useMyPlayer'
import { usePlayersStore } from '@/stores/players'
import { characterKey } from '@/utils/characters'
import { track } from '@/utils/analytics'
import { vTabComplete } from '@/directives/tabComplete'

// The one place to say who "you" are: the Change button on any player card, and the player chip in the header, both open this. Choosing a player
// makes them the visitor's own across the whole site and tells the page ('pick', with the player), so it can load them. "Look up someone else"
// ('other') is for just viewing another player without changing who you are. It sits inside a wrapper that also holds its button, so a click outside
// that wrapper closes it.
const props = defineProps({ showOther: { type: Boolean, default: true } })
const emit = defineEmits(['pick', 'other', 'close'])

const store = usePlayersStore()
const { profiles, selectedProfile, defaultProfileChoice, hasClaims, ownName, choose } = useMyPlayer()
const { options: recents, ensureLoaded } = useRecentPlayers()

const root = ref(null)
const input = ref(null)
const query = ref('')
const suggestions = ref([])
const busy = ref(false)
const error = ref('')

const ordered = computed(() => {
  const d = defaultProfileChoice.value?.username
  return [...profiles.value].sort((a, b) => (b.username === d) - (a.username === d))
})
const isSelected = (p) => selectedProfile.value?.username === p.username
const isDefault = (p) => defaultProfileChoice.value?.username === p.username
const list = computed(() => (query.value.trim().length >= 2 ? suggestions.value : recents.value.slice(0, 4)))

let timer = null
watch(query, (q) => {
  error.value = ''
  clearTimeout(timer)
  const term = (q || '').trim()
  if (term.length < 2) {
    suggestions.value = []
    return
  }
  timer = setTimeout(async () => {
    try {
      const rows = await playersApi.search(term)
      if ((query.value || '').trim() === term) suggestions.value = rows
    } catch {
      suggestions.value = []
    }
  }, 250)
})

async function pickClaim(p) {
  await choose(p)
  track('my_player_chosen', { source: 'claims' })
  emit('pick', { username: p.username, displayName: p.displayName, mode: 'main' })
  emit('close')
}

// Finds the player (a name the site does not track yet is added), makes them the visitor's own and hands them to the page.
async function useName(raw) {
  const wanted = String(raw || '').trim()
  if (!wanted) return
  if (!/^[A-Za-z0-9 _-]{1,12}$/.test(wanted)) {
    error.value = 'Usernames are 1 to 12 characters: letters, numbers, spaces, hyphens or underscores.'
    return
  }
  busy.value = true
  error.value = ''
  try {
    await store.loadPlayer(wanted)
    const find = () => store.players.find((p) => p.username.toLowerCase() === wanted.toLowerCase())
    if (!find()) await store.addPlayer(wanted)
    const found = find()
    if (!found) throw new Error('Could not find that player on the OSRS Hiscores.')
    await choose(found)
    recordRecent(found)
    track('my_player_chosen', { source: 'search' })
    emit('pick', found)
    emit('close')
  } catch (err) {
    error.value = err instanceof ApiError || err instanceof Error ? err.message : 'Could not find that player on the OSRS Hiscores.'
  } finally {
    busy.value = false
  }
}
const pickRow = (o) => useName(o.displayName || o.username)
const submit = () => useName(query.value)

const outside = (e) => {
  const host = root.value?.parentElement
  if (host && !host.contains(e.target)) emit('close')
}
onMounted(() => {
  ensureLoaded()
  document.addEventListener('pointerdown', outside)
  if (!hasClaims.value) nextTick(() => input.value?.focus())
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', outside)
  clearTimeout(timer)
})
</script>
