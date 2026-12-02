<template>
  <div ref="root" class="tsw" role="tablist" aria-label="Quests or achievement diaries">
    <button
      v-for="c in cards"
      :id="`trk-tab-${c.key}`"
      :key="c.key"
      type="button"
      role="tab"
      class="tsw-card"
      :class="{ on: tab === c.key, locked: c.locked }"
      :aria-selected="tab === c.key"
      aria-controls="trk-panel"
      :tabindex="tab === c.key ? 0 : -1"
      @click="$emit('update:tab', c.key)"
      @keydown="onKey"
    >
      <span class="tsw-ico" aria-hidden="true">
        <svg v-if="c.key === 'quests'" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M8 21h12a2 2 0 002-2v-2H10v2a2 2 0 11-4 0V5a2 2 0 10-4 0v3h4M19 17V5a2 2 0 00-2-2H4M15 8h-5M15 12h-5" /></svg>
        <svg v-else viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2 3h6a4 4 0 014 4v14a3 3 0 00-3-3H2zM22 3h-6a4 4 0 00-4 4v14a3 3 0 013-3h7z" /></svg>
      </span>
      <span class="tsw-main">
        <span class="tsw-label">{{ c.label }}</span>
        <span v-if="!c.locked" class="tsw-num"><b>{{ c.done }}</b> of {{ c.total }}<em>{{ c.pct }}%</em></span>
        <span v-else class="tsw-num is-locked">Members only</span>
        <span class="tsw-bar" aria-hidden="true"><i :style="{ width: `${c.pct}%` }" /></span>
        <small>{{ c.note }}</small>
      </span>
      <span class="tsw-go" aria-hidden="true">{{ tab === c.key ? 'Showing' : 'Open' }}<template v-if="tab !== c.key"> →</template></span>
    </button>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { nextTab, switchCards } from '@/utils/trackerSwitch'

// The progress summary and the Quests / Diaries switch in one: two big cards, the open one outlined in gold and pointing at what is below.
const props = defineProps({
  tab: { type: String, default: 'quests' },
  members: { type: Boolean, default: true },
  questStats: { type: Object, required: true },
  diaryStats: { type: Object, required: true },
  qp: { type: Object, required: true },
})
const emit = defineEmits(['update:tab'])

const cards = computed(() => switchCards(props))
const root = ref(null)
// Arrow keys move between the two, like any tab list.
function onKey(e) {
  const to = nextTab(props.tab, e.key)
  if (!to) return
  e.preventDefault()
  emit('update:tab', to)
  root.value?.querySelector(`#trk-tab-${to}`)?.focus()
}
</script>
