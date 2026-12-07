<template>
  <div ref="root" class="ssel" @keydown.esc.stop.prevent="close(true)">
    <button
      ref="trigger"
      type="button"
      class="ssel-btn"
      aria-haspopup="listbox"
      :aria-expanded="open"
      :aria-label="ariaLabel"
      @click="toggle"
      @keydown.down.prevent="openAndFocus"
    >
      <span class="ssel-label">{{ current?.label ?? placeholder }}</span>
      <small v-if="current?.hint != null" class="ssel-hint">{{ current.hint }}</small>
      <svg class="ssel-caret" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
    </button>
    <ul v-if="open" ref="menu" class="ssel-menu" :class="{ up, left: align === 'left' }" :style="{ maxHeight: `${room}px` }" role="listbox" :aria-label="ariaLabel" @keydown.down.prevent="move(1)" @keydown.up.prevent="move(-1)" @keydown.home.prevent="moveTo(0)" @keydown.end.prevent="moveTo(-1)">
      <li v-for="o in options" :key="o.value">
        <button type="button" role="option" class="ssel-opt" :class="{ on: o.value === modelValue }" :aria-selected="o.value === modelValue" @click="choose(o.value)">
          <span class="ssel-opt-label">{{ o.label }}</span>
          <small v-if="o.hint != null" class="ssel-hint">{{ o.hint }}</small>
          <span class="ssel-tick" aria-hidden="true">{{ o.value === modelValue ? '✓' : '' }}</span>
        </button>
      </li>
    </ul>
  </div>
</template>

<script setup>
import { placeMenu } from '@/utils/menuPlacement'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'

// The site's own dropdown, used instead of the browser's: a small pill that opens a list under it (or over it near the bottom of the screen).
// Arrow keys move through the list, Enter picks, Escape closes and gives the focus back. `options` are { value, label, hint? }; `hint` is a small
// muted note beside the label (a count, say).
const props = defineProps({
  modelValue: { type: [String, Number], default: '' },
  options: { type: Array, default: () => [] },
  ariaLabel: { type: String, default: '' },
  placeholder: { type: String, default: '' },
  // Which edge of the button the list lines up with.
  align: { type: String, default: 'right' },
})
const emit = defineEmits(['update:modelValue'])

const root = ref(null)
const trigger = ref(null)
const menu = ref(null)
const open = ref(false)
const up = ref(false)
const room = ref(320)
const current = computed(() => props.options.find((o) => o.value === props.modelValue) ?? null)

function place() {
  // Opens upward when there is not room below and more room above.
  const spot = placeMenu(root.value, Math.min(props.options.length * 40 + 12, 320))
  up.value = spot.up
  room.value = spot.room
}
function toggle() {
  if (!open.value) place()
  open.value = !open.value
}
async function openAndFocus() {
  if (!open.value) {
    place()
    open.value = true
  }
  await nextTick()
  focusOption()
}
const optionButtons = () => [...(menu.value?.querySelectorAll('button[role="option"]') || [])]
function focusOption() {
  const list = optionButtons()
  ;(list.find((b) => b.classList.contains('on')) || list[0])?.focus()
}
function moveTo(i) {
  const list = optionButtons()
  list.at(i)?.focus()
}
function move(step) {
  const list = optionButtons()
  const at = list.indexOf(document.activeElement)
  list[Math.min(list.length - 1, Math.max(0, at + step))]?.focus()
}
function close(refocus = false) {
  if (!open.value) return
  open.value = false
  if (refocus) trigger.value?.focus()
}
function choose(value) {
  if (value !== props.modelValue) emit('update:modelValue', value)
  close(true)
}

const onOutside = (e) => {
  if (root.value && !root.value.contains(e.target)) close()
}
watch(open, (isOpen) => {
  if (isOpen) document.addEventListener('pointerdown', onOutside, true)
  else document.removeEventListener('pointerdown', onOutside, true)
})
onBeforeUnmount(() => document.removeEventListener('pointerdown', onOutside, true))
</script>
