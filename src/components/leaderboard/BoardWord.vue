<template>
  <span ref="root" class="lbw" :class="{ 'is-open': open }">
    <button ref="button" type="button" class="lbw-btn" :data-word="name" :aria-expanded="open" :aria-label="`${label}: ${text}`" @click="toggle">
      <img v-if="icon" :key="icon" :src="icon" alt="" @error="$event.target.style.display = 'none'" /><span>{{ text }}</span>
      <svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2.5 4.5L6 8l3.5-3.5" /></svg>
    </button>
    <span v-if="open" ref="panel" class="lbw-panel" :class="`is-${layout}`" :style="shift" role="group" :aria-label="label">
      <span class="lbw-head">{{ label }}</span>
      <input v-if="searchable" v-model.trim="typed" class="lbw-search" type="search" :placeholder="`Search ${label.toLowerCase()}`" :aria-label="`Search ${label.toLowerCase()}`" autocomplete="off" data-1p-ignore />
      <span class="lbw-scroll">
        <template v-for="g in shown" :key="g.label || 'all'">
          <span v-if="g.label" class="lbw-group">{{ g.label }}</span>
          <span class="lbw-items">
            <button v-for="o in g.items" :key="o.key" type="button" class="lbw-item" :class="{ on: o.key === modelValue, 'is-none': o.count === 0 }" :aria-pressed="o.key === modelValue" :data-option="o.key" @click="choose(o.key)">
              <img v-if="o.icon" :src="o.icon" alt="" loading="lazy" @error="$event.target.style.visibility = 'hidden'" />
              <span>{{ o.label }}</span>
              <i v-if="o.count !== undefined">{{ o.count.toLocaleString('en-US') }}</i>
            </button>
          </span>
        </template>
        <span v-if="!shown.length" class="lbw-nothing">Nothing matches “{{ typed }}”.</span>
      </span>
    </span>
  </span>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'

// One word of the leaderboard's headline: it shows the current choice and drops down the others.
const props = defineProps({
  // Which word this is (a hook for tests and styling), what the choice is called, and how it reads in the sentence.
  name: { type: String, required: true },
  label: { type: String, required: true },
  text: { type: String, required: true },
  icon: { type: String, default: '' },
  modelValue: { type: String, default: '' },
  // [{ label, items: [{ key, label, icon, count }] }]; a group's label may be empty.
  groups: { type: Array, required: true },
  // 'list' (one column) or 'grid' (several).
  layout: { type: String, default: 'list' },
  searchable: { type: Boolean, default: false },
})
const emit = defineEmits(['update:modelValue'])

const open = ref(false)
const typed = ref('')
const shift = ref(null)
const root = ref(null)
const button = ref(null)
const panel = ref(null)

const shown = computed(() => {
  const q = typed.value.toLowerCase()
  if (!q) return props.groups
  return props.groups.map((g) => ({ ...g, items: g.items.filter((o) => o.label.toLowerCase().includes(q)) })).filter((g) => g.items.length)
})

function close() {
  open.value = false
}
async function toggle() {
  if (open.value) return close()
  typed.value = ''
  shift.value = null
  open.value = true
  await nextTick()
  // Pulled back on to the screen when the word sits near its right edge.
  const over = (panel.value?.getBoundingClientRect().right || 0) - (document.documentElement.clientWidth - 12)
  if (over > 0) shift.value = { marginLeft: `${-Math.ceil(over)}px` }
}
function choose(key) {
  emit('update:modelValue', key)
  close()
  button.value?.focus()
}

function outside(e) {
  if (!root.value?.contains(e.target)) close()
}
function onKey(e) {
  if (e.key !== 'Escape') return
  close()
  button.value?.focus()
}
const listeners = [['pointerdown', outside], ['focusin', outside], ['keydown', onKey]]
const listen = (on) => listeners.forEach(([type, fn]) => document[on ? 'addEventListener' : 'removeEventListener'](type, fn))
watch(open, listen)
onBeforeUnmount(() => listen(false))
</script>
