<template>
  <span ref="root" data-own-tip class="rm-range rlt" :class="{ 'is-open': open }" tabindex="0" role="button" :aria-expanded="open" aria-label="When the xp an hour goes up in this step" @mouseenter="show" @mouseleave="open = false" @focus="show" @blur="open = false" @click.stop="toggle" @keydown.esc="open = false">
    <slot />
    <span ref="bubble" class="rqt-bubble rlt-bubble" :style="place" role="tooltip">
      <b>XP an hour goes up as you level</b>
      <ul>
        <li v-for="r in rows" :key="r.level">
          <span class="rlt-lv">Level {{ r.level }}</span>
          <span class="rlt-rate">{{ shortRate(r.rate) }} xp/h</span>
          <small class="rlt-when">{{ r.when }}</small>
        </li>
      </ul>
      <small class="rqt-hint">The time is how long into this step you get there, at the rate before it.</small>
    </span>
  </span>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import { hoursForXp, rateAt, rateSteps, shortRate } from '@/utils/methodRates'
import { formatHours, xpAtLevel } from '@/utils/planner'

// The rate chip on a route step, with a note that opens on hover, focus or tap: each level inside the step where the method pays more, the new
// rate, and how many hours into the step you get there. The chip itself looks as it always did.
const props = defineProps({
  method: { type: Object, required: true },
  startLevel: { type: Number, required: true },
  endLevel: { type: Number, required: true },
})

const rows = computed(() => {
  const m = props.method
  const from = Math.max(props.startLevel, m.minLevel)
  const fromXp = xpAtLevel(from)
  const out = [{ level: from, rate: rateAt(m, from), when: 'start' }]
  for (const s of rateSteps(m)) {
    if (s.level <= from || s.level >= props.endLevel) continue
    const h = hoursForXp(m, fromXp, xpAtLevel(s.level))
    out.push({ level: s.level, rate: s.rate, when: h ? `after ${formatHours(h)}` : '' })
  }
  return out
})

// Placed against the window, like the requirement note, so a scrolling list or a modal never cuts it off.
const root = ref(null)
const bubble = ref(null)
const open = ref(false)
const place = ref({})
async function show() {
  open.value = true
  place.value = { visibility: 'hidden' }
  await nextTick()
  const r = root.value?.getBoundingClientRect()
  const b = bubble.value?.getBoundingClientRect()
  if (!r || !b) return
  const room = window.innerHeight - r.bottom
  const up = room < b.height + 16 && r.top > b.height + 16
  const left = Math.min(Math.max(8, r.left), window.innerWidth - b.width - 8)
  place.value = up ? { left: `${left}px`, bottom: `${window.innerHeight - r.top + 8}px`, top: 'auto' } : { left: `${left}px`, top: `${r.bottom + 8}px` }
}
function toggle() {
  if (open.value) open.value = false
  else show()
}
</script>
