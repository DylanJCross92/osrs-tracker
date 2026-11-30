<template>
  <div class="qt" :class="{ 'is-open': open }">
    <!-- On a phone the panel is a sheet from the bottom, and a tap outside closes it -->
    <div v-if="open" class="qt-backdrop" aria-hidden="true" @click="close()" />

    <section v-if="open" id="qt-panel" ref="panel" class="qt-panel" role="dialog" aria-labelledby="qt-title" tabindex="-1" @keydown.esc.stop="closeAndFocus">
      <header class="qt-head">
        <h2 id="qt-title">{{ settings ? 'Tool settings' : 'Quick tools' }}</h2>
        <span class="qt-head-actions">
          <button class="qt-x" :class="{ on: settings }" type="button" :aria-pressed="settings" :aria-label="settings ? 'Back to the tools' : 'Choose and reorder the tools'" :title="settings ? 'Back to the tools' : 'Settings'" @click="settings = !settings">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 00.3 1.9l.1.1a2 2 0 11-2.8 2.8l-.1-.1a1.7 1.7 0 00-1.9-.3 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1a1.7 1.7 0 00-1.1-1.5 1.7 1.7 0 00-1.9.3l-.1.1a2 2 0 11-2.8-2.8l.1-.1a1.7 1.7 0 00.3-1.9 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1a1.7 1.7 0 001.5-1.1 1.7 1.7 0 00-.3-1.9l-.1-.1a2 2 0 112.8-2.8l.1.1a1.7 1.7 0 001.9.3h0a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.9-.3l.1-.1a2 2 0 112.8 2.8l-.1.1a1.7 1.7 0 00-.3 1.9v0a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" /></svg>
          </button>
          <button class="qt-x" type="button" aria-label="Close quick tools" @click="closeAndFocus">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </span>
      </header>

      <!-- The tool in use. The panel keeps one size, so nothing below it moves when the tool changes. -->
      <div id="qt-view" class="qt-body" role="tabpanel" :aria-labelledby="settings ? undefined : `qt-tab-${tool}`">
        <QtSettings v-if="settings" />
        <component :is="VIEWS[tool]" v-else :key="tool" />
      </div>

      <!-- The tools, always in the same place at the bottom -->
      <div class="qt-tools" role="tablist" aria-label="Tools">
        <button v-for="t in visibleTools" :id="`qt-tab-${t.id}`" :key="t.id" type="button" role="tab" class="qt-tab" :class="{ on: !settings && tool === t.id }" :aria-selected="!settings && tool === t.id" aria-controls="qt-view" @click="pickTool(t.id)">
          <span class="qt-tab-ico">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path v-for="d in t.icon" :key="d" :d="d" /></svg>
            <span v-if="t.id === 'timers' && readyCount" class="qt-dot" :aria-label="`${readyCount} ready`" />
          </span>
          <span class="qt-tab-label">{{ t.label }}</span>
        </button>
      </div>
    </section>

    <button ref="fab" class="qt-fab" :class="{ 'is-open': open }" type="button" :aria-expanded="open" aria-controls="qt-panel" aria-label="Quick tools" title="Quick tools (press K)" @click="toggle('button')">
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 9-12h-7z" /></svg>
      <span class="qt-fab-label">Tools</span>
      <kbd class="qt-kbd" aria-hidden="true">K</kbd>
      <span v-if="readyCount && !open" class="qt-fab-dot" aria-hidden="true" />
    </button>
  </div>
</template>

<script setup>
import { defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useQuickTools } from '@/composables/useQuickTools'
import QtSettings from './QtSettings.vue'

// Quick references that stay one tap away on every page (see docs in utils/quickTools.js). A small button in the bottom-left corner (the
// feedback button has the bottom-right) opens the panel, and so does the K key. Each tool is loaded only when it is first opened.
const VIEWS = {
  xp: defineAsyncComponent(() => import('./QtXp.vue')),
  combat: defineAsyncComponent(() => import('./QtCombat.vue')),
  prices: defineAsyncComponent(() => import('./QtPrices.vue')),
  quests: defineAsyncComponent(() => import('./QtQuests.vue')),
  timers: defineAsyncComponent(() => import('./QtTimers.vue')),
  players: defineAsyncComponent(() => import('./QtPlayers.vue')),
  pinned: defineAsyncComponent(() => import('./QtPinned.vue')),
}

const { open, tool, visibleTools, toggle, close, readyCount } = useQuickTools()
// The settings view replaces the tool until a tool is picked again.
const settings = ref(false)
function pickTool(id) {
  settings.value = false
  tool.value = id
}
const panel = ref(null)
const fab = ref(null)
const route = useRoute()

function closeAndFocus() {
  close()
  nextTick(() => fab.value?.focus())
}

// Focus moves into the panel when it opens, so the keyboard carries on there.
watch(open, async (isOpen) => {
  if (!isOpen) return void (settings.value = false)
  await nextTick()
  panel.value?.focus({ preventScroll: true })
})

// On a phone the sheet covers the page, so following a link from it (or the page changing) closes it.
const isPhone = () => typeof window !== 'undefined' && !!window.matchMedia?.('(max-width: 620px)')?.matches
watch(() => route.fullPath, () => isPhone() && close())

const typing = (el) => !!el && (['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName) || el.isContentEditable)
function onKey(e) {
  if (e.altKey || e.shiftKey) return
  if (e.key !== 'k' && e.key !== 'K') return
  // Ctrl or Cmd + K works from anywhere; a bare K only when nothing is being typed.
  if (e.ctrlKey || e.metaKey) {
    e.preventDefault()
    toggle('shortcut')
  } else if (!typing(e.target)) {
    e.preventDefault()
    toggle('shortcut')
  }
}
onMounted(() => document.addEventListener('keydown', onKey))
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
</script>
