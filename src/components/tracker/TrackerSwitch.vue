<template>
  <div ref="root" class="tsw" role="tablist" aria-label="Next up, all quests or diaries">
    <button
      v-for="c in cards"
      :id="`trk-tab-${c.key}`"
      :key="c.key"
      type="button"
      role="tab"
      class="tsw-tab"
      :class="{ on: tab === c.key, locked: c.locked }"
      :aria-selected="tab === c.key"
      :aria-disabled="c.locked || undefined"
      :disabled="c.locked"
      aria-controls="trk-panel"
      :tabindex="tab === c.key ? 0 : -1"
      :title="c.locked ? c.note : c.key === 'next' ? '' : c.note"
      @click="!c.locked && $emit('update:tab', c.key)"
      @keydown="onKey"
    >
      <span class="tsw-label">{{ c.label }}</span>
      <span v-if="c.locked" class="tsw-count">Members only</span>
      <span v-else-if="c.key === 'next'" class="tsw-count">
        <i v-if="c.badge" class="tsw-badge">{{ c.badge }} ready</i>
      </span>
      <span v-else class="tsw-count"><b>{{ c.done }}</b>/{{ c.total }}</span>
    </button>
    <button type="button" class="tsw-set" @click="$emit('setup')">
      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2L4 14h7l-1 8 9-12h-7z" /></svg>
      Set up
    </button>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { nextTab, switchCards } from '@/utils/trackerSwitch'

// The tracker's three views in one slim bar: what to do next, every quest, the diaries. Counts sit in the labels; "Set up" opens Quick set-up.
const props = defineProps({
  tab: { type: String, default: 'next' },
  members: { type: Boolean, default: true },
  questStats: { type: Object, required: true },
  diaryStats: { type: Object, required: true },
  qp: { type: Object, required: true },
  ready: { type: Number, default: null },
})
const emit = defineEmits(['update:tab', 'setup'])

const cards = computed(() => switchCards(props))
const root = ref(null)
// Arrow keys move between the tabs, like any tab list, skipping a locked one.
function onKey(e) {
  let to = nextTab(props.tab, e.key)
  if (!to) return
  const open = (k) => !cards.value.find((c) => c.key === k)?.locked
  const step = e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? 'ArrowLeft' : 'ArrowRight'
  for (let i = 0; i < 3 && !open(to); i++) to = nextTab(to, step)
  if (!open(to)) return
  e.preventDefault()
  emit('update:tab', to)
  root.value?.querySelector(`#trk-tab-${to}`)?.focus()
}
</script>
