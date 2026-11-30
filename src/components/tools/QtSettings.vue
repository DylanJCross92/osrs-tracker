<template>
  <div class="qts">
    <section class="qt-sec">
      <header class="qt-sec-head"><h3>Tools on the bar</h3></header>
      <p class="qt-hint">Choose which tools show on the bar, and put them in the order you like: drag a tool by its handle, or use the arrows. Your choice is saved.</p>
    <ul ref="list" class="qts-list" :class="{ 'is-dragging': !!drag }" aria-label="Tools">
      <li v-for="(t, i) in toolList" :key="t.id" :class="{ dragging: drag?.id === t.id }" :style="rowStyle(i, t.id)">
        <button type="button" class="qts-grip" :aria-label="`Drag ${t.label} to reorder`" title="Drag to reorder" @pointerdown="start($event, t.id, i)" @keydown.up.prevent="moveTool(t.id, -1)" @keydown.down.prevent="moveTool(t.id, 1)">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><circle cx="9" cy="6" r="1.6" /><circle cx="15" cy="6" r="1.6" /><circle cx="9" cy="12" r="1.6" /><circle cx="15" cy="12" r="1.6" /><circle cx="9" cy="18" r="1.6" /><circle cx="15" cy="18" r="1.6" /></svg>
        </button>
        <label class="qts-check">
          <input type="checkbox" :checked="isShown(t.id)" :disabled="isShown(t.id) && visibleTools.length <= 1" :aria-label="`Show ${t.label}`" @change="setShown(t.id, $event.target.checked)" />
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path v-for="d in t.icon" :key="d" :d="d" /></svg>
          <span>{{ t.label }}</span>
        </label>
        <span class="qts-move">
          <button type="button" class="qt-x qt-small" :disabled="i === 0" :aria-label="`Move ${t.label} up`" @click="moveTool(t.id, -1)">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6" /></svg>
          </button>
          <button type="button" class="qt-x qt-small" :disabled="i === toolList.length - 1" :aria-label="`Move ${t.label} down`" @click="moveTool(t.id, 1)">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
          </button>
        </span>
      </li>
    </ul>
    </section>

    <section class="qt-sec">
      <header class="qt-sec-head"><h3>Reset</h3></header>
      <button type="button" class="qt-text-btn" @click="resetTools">Reset to the default tools and order</button>
    </section>
  </div>
</template>

<script setup>
import { onBeforeUnmount, ref } from 'vue'
import { useQuickTools } from '@/composables/useQuickTools'
import { dropIndex } from '@/utils/quickTools'

// Settings for the panel: which tools show and in what order (kept in the browser and, when signed in, the account). A tool is dragged by its
// handle with a mouse, a finger or a pen (pointer events, so touch works too); the arrows and the handle's arrow keys do the same without one.
const { toolList, visibleTools, isShown, setShown, moveTool, moveToIndex, resetTools } = useQuickTools()
const list = ref(null)

// The tool being dragged: where it started, how far the pointer has moved, and how tall a row is (every row is the same height).
const drag = ref(null)
function start(e, id, index) {
  if (e.button != null && e.button !== 0) return
  e.preventDefault()
  const row = list.value?.querySelector('li')
  drag.value = { id, from: index, startY: e.clientY, offset: 0, height: row?.getBoundingClientRect().height || 40 }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', end)
  window.addEventListener('pointercancel', cancel)
  window.addEventListener('keydown', onKey, true)
}
function move(e) {
  if (drag.value) drag.value.offset = e.clientY - drag.value.startY
}
function stop() {
  window.removeEventListener('pointermove', move)
  window.removeEventListener('pointerup', end)
  window.removeEventListener('pointercancel', cancel)
  window.removeEventListener('keydown', onKey, true)
  drag.value = null
}
function end() {
  const d = drag.value
  if (!d) return
  const to = dropIndex({ count: toolList.value.length, height: d.height, from: d.from, offset: d.offset })
  stop()
  if (to !== d.from) moveToIndex(d.id, to)
}
const cancel = () => stop()
// Escape while dragging puts the tool back (and does not close the panel: this listener runs first, in the capture phase).
function onKey(e) {
  if (e.key === 'Escape') {
    e.stopPropagation()
    stop()
  }
}
onBeforeUnmount(stop)

// While dragging, the tool follows the pointer and the ones it passes make room.
function rowStyle(i, id) {
  const d = drag.value
  if (!d) return null
  if (id === d.id) return { transform: `translateY(${d.offset}px)` }
  const to = dropIndex({ count: toolList.value.length, height: d.height, from: d.from, offset: d.offset })
  if (d.from < to && i > d.from && i <= to) return { transform: `translateY(${-d.height}px)` }
  if (d.from > to && i >= to && i < d.from) return { transform: `translateY(${d.height}px)` }
  return null
}
</script>
