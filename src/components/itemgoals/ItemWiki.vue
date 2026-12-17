<template>
  <!-- Around an item's name (or picture) wherever it is shown: hovering says what the item is. What it wraps keeps its own click (the item's goal
       here); the small arrow after a name is the way to the item's OSRS Wiki page, in a new tab. -->
  <span ref="root" class="iw" :class="{ 'iw-pic': picture }" data-own-tip @pointerenter="onEnter" @pointerleave="leave" @focusin="onFocus" @focusout="leave" @keydown.esc="close">
    <slot />
    <a v-if="!picture" class="iw-wiki" :href="url" target="_blank" rel="noopener" :aria-label="`${name} on the OSRS Wiki (opens in a new tab)`" :aria-describedby="open ? id : undefined" @click.stop>
      <svg class="iw-out" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" /></svg>
    </a>
    <Teleport to="body">
      <div v-if="open && info" :id="id" ref="card" class="iw-card" role="tooltip" data-own-tip :style="{ left: `${pos.left}px`, top: `${pos.top}px` }" @pointerenter="keep" @pointerleave="leave">
        <b>{{ name }}</b>
        <p>{{ info.text }}</p>
        <a :href="url" target="_blank" rel="noopener" @click.stop="close">Read more on the OSRS Wiki <span aria-hidden="true">↗</span></a>
        <small>Text from the OSRS Wiki, CC BY-NC-SA 3.0</small>
      </div>
    </Teleport>
  </span>
</template>

<script>
// One card at a time on the whole page.
let closeOther = null
let count = 0
</script>

<script setup>
import '@/assets/css/item-wiki.css'
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { ITEM_WIKI } from '@/data/itemWiki.generated'
import { itemWikiUrl } from '@/utils/itemWiki'
import { tooltipPosition } from '@/utils/tooltipPosition'

const props = defineProps({
  item: { type: Object, required: true },
  // Around the item's picture: the pointer gets the same card, without a second wiki link (it is beside the name).
  picture: { type: Boolean, default: false },
})

const OPEN_AFTER = 250
// Long enough to move the pointer from the name into the card.
const CLOSE_AFTER = 220
const id = `item-wiki-${++count}`
const root = ref(null)
const card = ref(null)
const open = ref(false)
const pos = ref({ left: 0, top: 0 })
let timer = 0

const info = computed(() => ITEM_WIKI[props.item.id])
const name = computed(() => props.item.name.replace(/ \((uncharged|full)\)/, ''))
const url = computed(() => itemWikiUrl(props.item))

async function show() {
  if (!info.value) return
  closeOther?.()
  closeOther = close
  open.value = true
  window.addEventListener('scroll', close, { capture: true, passive: true })
  await nextTick()
  if (!card.value || !root.value) return
  const p = tooltipPosition(root.value.getBoundingClientRect(), { width: card.value.offsetWidth, height: card.value.offsetHeight }, { width: window.innerWidth, height: window.innerHeight })
  pos.value = { left: p.left, top: p.top }
}
function close() {
  clearTimeout(timer)
  if (closeOther === close) closeOther = null
  open.value = false
  window.removeEventListener('scroll', close, { capture: true })
}
const keep = () => clearTimeout(timer)
function onEnter(e) {
  // A tap does what it is on; the card is for a pointer.
  if (e.pointerType === 'touch') return
  keep()
  if (!open.value) timer = window.setTimeout(show, OPEN_AFTER)
}
function onFocus(e) {
  if (e.target instanceof Element && e.target.matches(':focus-visible')) show()
}
function leave() {
  clearTimeout(timer)
  timer = window.setTimeout(close, CLOSE_AFTER)
}
onBeforeUnmount(close)
</script>
