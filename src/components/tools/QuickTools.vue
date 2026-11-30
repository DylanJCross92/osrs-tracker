<template>
  <div class="qt" :class="{ 'is-open': open }">
    <!-- On a phone the panel is a sheet from the bottom, and a tap outside closes it -->
    <div v-if="open" class="qt-backdrop" aria-hidden="true" @click="close()" />

    <section v-if="open" id="qt-panel" ref="panel" class="qt-panel" role="dialog" aria-labelledby="qt-title" tabindex="-1" @keydown.esc.stop="closeAndFocus" @click="onPanelClick">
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
            <!-- With a timer running, the Timers icon shows how long until the soonest one -->
            <span v-if="t.id === 'timers' && nextTimer" class="qt-tab-time" :title="`${nextTimer.label}: ${shortLeft(nextTimer.left)} left`">{{ shortLeft(nextTimer.left) }}</span>
            <svg v-else viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path v-for="d in t.icon" :key="d" :d="d" /></svg>
            <span v-if="t.id === 'timers' && readyCount" class="qt-dot" :aria-label="`${readyCount} ready`" />
          </span>
          <span class="qt-tab-label">{{ t.label }}</span>
        </button>
      </div>
    </section>

    <!-- The first time anyone sees the tools: a small note pointing at the button -->
    <Transition name="qt-chip">
      <div v-if="announce" class="qt-announce" role="region" aria-label="New: Quick tools">
        <div class="qt-announce-body">
          <p class="qt-announce-title"><span class="qt-new">New</span> Quick tools</p>
          <p class="qt-announce-text">An XP table, combat level, prices, timers and more, on every page. Press <kbd>K</kbd> any time.</p>
          <div class="qt-announce-actions">
            <button type="button" class="btn btn-primary" @click="tryAnnounce">Try it</button>
            <button type="button" class="qt-text-btn" @click="dismissAnnounce">Got it</button>
          </div>
        </div>
        <button type="button" class="qt-announce-x" aria-label="Dismiss" @click="dismissAnnounce">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
      </div>
    </Transition>

    <!-- What the timers are doing, without opening anything: the next one counting down, or the one that is done -->
    <Transition name="qt-chip">
    <div v-if="showChip" class="qt-chipwrap" :class="{ ready: chip.ready }">
    <TimerTip v-if="timers.length > 1" :timers="timers" />
    <div class="qt-chip" :class="{ ready: chip.ready }" :role="chip.ready ? 'status' : null">
      <button class="qt-chip-main" type="button" :aria-label="chip.ready ? `${chip.label} is ready. Open the timers` : `${chip.label}, ${chip.left} left. Open the timers`" @click="show('timers', 'timer-chip')">
        <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M9 2h6" /></svg>
        <span class="qt-chip-text"><b>{{ chip.label }}</b><template v-if="chip.ready"> is ready</template><template v-else><i class="qt-chip-time">{{ chip.left }}</i></template></span>
        <small v-if="chip.more > 0" class="qt-chip-more">+{{ chip.more }}</small>
      </button>
      <button v-if="chip.ready" class="qt-chip-x" type="button" aria-label="Dismiss" @click="dismissReady">
        <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </div>
    </div>
    </Transition>

    <button ref="fab" class="qt-fab" :class="{ 'is-open': open, 'is-ringing': ringing, 'is-new': !!announce }" type="button" :aria-expanded="open" aria-controls="qt-panel" :aria-label="fabLabel" :title="fabTitle" @click="toggle('button')">
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 9-12h-7z" /></svg>
      <span class="qt-fab-label">Tools</span>
      <kbd class="qt-kbd" aria-hidden="true">K</kbd>
      <span v-if="readyCount && !open" class="qt-fab-dot" aria-hidden="true" />
      <!-- A timer that is a while off sits on the button, in line with the chip's stem, instead of taking room above it -->
      <span v-if="tucked" class="qt-fab-timer" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8" /><path d="M12 9v4l2.5 2M9 2h6" /></svg>
        <!-- Hovering the clock lists every running timer -->
        <TimerTip :timers="timers" />
      </span>
    </button>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useQuickTools } from '@/composables/useQuickTools'
import { lazyView } from '@/utils/lazyView'
import { rememberToolForReload, takeRememberedTool } from '@/utils/staleDeploy'
import QtSettings from './QtSettings.vue'
import TimerTip from './TimerTip.vue'
import { ANNOUNCE_ID, announceOpen, clockLeft, shortLeft } from '@/utils/quickTools'
import { KEYS } from '@/utils/accountData'
import { track } from '@/utils/analytics'

// Quick references that stay one tap away on every page (see docs in utils/quickTools.js). A small button in the bottom-left corner (the
// feedback button has the bottom-right) opens the panel, and so does the K key. Each tool is loaded only when it is first opened.
const VIEWS = {
  xp: lazyView(() => import('./QtXp.vue'), { beforeReload: () => rememberToolForReload('xp') }),
  combat: lazyView(() => import('./QtCombat.vue'), { beforeReload: () => rememberToolForReload('combat') }),
  prices: lazyView(() => import('./QtPrices.vue'), { beforeReload: () => rememberToolForReload('prices') }),
  quests: lazyView(() => import('./QtQuests.vue'), { beforeReload: () => rememberToolForReload('quests') }),
  timers: lazyView(() => import('./QtTimers.vue'), { beforeReload: () => rememberToolForReload('timers') }),
  players: lazyView(() => import('./QtPlayers.vue'), { beforeReload: () => rememberToolForReload('players') }),
  pinned: lazyView(() => import('./QtPinned.vue'), { beforeReload: () => rememberToolForReload('pinned') }),
}

const { open, tool, visibleTools, show, toggle, close, readyCount, readyTimers, nextTimer, timers } = useQuickTools()

// --- timers, shown beside the button ---
// A chip above the button: the timer that ends next, counting down, or (once one is done) which one is ready, until it is dismissed or the
// timers are opened. When one finishes, the button rings for a few seconds as well.
const dismissed = ref([])
const alerts = computed(() => readyTimers.value.filter((t) => !dismissed.value.includes(t.id)))
const chip = computed(() => {
  if (alerts.value.length) return { ready: true, label: alerts.value[0].label, more: alerts.value.length - 1 }
  const next = nextTimer.value
  return next ? { ready: false, label: next.label, left: clockLeft(next.left), more: timers.value.length - 1 } : null
})
// For ten seconds after a timer starts (or the page opens with one running) the chip shows. If the next timer is more than five minutes off it then
// folds into the button as a small clock; once one is within five minutes it comes back out and stays, and a finished one stays until dismissed.
const PEEK_MS = 10_000
const SOON_MS = 5 * 60_000
const peek = ref(false)
let peekTimer = null
function startPeek() {
  peek.value = true
  clearTimeout(peekTimer)
  peekTimer = setTimeout(() => (peek.value = false), PEEK_MS)
}
const timerKeys = computed(() => timers.value.map((t) => `${t.id}@${t.endsAt}`))
watch(timerKeys, (now, was) => {
  const had = new Set(was)
  if (now.some((k) => !had.has(k))) startPeek()
})
onMounted(() => timers.value.length && startPeek())
onBeforeUnmount(() => clearTimeout(peekTimer))
const soon = computed(() => !!nextTimer.value && nextTimer.value.left < SOON_MS)
const showChip = computed(() => !!chip.value && !open.value && (chip.value.ready || soon.value || peek.value))
const tucked = computed(() => !!nextTimer.value && !soon.value && !showChip.value && !open.value)
// While the clock is on the button, hovering it opens the list of timers, so the button itself carries no plain tooltip over it.
const fabTitle = computed(() => (tucked.value ? undefined : 'Quick tools (press K)'))
const fabLabel = computed(() => (tucked.value ? `Quick tools. ${nextTimer.value.label} has ${clockLeft(nextTimer.value.left)} left` : 'Quick tools'))
// --- the one-time note ---
// Remembered in the same synced set as other "seen" marks, so a signed-in account sees it once on any device, and a visitor once in this browser.
const readSeen = () => {
  try {
    return JSON.parse(localStorage.getItem(KEYS.dismissed) || '[]')
  } catch {
    return []
  }
}
const seenAnnounce = () => !Array.isArray(readSeen()) || readSeen().includes(ANNOUNCE_ID)
function markAnnounceSeen() {
  try {
    const list = readSeen()
    if (!Array.isArray(list) || list.includes(ANNOUNCE_ID)) return
    localStorage.setItem(KEYS.dismissed, JSON.stringify([...list, ANNOUNCE_ID].slice(-200)))
  } catch {
    /* storage unavailable: it may show again next visit, which is harmless */
  }
}
const announce = ref(false)
let announceTimer = null
onMounted(() => {
  if (!announceOpen() || seenAnnounce()) return
  // A moment after the page is up, so a signed-in account's saved marks have arrived first
  announceTimer = setTimeout(() => {
    if (open.value || seenAnnounce() || !announceOpen()) return
    announce.value = true
    markAnnounceSeen()
    track('quick_tools_announce', { action: 'shown' })
  }, 3500)
})
onBeforeUnmount(() => clearTimeout(announceTimer))
function dismissAnnounce() {
  announce.value = false
  track('quick_tools_announce', { action: 'dismissed' })
}
function tryAnnounce() {
  announce.value = false
  track('quick_tools_announce', { action: 'try' })
  show(null, 'announce')
}
watch(open, (isOpen) => isOpen && (announce.value = false))
const dismissReady = () => (dismissed.value = readyTimers.value.map((t) => t.id))
const ringing = ref(false)
let ringTimer = null
watch(
  () => readyTimers.value.length,
  (n, was) => {
    if (n <= was) return
    ringing.value = true
    clearTimeout(ringTimer)
    ringTimer = setTimeout(() => (ringing.value = false), 8000)
  },
)
onBeforeUnmount(() => clearTimeout(ringTimer))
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
  dismissReady()
  ringing.value = false
  await nextTick()
  panel.value?.focus({ preventScroll: true })
})

// Going to another page minimizes the panel, on any screen: a link followed from inside it closes it at once, and so does the page changing by
// any other way. (Only the path counts: the planner keeps rewriting its address bar as plans change, which must not close it.)
function onPanelClick(e) {
  const link = e.target?.closest?.('a[href]')
  if (link && link.getAttribute('target') !== '_blank') close()
}
watch(() => route.path, () => close())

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
onMounted(() => {
  document.addEventListener('keydown', onKey)
  // The page reloaded itself to get a new version while a tool was being opened: it opens again.
  const again = takeRememberedTool()
  if (again) show(again, 'update')
})
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
</script>
