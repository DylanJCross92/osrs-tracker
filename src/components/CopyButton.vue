<template>
  <button type="button" class="copy-btn" :class="{ 'is-done': done }" :disabled="disabled || (busy && !!busyLabel)" @click="run">
    <!-- No box of its own, so an idle copy button lays out exactly like any other button -->
    <span class="cb-body"><template v-if="busy && busyLabel">{{ busyLabel }}</template><slot v-else /></span>
    <template v-if="done">
      <span :key="`d${done}`" class="cb-done"><DoneTick /><b>{{ doneLabel }}</b></span>
      <span :key="`s${done}`" class="cb-burst" aria-hidden="true"><i v-for="(s, i) in SPARKS" :key="i" :style="s" /></span>
    </template>
  </button>
</template>

<script setup>
import { onBeforeUnmount, ref } from 'vue'
import DoneTick from '@/components/DoneTick.vue'

// Every "Copy" (and "Download") button on the site: once the thing is on the clipboard the button fills green, a tick draws itself and a few
// sparks fly off its edges, then it goes back to normal. `action` does the work and answers true only when it succeeded, so a refused copy
// never celebrates. It is called straight from the click, which browsers require for the clipboard.
const props = defineProps({
  action: { type: Function, required: true },
  doneLabel: { type: String, default: 'Copied!' },
  // Shown (with the button disabled) while a slow action runs. Leave empty for instant copies, so nothing flickers.
  busyLabel: { type: String, default: '' },
  disabled: { type: Boolean, default: false },
})

// Where each spark starts on the button's edge, and which way it flies.
const SPARKS = [
  [8, 0, -14, -16], [34, 0, -4, -21], [66, 0, 6, -19], [92, 0, 16, -14],
  [8, 100, -16, 13], [36, 100, -5, 19], [64, 100, 5, 20], [92, 100, 14, 15],
  [0, 50, -21, -2], [100, 50, 21, 2],
].map(([x, y, dx, dy]) => ({ left: `${x}%`, top: `${y}%`, '--dx': `${dx}px`, '--dy': `${dy}px` }))

const HOLD_MS = 1800
const busy = ref(false)
// 0 when idle; otherwise it counts the successes, so pressing again replays the animation.
const done = ref(0)
let count = 0
let timer

async function run() {
  if (busy.value) return
  clearTimeout(timer)
  done.value = 0
  busy.value = true
  let ok = false
  try {
    ok = await props.action()
  } finally {
    busy.value = false
  }
  if (!ok) return
  done.value = ++count
  timer = setTimeout(() => (done.value = 0), HOLD_MS)
}
onBeforeUnmount(() => clearTimeout(timer))
</script>
