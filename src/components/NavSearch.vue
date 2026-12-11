<template>
  <div ref="rootEl" class="nav-search suggest-wrap" :class="{ 'is-hero': hero }" role="search">
    <label class="nav-search-field">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></svg>
      <input
        ref="inputEl"
        v-model="query"
        v-tab-complete="suggestions"
        type="search"
        :placeholder="hero ? 'Type your RuneScape name' : 'Search players'"
        :aria-label="hero ? 'Find your player' : 'Search players'"
        autocomplete="off"
        name="player-search"
        autocorrect="off"
        autocapitalize="off"
        spellcheck="false"
        enterkeyhint="search"
        maxlength="12"
        data-1p-ignore
        data-lpignore="true"
        @keydown.enter="onEnter"
        @keydown.esc="close"
        @focus="focused = true"
        @blur="focused = false"
      />
      <kbd v-if="!hero && !focused && !query" class="nav-search-key" aria-hidden="true">/</kbd>
    </label>

    <RecentPlayers v-if="!hero && focused && !query.trim()" @pick="(o) => go(o)" />
    <ul v-if="focused && (suggestions.length || showNewRow)" class="search-suggest" @mousedown.prevent>
      <li v-if="suggestions.length" class="suggest-head">Tracked players</li>
      <li v-for="sg in suggestions" :key="`${sg.username}:${sg.mode}`">
        <!-- hero: the same rows with a Claim button (or a label when the profile already has an owner) instead of opening the profile -->
        <div v-if="hero" class="suggest-row suggest-claim">
          <PlayerSuggestRow :player="sg" />
          <span v-if="sg.claimed" class="suggest-taken">Already claimed</span>
          <button v-else class="btn btn-primary suggest-claim-btn" type="button" :disabled="busy" :title="sg.hasBoth ? 'A claim covers the name, so both characters' : null" @click="$emit('claim', sg); close()">Claim</button>
        </div>
        <a v-else href="#" class="suggest-row" @click.prevent="go(sg)"><PlayerSuggestRow :player="sg" /></a>
      </li>
      <li v-if="showNewRow" class="suggest-new">
        <span class="sg-avatar sg-avatar-new" aria-hidden="true">+</span>
        <span class="sg-main"><span class="sg-name">{{ query.trim() }}</span><small class="sg-sub" :class="{ 'suggest-new-error': addError }">{{ addError || (hero ? 'Not tracked yet. We start tracking it, then you claim it.' : 'Not tracked yet. Track them to see gains and history.') }}</small></span>
        <button class="disc-track-btn" type="button" :disabled="adding" @click="trackNew">{{ adding ? 'Adding…' : hero ? 'Track and claim' : 'Track' }}</button>
      </li>
    </ul>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import PlayerSuggestRow from '@/components/PlayerSuggestRow.vue'
import RecentPlayers from '@/components/RecentPlayers.vue'
import { recordRecent } from '@/composables/useRecentPlayers'
import { useMyPlayer } from '@/composables/useMyPlayer'
import { playersApi } from '@/api/players'
import { ApiError } from '@/api/client'
import { usePlayersStore } from '@/stores/players'
import { useToast } from '@/composables/useToast'
import { track } from '@/utils/analytics'
import { vTabComplete } from '@/directives/tabComplete'

// hero: the big version inside a page, for claiming a player: no "/" shortcut (that belongs to the top bar) and it emits `claim`.
const props = defineProps({ hero: { type: Boolean, default: false }, busy: { type: Boolean, default: false } })
const emit = defineEmits(['claim'])
const source = props.hero ? 'welcome' : 'nav'

const router = useRouter()
const { adoptFirst } = useMyPlayer()
const store = usePlayersStore()
const { showToast } = useToast()

const rootEl = ref(null)
const inputEl = ref(null)
const query = ref('')
const focused = ref(false)
const suggestions = ref([])
const searched = ref(false)
const adding = ref(false)
const addError = ref('')

let timer = null
let started = false
watch(query, (q) => {
  clearTimeout(timer)
  searched.value = false
  addError.value = ''
  const term = q.trim()
  if (term && !started) {
    started = true
    track('search_started', { source })
  }
  if (term.length < 2) {
    suggestions.value = []
    return
  }
  timer = setTimeout(async () => {
    try {
      const rows = await playersApi.search(term, { both: true })
      if (query.value.trim() === term) {
        suggestions.value = rows
        track('player_search', { player: term, source, username_length: term.length, matches: rows.length })
      }
    } catch {
      suggestions.value = []
    } finally {
      searched.value = true
    }
  }, 250)
})

const validName = computed(() => /^[A-Za-z0-9 _-]{1,12}$/.test(query.value.trim()))
const exactMatch = computed(() => {
  const q = query.value.trim().toLowerCase()
  return suggestions.value.find((s) => s.displayName.toLowerCase() === q || s.username.toLowerCase() === q) || null
})
// The typed name, offered for tracking right in the dropdown unless it is already tracked.
const showNewRow = computed(() => query.value.trim().length >= 2 && validName.value && searched.value && !exactMatch.value)

function close() {
  query.value = ''
  suggestions.value = []
  inputEl.value?.blur()
}

// Open a player's profile. Only names picked or typed here are remembered, same as the other search boxes.
function go(player) {
  recordRecent(player)
  adoptFirst(player)
  track('search_suggestion_selected', { source })
  router.push({ name: 'playerDetail', params: { username: player.username }, ...(player.mode === 'hardcore' && player.hasBoth ? { query: { world: 'hardcore' } } : {}) })
  close()
}

// A player chosen from the "Track" row: opened in the normal search, handed on to be claimed in the hero one.
function pick(player) {
  if (!props.hero) return go(player)
  emit('claim', player)
  close()
}

function onEnter() {
  if (props.hero) return showNewRow.value && !adding.value ? trackNew() : undefined
  if (exactMatch.value) return go(exactMatch.value)
  if (showNewRow.value && !adding.value) return trackNew()
  if (suggestions.value[0]) go(suggestions.value[0])
}

// Adds a name that isn't tracked yet (same call the homepage uses), then opens the new profile.
async function trackNew() {
  const name = query.value.trim()
  if (!validName.value || adding.value) return
  adding.value = true
  addError.value = ''
  track('player_search', { player: name, source, username_length: name.length })
  try {
    await store.addPlayer(name)
    const found = store.players.find((p) => p.username.toLowerCase() === name.toLowerCase())
    track('player_added', { source, is_new_player: true, player: name, player_name: name })
    showToast(`Now tracking ${found?.displayName || name}, checking Wise Old Man for history in the background.`)
    pick({ username: found?.username || name, displayName: found?.displayName || name })
  } catch (err) {
    if (err instanceof ApiError && err.status === 409) {
      await store.loadPlayer(name).catch(() => {})
      const found = store.players.find((p) => p.username.toLowerCase() === name.toLowerCase())
      pick({ username: found?.username || name, displayName: found?.displayName || name })
    } else {
      addError.value = err instanceof ApiError ? err.message : 'Could not add that player.'
      track('player_search_result', { source, result: 'error', status: err instanceof ApiError ? err.status : 0 })
    }
  } finally {
    adding.value = false
  }
}

// Press "/" anywhere (outside a text field) to jump to the search.
function onSlash(e) {
  if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return
  const el = document.activeElement
  if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return
  e.preventDefault()
  inputEl.value?.focus()
}
onMounted(() => {
  if (!props.hero) document.addEventListener('keydown', onSlash)
})
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onSlash)
  clearTimeout(timer)
})
</script>
