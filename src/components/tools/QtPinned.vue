<template>
  <div class="qtn">
    <button v-if="canPin" type="button" class="btn btn-ghost qt-pin-this" :disabled="pinned" @click="pinThis">
      {{ pinned ? 'This page is pinned' : 'Pin this page' }}
    </button>
    <p v-if="full" class="qt-hint is-bad" role="status">You can pin up to {{ MAX_PINS }} pages. Remove one to add another.</p>

    <section class="qt-sec">
      <header class="qt-sec-head"><h3>Your pinned pages</h3><span v-if="pins.length" class="qt-count">{{ pins.length }}</span></header>
      <ul v-if="pins.length" class="qt-people qt-pins" aria-label="Pinned pages">
        <li v-for="p in pins" :key="p.path">
          <RouterLink :to="p.path"><b>{{ p.label }}</b><small>{{ p.path }}</small></RouterLink>
          <button type="button" class="qt-x qt-small" :aria-label="`Unpin ${p.label}`" @click="removePin(p.path)">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </li>
      </ul>
      <p v-else class="qt-hint">Nothing pinned yet. Open a page you come back to, then pin it here, such as your plan, a skill calculator or a player.</p>
    </section>

    <section v-if="suggestions.length" class="qt-sec">
      <header class="qt-sec-head"><h3>Good to pin</h3></header>
      <ul class="qt-presets">
        <li v-for="s in suggestions" :key="s.path">
          <span><b>{{ s.label }}</b></span>
          <button type="button" class="btn btn-ghost" @click="add(s.path, s.label)">Pin</button>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup>
import { plainTitle } from '@/utils/titleCount'
import '@/assets/css/tools-qt-pinned.css'
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useQuickTools } from '@/composables/useQuickTools'
import { useToast } from '@/composables/useToast'
import { MAX_PINS, pinLabel } from '@/utils/quickTools'

// Pinned: shortcuts to the pages someone uses most. "Pin this page" saves the page they are on; it is kept in the browser and, when signed
// in, in the account.
const route = useRoute()
const { pins, isPinned, addPin, removePin } = useQuickTools()
const { showToast } = useToast()

const path = computed(() => route.fullPath)
const canPin = computed(() => path.value.length <= 200)
const pinned = computed(() => isPinned(path.value))
const full = computed(() => pins.value.length >= MAX_PINS)

function add(p, label) {
  if (!addPin(p, label)) showToast(pins.value.length >= MAX_PINS ? 'Your pinned list is full.' : 'Could not pin that page.')
}
function pinThis() {
  const label = pinLabel(plainTitle(), path.value)
  if (addPin(path.value, label)) showToast(`Pinned ${label}`)
  else showToast(pins.value.length >= MAX_PINS ? 'Your pinned list is full.' : 'Could not pin that page.')
}

// A few places worth pinning, until the list has them.
const IDEAS = [
  { path: '/planner', label: 'Account Planner' },
  { path: '/quests', label: 'Quest and diary tracker' },
  { path: '/osrs-xp-table', label: 'OSRS XP table' },
  { path: '/items', label: 'Grand Exchange prices' },
  { path: '/leaderboard', label: 'Leaderboard' },
]
const suggestions = computed(() => IDEAS.filter((i) => !isPinned(i.path)).slice(0, 4))
</script>
