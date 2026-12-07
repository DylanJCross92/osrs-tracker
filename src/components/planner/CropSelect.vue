<template>
  <div ref="root" class="crsel" @keydown.esc.stop.prevent="close(true)">
    <button ref="trigger" type="button" class="ssel-btn" aria-haspopup="listbox" :aria-expanded="open" :aria-label="ariaLabel" @click="toggle" @keydown.down.prevent="openAndFocus">
      <img v-if="current?.icon" class="crsel-ico" :src="current.icon" alt="" width="20" height="20" loading="lazy" @error="hide" />
      <span class="ssel-label">{{ current?.label ?? 'Best open crop' }}</span>
      <svg class="ssel-caret" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
    </button>
    <div v-if="open" class="crsel-menu" :class="{ up }" :style="{ '--room': `${room}px` }" role="presentation" @keydown.down.prevent="move(1)" @keydown.up.prevent="move(-1)">
      <!-- What the columns are, and what the picked-out figures mean -->
      <div class="crsel-head" aria-hidden="true">
        <span>Crop</span><span>XP a patch</span><span>Cost per XP</span><span>Seed</span>
      </div>
      <ul class="crsel-list" role="listbox" :aria-label="ariaLabel">
        <li v-for="o in options" :key="o.value">
          <button type="button" role="option" class="crsel-row" :class="{ on: o.value === modelValue, auto: !o.crop }" :aria-selected="o.value === modelValue" @click="choose(o.value)">
            <span class="crsel-name">
              <img v-if="o.icon" class="crsel-ico" :src="o.icon" alt="" width="22" height="22" loading="lazy" @error="hide" />
              <span v-else class="crsel-ico crsel-star" aria-hidden="true">✦</span>
              <span class="crsel-label">{{ o.label }}</span>
              <span class="crsel-tick" aria-hidden="true">{{ o.value === modelValue ? '✓' : '' }}</span>
            </span>
            <template v-if="o.crop">
              <span class="crsel-xp"><b :class="{ best: o.fastest }">{{ o.xp }}</b></span>
              <span class="crsel-cost"><b :class="[o.perXp?.tone ? `is-${o.perXp.tone}` : '', { best: o.cheapest }]">{{ o.perXp ? o.perXp.value : '-' }}</b></span>
              <span class="crsel-seed">{{ o.seed }}</span>
            </template>
            <span v-else class="crsel-auto">Best you can grow</span>
          </button>
        </li>
      </ul>
      <p class="crsel-key"><b class="best">Gold</b> is the most XP a day, whatever it costs. <b class="best is-gain">Green</b> is the cheapest for each XP.</p>
    </div>
  </div>
</template>

<script setup>
import { placeMenu } from '@/utils/menuPlacement'
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'

// A dropdown for choosing a farming crop, laid out as a table so the crops can be compared at a glance: one line each with the XP a patch gives,
// what each XP costs and what the seed costs. The best of each is picked out. `options` are { value, label, icon?, crop (false for the automatic
// choice), xp, perXp: { value, tone }, seed, fastest, cheapest }.
const props = defineProps({
  modelValue: { type: String, default: '' },
  options: { type: Array, default: () => [] },
  ariaLabel: { type: String, default: '' },
})
const emit = defineEmits(['update:modelValue'])

const root = ref(null)
const trigger = ref(null)
const open = ref(false)
const up = ref(false)
const room = ref(380)
const current = computed(() => props.options.find((o) => o.value === props.modelValue) ?? null)
const hide = (e) => (e.target.style.visibility = 'hidden')

function place() {
  const spot = placeMenu(root.value, Math.min(props.options.length * 36 + 96, 380))
  up.value = spot.up
  room.value = spot.room
}
function toggle() {
  if (!open.value) place()
  open.value = !open.value
}
const rows = () => [...(root.value?.querySelectorAll('button[role="option"]') || [])]
async function openAndFocus() {
  if (!open.value) {
    place()
    open.value = true
  }
  await nextTick()
  const list = rows()
  ;(list.find((b) => b.classList.contains('on')) || list[0])?.focus()
}
function move(step) {
  const list = rows()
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

<style scoped>
.crsel { position: relative; display: inline-block; }
/* A fixed width, so picking a crop (which adds its icon and a longer name) never makes the row around it reflow */
.crsel .ssel-btn { width: 196px; max-width: 100%; }
.crsel .ssel-label { flex: 1 1 auto; min-width: 0; text-align: left; }
.crsel-ico { flex: none; width: 22px; height: 22px; object-fit: contain; image-rendering: pixelated; }
.crsel-menu { position: absolute; right: 0; top: calc(100% + 6px); z-index: 45; width: min(460px, calc(100vw - 32px)); padding: 6px; border: 1px solid var(--border-strong); border-radius: 12px; background: var(--panel); box-shadow: 0 14px 32px rgba(0, 0, 0, 0.6); }
.crsel-menu.up { top: auto; bottom: calc(100% + 6px); }
.crsel-head, .crsel-row { display: grid; grid-template-columns: minmax(0, 1.9fr) minmax(0, 0.9fr) minmax(0, 1fr) minmax(0, 0.8fr); align-items: center; gap: 6px; }
.crsel-head { padding: 4px 10px 6px; color: var(--muted); font-size: 0.68rem; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; }
.crsel-head span:not(:first-child) { text-align: right; }
.crsel-list { max-height: calc(var(--room, 380px) - 96px); margin: 0; padding: 0; overflow-y: auto; list-style: none; }
.crsel-row { width: 100%; min-height: 36px; padding: 5px 10px; border: 0; border-radius: 8px; background: transparent; color: var(--text); font: inherit; font-size: 0.88rem; text-align: left; cursor: pointer; }
.crsel-row:hover, .crsel-row:focus-visible { background: var(--panel-alt); outline: none; }
.crsel-row.on:hover, .crsel-row.on:focus-visible { background: rgba(var(--gold-rgb), 0.18); }
.crsel-row.on { background: rgba(var(--gold-rgb), 0.12); }
.crsel-row.on .crsel-label { color: var(--gold-bright); }
.crsel-star { display: inline-flex; align-items: center; justify-content: center; color: var(--gold); font-size: 0.95rem; }
.crsel-name { display: flex; align-items: center; gap: 8px; min-width: 0; }
.crsel-label { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 600; }
.crsel-tick { color: var(--gold-bright); }
.crsel-row.auto { grid-template-columns: minmax(0, 1.9fr) minmax(0, 2.7fr); }
.crsel-auto { color: var(--muted); font-size: 0.78rem; text-align: right; }
.crsel-xp, .crsel-cost, .crsel-seed { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.crsel-seed { color: var(--muted); font-size: 0.8rem; }
.crsel-xp b, .crsel-cost b { display: inline-block; padding: 1px 7px; border-radius: 999px; font-weight: 800; }
.crsel-xp b { color: var(--gold-bright); }
.crsel-cost b.is-cost { color: #d98a78; }
.crsel-cost b.is-gain { color: var(--xp-green); }
/* The best of each is a filled pill, so it stands out from the rest of the column */
.crsel-xp b.best { background: rgba(var(--gold-rgb), 0.22); box-shadow: 0 0 0 1px rgba(var(--gold-rgb), 0.55); }
.crsel-cost b.best { background: rgba(124, 184, 105, 0.2); box-shadow: 0 0 0 1px rgba(124, 184, 105, 0.6); color: var(--xp-green); }
.crsel-key { margin: 6px 4px 2px; padding-top: 6px; border-top: 1px solid var(--border); color: var(--muted); font-size: 0.74rem; line-height: 1.4; }
.crsel-key b { padding: 0 6px; border-radius: 999px; color: var(--gold-bright); background: rgba(var(--gold-rgb), 0.2); }
.crsel-key b.is-gain { color: var(--xp-green); background: rgba(124, 184, 105, 0.2); }
@media (max-width: 480px) {
  .crsel-head, .crsel-row { grid-template-columns: minmax(0, 1.4fr) minmax(0, 0.9fr) minmax(0, 1fr); }
  .crsel-head span:last-child, .crsel-seed { display: none; }
  .crsel-row.auto { grid-template-columns: minmax(0, 1fr); }
  .crsel-auto { text-align: left; }
}
</style>
