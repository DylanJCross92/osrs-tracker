<template>
  <div class="qtt">
    <!-- Finds any preset or recent timer by name -->
    <QtSearchInput v-model="query" placeholder="Search timers, e.g. oak or antifire" />

    <!-- What is counting down comes first -->
    <section class="qt-sec qt-sec-first">
      <header class="qt-sec-head">
        <h3>Running</h3>
        <span v-if="timers.length" class="qt-count">{{ timers.length }}</span>
        <button type="button" class="qt-add" aria-label="Make your own timer" title="Make your own timer" aria-haspopup="dialog" @click="openCreate">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        </button>
      </header>
      <ul v-if="timers.length" class="qt-running" aria-live="off">
        <li v-for="t in timers" :key="t.id" :class="{ ready: t.left <= 0 }">
          <span><b>{{ t.label }}</b><small>{{ t.left <= 0 ? `Done ${doneAgo(t)}` : `Ready at ${readyAt(t)}` }}</small></span>
          <b class="qt-left" :class="{ ready: t.left <= 0 }">{{ formatLeft(t.left) }}</b>
          <button type="button" class="qt-x qt-small" :aria-label="`Remove ${t.label}`" @click="removeTimer(t.id)">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </li>
      </ul>
      <p v-else class="qt-hint">Nothing running. Pick a preset below, or press + to make your own. It keeps counting while you browse.</p>
      <p v-if="error" class="qt-hint is-bad" role="alert">{{ error }}</p>
    </section>

    <!-- Searching: one list of everything that matches -->
    <section v-if="query.trim()" class="qt-sec">
      <header class="qt-sec-head"><h3>Results</h3><span class="qt-count">{{ results.length + runningMatches.length }}</span></header>
      <ul v-if="results.length || runningMatches.length" class="qt-presets">
        <li v-for="t in runningMatches" :key="'run-' + t.id">
          <span><b>{{ t.label }}</b><small>Running · {{ t.left <= 0 ? 'ready' : formatLeft(t.left) + ' left' }}</small></span>
        </li>
        <li v-for="row in results" :key="row.key">
          <span><b>{{ row.label }}</b><small>{{ formatLength(row.seconds) }} · {{ row.where }}<template v-if="row.note"> · {{ row.note }}</template></small></span>
          <button type="button" class="btn btn-ghost" @click="start({ id: row.id, label: row.label, seconds: row.preset ? presetSeconds(row.preset) : row.seconds })">{{ running(row.id) ? 'Restart' : 'Start' }}</button>
        </li>
      </ul>
      <p v-else class="qt-hint">No timer matches that. Press + above to make your own.</p>
    </section>

    <section v-if="!query.trim() && recent.length" class="qt-sec">
      <header class="qt-sec-head"><h3>Recent</h3></header>
      <ul class="qt-presets qt-rtimers">
        <li v-for="r in recent" :key="r.label + r.seconds">
          <span v-if="editing === keyOf(r)" class="qt-edit">
            <b>{{ r.label }}</b>
            <input :ref="setEditBox" v-model.trim="editText" class="qt-input qt-time-edit" type="text" autocomplete="off" aria-label="New length, like 5m 30s or 1h30" @keydown.enter.prevent="saveEdit(r)" @keydown.esc.stop.prevent="cancelEdit" />
            <small v-if="editError" class="is-bad">{{ editError }}</small>
          </span>
          <span v-else><b>{{ r.label }}</b><button type="button" class="qt-length" :title="`Change the length of ${r.label}`" :aria-label="`${r.label}, ${formatLength(r.seconds)}. Change the length`" @click="beginEdit(r)">{{ formatLength(r.seconds) }}
            <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9M16.5 3.5a2.1 2.1 0 013 3L7 19l-4 1 1-4z" /></svg>
          </button></span>
          <template v-if="editing === keyOf(r)">
            <button type="button" class="qt-x qt-small qt-save" aria-label="Save the new length" title="Save" @mousedown.prevent @click="saveEdit(r)">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
            </button>
            <button type="button" class="qt-x qt-small" aria-label="Cancel" title="Cancel" @mousedown.prevent @click="cancelEdit">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </template>
          <button v-else type="button" class="qt-x qt-small" :aria-label="`Forget ${r.label}`" title="Forget this one" @click="forgetRecent(r.label, r.seconds)">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
          <button type="button" class="btn btn-ghost" @click="start({ id: recentTimerId(r.label, r.seconds), label: r.label, seconds: r.seconds })">{{ running(recentTimerId(r.label, r.seconds)) ? 'Restart' : 'Start' }}</button>
        </li>
      </ul>
    </section>

    <section v-if="!query.trim()" class="qt-sec">
      <header class="qt-sec-head">
        <h3>Presets</h3>
        <!-- The type of preset: the site's own dropdown, not the browser's -->
        <div ref="menu" class="qt-groupdd" @keydown.esc.stop.prevent="menuOpen = false">
          <button type="button" class="qt-groupbtn" aria-haspopup="listbox" :aria-expanded="menuOpen" aria-label="Type of timer" @click="toggleMenu">
            {{ currentGroup.label }}
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
          </button>
          <ul v-if="menuOpen" class="qt-groupmenu" :class="{ up }" role="listbox" aria-label="Type of timer">
            <li v-for="g in TIMER_GROUPS" :key="g.id">
              <button type="button" role="option" :aria-selected="g.id === group.id" :class="{ on: g.id === group.id }" @click="choose(g.id)">
                {{ g.label }}<span v-if="g.id === group.id" aria-hidden="true">✓</span>
              </button>
            </li>
          </ul>
        </div>
      </header>
      <ul class="qt-presets">
        <li v-for="p in presets" :key="p.id">
          <span><b>{{ p.label }}</b><small>{{ formatLength(presetSeconds(p, now)) }}<template v-if="p.note"> · {{ p.note }}</template></small></span>
          <button type="button" class="btn btn-ghost" @click="start({ id: p.id, label: p.label, seconds: presetSeconds(p) })">{{ running(p.id) ? 'Restart' : 'Start' }}</button>
        </li>
      </ul>
    </section>

    <!-- Making your own timer: a small window over the page -->
    <Teleport to="body">
      <div v-if="creating" class="qt-modal-backdrop" @pointerdown.self="creating = false">
        <form class="qt-modal" role="dialog" aria-modal="true" aria-labelledby="qt-new-title" novalidate @submit.prevent="addCustom" @keydown.esc.stop.prevent="creating = false">
          <h2 id="qt-new-title">New timer</h2>
          <label class="qt-field"><span>Name</span><input ref="nameBox" v-model.trim="name" class="qt-input" type="text" maxlength="40" placeholder="e.g. Oak" autocomplete="off" /></label>
          <label class="qt-field"><span>How long</span><input v-model.trim="time" class="qt-input" type="text" placeholder="1h30, 5m 30s or 90s" autocomplete="off" /></label>
          <div class="qt-quick" role="group" aria-label="Common lengths">
            <button v-for="q in QUICK" :key="q.text" type="button" @click="time = q.text">{{ q.label }}</button>
          </div>
          <p v-if="formError" class="qt-hint is-bad" role="alert">{{ formError }}</p>
          <div class="qt-modal-actions">
            <button type="button" class="btn btn-ghost" @click="creating = false">Cancel</button>
            <button type="submit" class="btn btn-primary">Start</button>
          </div>
        </form>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import '@/assets/css/tools-qt-timers.css'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import QtSearchInput from './QtSearchInput.vue'
import { useQuickTools } from '@/composables/useQuickTools'
import { useToast } from '@/composables/useToast'
import { MAX_TIMERS, TIMER_GROUPS, TIMER_PRESETS, formatLeft, formatLength, parseSeconds, presetSeconds, recentTimerId } from '@/utils/quickTools'

// Timers for the things people come back to: herb runs, bird houses, fruit trees, or anything set by hand. The end time is saved, so a timer
// survives closing the page, and follows a signed-in account to another device.
const { timers, startTimer, removeTimer, recent, forgetRecent, updateRecent, now } = useQuickTools()
const { showToast } = useToast()
const name = ref('')
const time = ref('')
const error = ref('')

// --- search: every preset and recent timer, found by any words of its name, note or type ---
const query = ref('')
const norm = (v) => String(v).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim()
const groupName = (id) => TIMER_GROUPS.find((g) => g.id === id)?.label || ''
const matches = (text) => {
  const words = norm(query.value).split(' ').filter(Boolean)
  const hay = norm(text)
  return words.length > 0 && words.every((w) => hay.includes(w))
}
const results = computed(() => {
  const rows = [
    ...recent.value.map((r) => ({ key: `r|${r.label}|${r.seconds}`, id: recentTimerId(r.label, r.seconds), label: r.label, seconds: r.seconds, where: 'Recent', note: '' })),
    ...TIMER_PRESETS.map((p) => ({ key: p.id, id: p.id, label: p.label, seconds: presetSeconds(p, now.value), where: groupName(p.group), note: p.note || '', preset: p })),
  ]
  return rows.filter((r) => matches(`${r.label} ${r.note} ${r.where}`)).slice(0, 40)
})
const runningMatches = computed(() => timers.value.filter((t) => matches(t.label)))

// --- making your own timer ---
const creating = ref(false)
const formError = ref('')
const nameBox = ref(null)
const QUICK = [
  { label: '1 min', text: '1m' },
  { label: '5 min', text: '5m' },
  { label: '30 min', text: '30m' },
  { label: '1 hour', text: '1h' },
  { label: '8 hours', text: '8h' },
]
// An error goes away as soon as the field is changed or cleared (typing, a common length, or emptying it).
watch([name, time], () => (formError.value = ''), { flush: 'sync' })
function openCreate() {
  formError.value = ''
  creating.value = true
  nextTick(() => nameBox.value?.focus())
}

// Changing the length of a recent timer: tap its length, type a new one (the same ways as a new timer), Enter to keep it, Escape to leave it.
const keyOf = (r) => `${r.label}|${r.seconds}`
const editing = ref('')
const editText = ref('')
const editError = ref('')
let editBox = null
const setEditBox = (el) => {
  editBox = el
}
watch(editText, () => (editError.value = ''), { flush: 'sync' })
function beginEdit(r) {
  editing.value = keyOf(r)
  editText.value = formatLength(r.seconds)
  editError.value = ''
  nextTick(() => {
    editBox?.focus()
    editBox?.select()
  })
}
function cancelEdit() {
  editing.value = ''
  editError.value = ''
}
function saveEdit(r) {
  const seconds = parseSeconds(editText.value)
  if (seconds == null) {
    editError.value = 'Try 5m 30s, 90s or 1h30.'
    return
  }
  updateRecent(r.label, r.seconds, seconds)
  cancelEdit()
}
// The type of preset shown, kept while the site is open.
const group = PRESET_GROUP
const presets = computed(() => TIMER_PRESETS.filter((p) => p.group === group.id))
const currentGroup = computed(() => TIMER_GROUPS.find((g) => g.id === group.id) || TIMER_GROUPS[0])
// The menu for the type of preset closes on a pick, a click anywhere else, or Escape.
const menu = ref(null)
const menuOpen = ref(false)
// It opens downward, or upward when the panel has no room below the button (the tool bar is under the list).
const up = ref(false)
function toggleMenu() {
  if (!menuOpen.value && menu.value) {
    const body = menu.value.closest('.qt-body')?.getBoundingClientRect()
    const r = menu.value.getBoundingClientRect()
    const need = 200
    const below = (body ? body.bottom : window.innerHeight) - r.bottom
    const above = r.top - (body ? body.top : 0)
    up.value = below < need && above > below
  }
  menuOpen.value = !menuOpen.value
}
function choose(id) {
  group.id = id
  menuOpen.value = false
}
const onOutside = (e) => {
  if (menu.value && !menu.value.contains(e.target)) menuOpen.value = false
}
watch(menuOpen, (isOpen) => {
  if (isOpen) document.addEventListener('pointerdown', onOutside, true)
  else document.removeEventListener('pointerdown', onOutside, true)
})
onBeforeUnmount(() => document.removeEventListener('pointerdown', onOutside, true))

const running = (id) => timers.value.some((t) => t.id === id && t.left > 0)
function start(t) {
  error.value = ''
  if (!startTimer(t)) error.value = `You can keep up to ${MAX_TIMERS} timers. Remove one first.`
  else showToast(`${t.label}: ${formatLength(t.seconds)}`)
}
function addCustom() {
  formError.value = ''
  const seconds = parseSeconds(time.value)
  if (seconds == null) {
    formError.value = 'Enter a time like 90, 45m, 5m 30s, 90s or 1h30 (up to a week).'
    return
  }
  const label = name.value || 'Timer'
  const id = `c-${Date.now().toString(36)}`
  if (!startTimer({ id, label, seconds })) {
    formError.value = `You can keep up to ${MAX_TIMERS} timers. Remove one first.`
    return
  }
  name.value = ''
  time.value = ''
  creating.value = false
  showToast(`${label}: ${formatLength(seconds)}`)
}

const clock = (d) => new Date(d).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
const readyAt = (t) => clock(t.endsAt)
function doneAgo(t) {
  void now.value
  const mins = Math.floor(-t.left / 60_000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  return `${Math.floor(mins / 60)} h ago`
}
</script>

<script>
import { reactive as qtReactive } from 'vue'
const PRESET_GROUP = qtReactive({ id: 'farming' })
</script>
