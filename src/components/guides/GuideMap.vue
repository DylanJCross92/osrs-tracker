<template>
  <div
    ref="el"
    class="gd-map"
    :class="{ 'is-dragging': drag }"
    :style="{ aspectRatio: `${base.w} / ${base.h}` }"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="up"
    @pointercancel="up"
  >
    <svg class="gd-map-svg" :viewBox="`${view.x} ${view.y} ${view.w} ${view.h}`" aria-hidden="true" focusable="false">
      <image :href="IMAGE.src" x="0" y="0" :width="MAP.width" :height="MAP.height" class="gd-land" preserveAspectRatio="none" />
      <polyline v-if="line" :points="line" class="gd-route" vector-effect="non-scaling-stroke" />
    </svg>
    <button
      v-for="v in shown"
      :key="v.spot.id"
      type="button"
      class="gd-pin"
      :class="[`is-${v.state}`, { 'is-on': v.spot.id === selected, 'is-best': isBest(v.spot.id), 'has-step': stepOf(v.spot.id), 'is-off': dimOthers && !stepOf(v.spot.id) && v.spot.id !== selected }]"
      :style="{ left: pct(v.spot, 0), top: pct(v.spot, 1), ...(v.spot.accent ? { '--pin': v.spot.accent } : {}) }"
      :title="`${v.spot.name}: ${STATE_TEXT[v.state]}`"
      :aria-label="`${v.spot.name}, ${STATE_TEXT[v.state]}`"
      :aria-pressed="v.spot.id === selected"
      @click="pinClick(v.spot.id)"
    >
      <span class="gd-pin-dot" aria-hidden="true">{{ stepOf(v.spot.id) || '' }}</span>
      <span v-if="v.spot.id === selected || isBest(v.spot.id)" class="gd-pin-name" aria-hidden="true">{{ v.spot.name }}</span>
    </button>
    <div class="gd-map-tools" role="group" aria-label="Map controls" @pointerdown.stop>
      <button type="button" aria-label="Zoom in" title="Zoom in" @click="zoomBy(0.6)">+</button>
      <button type="button" aria-label="Zoom out" title="Zoom out" @click="zoomBy(1 / 0.6)">&minus;</button>
      <button v-if="custom" type="button" class="gd-map-reset" title="Back to where the map was" @click="custom = null">Reset</button>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { IMAGE, MAP, VIEWS, inView, project } from '@/data/guides/baseMap'

// The map: the game's own world map, a pin for every spot (a real button, so it can be tabbed to, tapped and given the site's tooltip) and the route as a
// dashed line through its numbered stops. Pins the player can use are solid, ones they cannot are hollow.
const props = defineProps({
  views: { type: Array, required: true },
  stops: { type: Array, default: () => [] },
  selected: { type: String, default: '' },
  bestId: { type: String, default: '' },
  // More than one best pin (the whole-world map has one for each skill).
  bestIds: { type: Array, default: () => [] },
  focus: { type: String, default: 'all' },
  // Pins that are not a step of the plan fade back, so the steps stand out.
  dimOthers: { type: Boolean, default: false },
  drawLine: { type: Boolean, default: true },
})
const emit = defineEmits(['select'])

const isBest = (id) => id === props.bestId || props.bestIds.includes(id)
const STATE_TEXT = { open: 'you can use this', unconfirmed: 'check what it needs', locked: 'not open to you yet' }
// 'spot' is a close-up on the picked pin (about 450 squares wide: a town and what is around it), the same shape as the mainland view.
const base = computed(() => {
  const mainland = VIEWS.mainland
  const picked = props.focus === 'spot' ? props.views.find((v) => v.spot.id === props.selected)?.spot : null
  if (!picked) return props.focus === 'all' ? VIEWS.all : mainland
  const w = 450
  const h = Math.round((w * mainland.h) / mainland.w)
  const [px, py] = project(picked.x, picked.y)
  return { x: Math.max(0, Math.min(MAP.width - w, Math.round(px - w / 2))), y: Math.max(0, Math.min(MAP.height - h, Math.round(py - h / 2))), w, h }
})

// The player can drag the map and zoom it: `custom` is the part they moved to. A new focus (a step picked, another view) puts it back.
const custom = ref(null)
watch(() => `${base.value.x},${base.value.y},${base.value.w},${base.value.h}`, () => (custom.value = null))
const view = computed(() => custom.value || base.value)
// The frame keeps the shape of the base view, so whatever is shown has that shape too.
const clampView = (v) => {
  const ratio = base.value.h / base.value.w
  const w = Math.max(160, Math.min(MAP.width, v.w))
  const h = w * ratio
  return { x: Math.max(0, Math.min(MAP.width - w, v.x)), y: Math.max(0, Math.min(MAP.height - h, v.y)), w, h }
}
function zoomAt(factor, fx = 0.5, fy = 0.5) {
  const v = view.value
  const w = Math.max(160, Math.min(MAP.width, v.w * factor))
  const h = (w * base.value.h) / base.value.w
  custom.value = clampView({ x: v.x + (v.w - w) * fx, y: v.y + (v.h - h) * fy, w, h })
}
const zoomBy = (factor) => zoomAt(factor)

// Dragging: the map moves with the pointer. A drag is not a click, so a pin let go of after one is not picked.
const el = ref(null)
const drag = ref(null)
let moved = false
function down(e) {
  if (e.button !== undefined && e.button !== 0) return
  drag.value = { id: e.pointerId, x: e.clientX, y: e.clientY, view: { ...view.value } }
  moved = false
}
function move(e) {
  const d = drag.value
  if (!d || d.id !== e.pointerId) return
  const dx = e.clientX - d.x
  const dy = e.clientY - d.y
  if (!moved && Math.hypot(dx, dy) < 5) return
  if (!moved) el.value.setPointerCapture?.(e.pointerId)
  moved = true
  const r = el.value.getBoundingClientRect()
  custom.value = clampView({ ...d.view, x: d.view.x - (dx / r.width) * d.view.w, y: d.view.y - (dy / r.height) * d.view.h })
}
function up(e) {
  if (drag.value && drag.value.id === e.pointerId) drag.value = null
  // `moved` stays set until the click that follows has been looked at.
  setTimeout(() => (moved = false), 0)
}
function pinClick(id) {
  if (!moved) emit('select', id)
}
const shown = computed(() => props.views.filter((v) => inView(view.value, v.spot.x, v.spot.y)))
const pct = (spot, axis) => {
  const [x, y] = project(spot.x, spot.y)
  return axis === 0 ? `${((x - view.value.x) / view.value.w) * 100}%` : `${((y - view.value.y) / view.value.h) * 100}%`
}
const stepOf = (id) => props.stops.find((s) => s.spot.id === id)?.number || 0
const line = computed(() => (props.drawLine && props.stops.length > 1 ? props.stops.map((s) => project(s.spot.x, s.spot.y).join(',')).join(' ') : ''))
</script>
