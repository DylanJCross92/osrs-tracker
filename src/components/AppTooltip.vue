<template>
  <div v-show="text" ref="el" class="app-tip" :class="{ 'is-below': below }" :style="{ left: `${pos.left}px`, top: `${pos.top}px` }" role="tooltip" aria-hidden="true">{{ text }}</div>
</template>

<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { tooltipPosition } from '@/utils/tooltipPosition'

// The site's one tooltip. Anything with a `title` gets it instead of the browser's own plain box: on hover (after a short pause) or keyboard focus, the title
// is lifted off the element while the tip shows (so the browser never draws its own) and put back when it goes. Touch devices have no hover, so nothing shows there.
// Something that opens its own note (marked data-own-tip) hides the tip of whatever it sits in, so two are never on screen at once.
const text = ref('')
const below = ref(false)
const pos = ref({ left: 0, top: 0 })
const el = ref(null)
let current = null
let saved = ''
let timer = 0

function release() {
  clearTimeout(timer)
  if (current && saved && !current.hasAttribute('title')) current.setAttribute('title', saved)
  current = null
  saved = ''
  text.value = ''
}

async function show(target) {
  text.value = saved.trim()
  await nextTick()
  if (current !== target || !el.value) return
  const r = target.getBoundingClientRect()
  const p = tooltipPosition(r, { width: el.value.offsetWidth, height: el.value.offsetHeight }, { width: window.innerWidth, height: window.innerHeight })
  pos.value = { left: p.left, top: p.top }
  below.value = p.below
}

function start(target, delay) {
  if (target === current) return
  release()
  current = target
  // The title comes off straight away so the browser's own tip never gets its turn; ours shows after the pause.
  const value = target.getAttribute('title')
  if (!value || !value.trim()) {
    current = null
    return
  }
  saved = value
  target.removeAttribute('title')
  timer = window.setTimeout(() => show(target), delay)
}

// The nearest thing with something to say: an element with a title, or one with its own note.
const nearest = (node) => (node instanceof Element ? node.closest('[title], [data-own-tip]') : null)
const hasOwnNote = (node) => !!nearest(node)?.matches('[data-own-tip]:not([title])')
// A player's picture or name is the player card's, which shows their numbers: no title tip with it, not its own and not the one of the row it sits in.
// A badge or button inside the player's link keeps its own.
const PLAYER = '[data-player], a[href^="/player/"]'
const find = (node) => {
  const t = nearest(node)
  if (!(t instanceof HTMLElement) || !t.hasAttribute('title')) return null
  const player = node instanceof Element ? node.closest(PLAYER) : null
  return player && !(t !== player && player.contains(t)) ? null : t
}
const onOver = (e) => {
  if (e.pointerType === 'touch') return
  if (hasOwnNote(e.target)) return release()
  const t = find(e.target)
  if (t) start(t, 250)
  else if (current && (!current.contains(e.target) || (e.target instanceof Element && e.target.closest(PLAYER)))) release()
}
const onOut = (e) => {
  if (current && !current.contains(e.relatedTarget)) release()
}
const onFocus = (e) => {
  // Keyboard focus only: a tap on a phone focuses the element too, and the tip would then show on top of whatever the tap opened.
  if (e.target instanceof Element && !e.target.matches(':focus-visible')) return
  if (hasOwnNote(e.target)) return release()
  const t = find(e.target)
  if (t) start(t, 0)
}
const onKey = (e) => {
  if (e.key === 'Escape') release()
}

onMounted(() => {
  document.addEventListener('mouseover', onOver)
  document.addEventListener('mouseout', onOut)
  document.addEventListener('focusin', onFocus)
  document.addEventListener('focusout', release)
  document.addEventListener('mousedown', release)
  document.addEventListener('keydown', onKey)
  window.addEventListener('scroll', release, true)
})
onBeforeUnmount(() => {
  release()
  document.removeEventListener('mouseover', onOver)
  document.removeEventListener('mouseout', onOut)
  document.removeEventListener('focusin', onFocus)
  document.removeEventListener('focusout', release)
  document.removeEventListener('mousedown', release)
  document.removeEventListener('keydown', onKey)
  window.removeEventListener('scroll', release, true)
})
</script>
