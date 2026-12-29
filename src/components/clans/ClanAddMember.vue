<template>
  <div class="clan-add">
    <!-- Asking first (in the Add member window): the pick waits here until Add to clan is pressed -->
    <div v-if="chosen" class="clan-add-chosen">
      <span class="clan-add-chip">
        <b>{{ chosen.name }}</b><small v-if="chosen.isNew">new to TickGains</small>
        <button type="button" class="clan-add-x" aria-label="Pick someone else" :disabled="busy" @click="clearChosen">✕</button>
      </span>
      <button class="btn btn-primary clan-add-go" type="button" :disabled="busy" @click="add(chosen.name)">{{ busy ? 'Adding…' : 'Add to clan' }}</button>
      <p v-if="failed.name === chosen.name && failed.message" class="clan-add-note is-error" role="alert">{{ failed.message }}</p>
    </div>
    <label v-else class="clan-add-field">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5L21 21" /></svg>
      <input
        ref="inputEl"
        v-model="text"
        v-tab-complete="options"
        type="search"
        maxlength="12"
        placeholder="Add a member by RuneScape name"
        aria-label="Add a member by RuneScape name"
        autocomplete="off"
        data-1p-ignore
        role="combobox"
        aria-autocomplete="list"
        :aria-expanded="open && (options.length > 0 || !!newName)"
        :readonly="busy"
        @focus="openList"
        @blur="closeList"
        @input="onType"
        @keydown="onKey"
      />
    </label>
    <p v-if="alreadyIn && !chosen" class="clan-add-note">{{ alreadyIn }} is already in the clan.</p>
    <CompareSuggest
      v-if="!chosen && open && (options.length || newName)"
      :options="options"
      :heading="heading"
      :active="hi"
      :new-name="newName"
      :adding="busy"
      :error="failed.name === newName ? failed.message : ''"
      track-label="Add"
      new-note="Not on TickGains yet, adding them to the clan will add them to the site"
      @pick="pickName($event.displayName, false)"
      @hover="hi = $event"
      @track="pickName(newName, true)"
    />
  </div>
</template>

<script setup>
import { computed, nextTick, reactive, ref } from 'vue'
import CompareSuggest from '@/components/compare/CompareSuggest.vue'
import { ApiError } from '@/api/client'
import { clansApi } from '@/api/clans'
import { playersApi } from '@/api/players'
import { useToast } from '@/composables/useToast'
import { track } from '@/utils/analytics'
import { vTabComplete } from '@/directives/tabComplete'

// Owner and moderator only: adds a player to the clan straight away, no request. Typing searches the players the site already
// tracks (nothing is suggested while the box is empty). A valid name nobody tracks yet can be added too, and that adds it to the site.
const props = defineProps({
  slug: { type: String, required: true },
  // The usernames already in the clan (any case), kept out of the suggestions.
  members: { type: Array, default: () => [] },
  // Ask first: a picked name is shown with an "Add to clan" button, and nothing is added until it is pressed.
  confirm: { type: Boolean, default: false },
})
const emit = defineEmits(['added'])

const { showToast } = useToast()

const VALID_NAME = /^[A-Za-z0-9 _-]{1,12}$/
const inputEl = ref(null)
const text = ref('')
const open = ref(false)
const hi = ref(-1)
const found = ref([])
const searched = ref(false)
const busy = ref(false)
const chosen = ref(null)
const failed = reactive({ name: '', message: '' })
let timer = null

const term = computed(() => text.value.trim())
// Matches start from the first letter typed (names beginning with it); from two letters, names containing what is typed.
const typing = computed(() => term.value.length >= 1)
const searchable = computed(() => term.value.length >= 2)
const inClan = computed(() => new Set(props.members.map((m) => String(m).toLowerCase())))
const heading = 'Matching players'

const asOption = (p) => ({
  username: p.username,
  displayName: p.displayName || p.username,
  badge: p.badge ?? null,
  overallLevel: p.overallLevel ?? null,
  overallXp: p.overallXp ?? null,
  topSkill: p.topSkill ?? null,
  weekGain: p.weekGain ?? 0,
})
const notIn = (o) => !inClan.value.has(o.username.toLowerCase())
// Nothing is suggested until something is typed. The matches on screen stay while the ones for the next letter are on their way.
const options = computed(() => {
  if (!open.value || !typing.value) return []
  const q = term.value.toLowerCase()
  const matches = (p) => p.username.toLowerCase().includes(q) || (p.displayName || '').toLowerCase().includes(q)
  return found.value.filter(matches).map(asOption).filter(notIn).slice(0, 6)
})

// A typed name that is already a member (no point suggesting it).
const alreadyIn = computed(() => {
  if (!typing.value) return ''
  const q = term.value.toLowerCase()
  const hit = props.members.find((m) => String(m).toLowerCase() === q)
  return hit ? term.value : ''
})

// A valid name the site does not track yet, offered for adding (the server adds it to the site first).
const newName = computed(() => {
  if (failed.name && failed.name.toLowerCase() === term.value.toLowerCase()) return failed.name
  if (!open.value || !searched.value || !searchable.value || alreadyIn.value) return ''
  if (!VALID_NAME.test(term.value)) return ''
  const q = term.value.toLowerCase()
  const known = found.value.some((p) => p.username.toLowerCase() === q || (p.displayName || '').toLowerCase() === q)
  return known ? '' : term.value
})

function openList() {
  open.value = true
  hi.value = -1
}
function closeList() {
  setTimeout(() => (open.value = false), 150)
}
function onType() {
  // Typing always shows the matches, even if the list was closed (Escape, or an add that just finished).
  open.value = true
  hi.value = -1
  failed.name = ''
  failed.message = ''
  clearTimeout(timer)
  searched.value = false
  const q = term.value
  if (!q) {
    found.value = []
    return
  }
  timer = setTimeout(async () => {
    try {
      const rows = await playersApi.search(q, { short: true })
      if (term.value === q) {
        found.value = rows
        searched.value = true
      }
    } catch {
      found.value = []
    }
  }, 200)
}

// A name picked from the list or typed in full: added at once, or (when asking first) held until the button is pressed.
function pickName(name, isNew) {
  const rsn = String(name || '').trim()
  if (!rsn) return
  if (!props.confirm) return add(rsn)
  failed.name = ''
  failed.message = ''
  chosen.value = { name: rsn, isNew }
  open.value = false
}
async function clearChosen() {
  chosen.value = null
  failed.name = ''
  failed.message = ''
  await nextTick()
  inputEl.value?.focus()
  openList()
}

async function add(name) {
  const rsn = String(name || '').trim()
  if (!rsn || busy.value) return
  busy.value = true
  failed.name = ''
  failed.message = ''
  const wasListed = found.value.some((p) => p.username.toLowerCase() === rsn.toLowerCase())
  try {
    const res = await clansApi.addMember(props.slug, rsn)
    if (res.alreadyMember) {
      showToast(`${res.player.displayName} is already in the clan.`)
    } else {
      showToast(`${res.player.displayName} was added to the clan.`)
      track('clan_member_add', { new_to_site: !wasListed })
    }
    text.value = ''
    found.value = []
    searched.value = false
    open.value = false
    chosen.value = null
    emit('added', res)
  } catch (err) {
    failed.name = rsn
    failed.message = err instanceof ApiError && err.message ? err.message : 'Could not add that player.'
  } finally {
    busy.value = false
    // Stay in the box: after a failure the reason shows under it, and after an add the next name can be typed straight away.
    await nextTick()
    inputEl.value?.focus()
    openList()
  }
}

function onKey(e) {
  const n = options.value.length
  if (e.key === 'Escape') {
    open.value = false
  } else if (n && e.key === 'ArrowDown') {
    e.preventDefault()
    hi.value = (hi.value + 1) % n
  } else if (n && e.key === 'ArrowUp') {
    e.preventDefault()
    hi.value = (hi.value - 1 + n) % n
  } else if (e.key === 'Enter') {
    e.preventDefault()
    if (hi.value >= 0 && options.value[hi.value]) pickName(options.value[hi.value].displayName, false)
    else if (options.value.length === 1 && typing.value && options.value[0].username.toLowerCase() === term.value.toLowerCase()) pickName(options.value[0].displayName, false)
    else if (newName.value) pickName(newName.value, true)
  }
}
</script>
