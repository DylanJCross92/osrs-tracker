<template>
  <header class="app-topbar">
    <div class="app-topbar-inner">
      <RouterLink :to="HOME.to" class="app-logo" @click="close()">
        <img :src="LOGO" alt="TickGains" class="app-logo-img" />
      </RouterLink>
      <NavSearch />
      <nav class="app-nav" aria-label="Main">
        <RouterLink :to="HOME.to" class="app-nav-link" :class="{ 'is-active': at === HOME.id }" @click="close()">{{ HOME.name }}</RouterLink>
        <!-- The name goes straight to the page. Resting the mouse on it, or pressing the arrow, drops down the rest of the section. -->
        <div v-for="m in MENUS" :key="m.id" class="nv-item" :class="{ 'is-open': open === m.id }" :data-item="m.id" @pointerenter="hoverIn($event, m.id)" @pointermove="hoverMove($event, m.id)" @pointerleave="hoverOut">
          <RouterLink :to="m.to" class="app-nav-link" :class="{ 'is-active': at === m.id }" @click="close()">{{ m.name }}</RouterLink>
          <button type="button" class="nv-caret" :data-menu="m.id" :aria-expanded="open === m.id" :aria-label="`${m.name} menu`" @click="toggle(m.id)">
            <svg viewBox="0 0 12 12" width="11" height="11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 4.5L6 8l3.5-3.5" /></svg>
          </button>
          <NavPanel v-if="open === m.id" :menu="m" :fact="fact(m.id)" @pick="pick" />
        </div>
      </nav>
      <AccountMenu />
    </div>
  </header>

  <div v-if="open" class="nv-shade" aria-hidden="true" @click="close()" />
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import AccountMenu from '@/components/AccountMenu.vue'
import NavSearch from '@/components/NavSearch.vue'
import NavPanel from '@/components/nav/NavPanel.vue'
import { HOME, MENUS, sectionOf } from '@/components/nav/navMenus'
import { useNavFacts } from '@/composables/useNavFacts'
import { useViewerLine } from '@/composables/useViewerLine'
import { track } from '@/utils/analytics'

// Bound rather than written into the template, so it is served from public/ as it is and not imported.
const LOGO = '/logo.svg?v=2'
// Hover intent: a mouse has to come to rest on a tab for this long before its dropdown opens, so one only passing over opens nothing.
// With a dropdown already open, moving to the next tab asks for less. Away this long, it closes.
const OPEN_MS = 350
const SWITCH_MS = 180
const CLOSE_MS = 300
// Movement within this many pixels still counts as resting.
const STILL_PX = 6

const route = useRoute()
const { name, line } = useViewerLine()
const { load, fact } = useNavFacts(name, line)

const at = computed(() => sectionOf(route?.name))
const open = ref('')
// Opened with the arrow, a dropdown stays until it is dismissed; opened by hovering, it follows the mouse.
let pinned = false
let timer = 0
// The tab a mouse is on and waiting to open, with where it was when the wait began.
let waiting = null

function show(id, pin) {
  waiting = null
  open.value = id
  pinned = pin
  load(id)
}
function close() {
  clearTimeout(timer)
  waiting = null
  open.value = ''
  pinned = false
}
function toggle(id) {
  clearTimeout(timer)
  waiting = null
  if (open.value === id && pinned) return close()
  show(id, true)
  track('nav_open', { menu: id })
}
// Touch and pen have no hover: there the name goes to the page and the arrow opens the dropdown.
function wait(e, id) {
  clearTimeout(timer)
  waiting = { id, x: e.clientX || 0, y: e.clientY || 0 }
  timer = setTimeout(() => show(id, false), open.value ? SWITCH_MS : OPEN_MS)
}
function hoverIn(e, id) {
  if (e.pointerType !== 'mouse') return
  if (open.value !== id) return wait(e, id)
  clearTimeout(timer)
  waiting = null
}
// Still on the move: the wait starts again. After a click there is nothing waiting, so a twitch of the mouse opens nothing.
function hoverMove(e, id) {
  if (e.pointerType !== 'mouse' || waiting?.id !== id) return
  if (Math.hypot((e.clientX || 0) - waiting.x, (e.clientY || 0) - waiting.y) > STILL_PX) wait(e, id)
}
function hoverOut(e) {
  if (e.pointerType !== 'mouse') return
  clearTimeout(timer)
  waiting = null
  if (!pinned) timer = setTimeout(close, CLOSE_MS)
}
function pick(label) {
  track('nav_pick', { menu: open.value, label })
  close()
}
watch(() => route?.fullPath, close)

// A press or focus anywhere else puts the dropdown away. The dimmed page behind it closes on the click instead, so that same click
// cannot also land on whatever is underneath.
function outside(e) {
  if (open.value && !(e.target instanceof Element && e.target.closest('.nv-item.is-open, .nv-shade'))) close()
}
async function onKey(e) {
  if (e.key !== 'Escape' || !open.value) return
  const id = open.value
  close()
  await nextTick()
  document.querySelector(`[data-menu="${id}"]`)?.focus()
}

onMounted(() => {
  document.addEventListener('pointerdown', outside)
  document.addEventListener('focusin', outside)
  document.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  clearTimeout(timer)
  document.removeEventListener('pointerdown', outside)
  document.removeEventListener('focusin', outside)
  document.removeEventListener('keydown', onKey)
})
</script>
