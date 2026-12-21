<template>
  <Teleport to="body">
    <div class="sx-drawer-overlay" @click.self="$emit('close')">
      <div ref="panel" class="sx-drawer" role="dialog" aria-modal="true" :aria-label="`Visitor ${visitor.label}`" tabindex="-1">
        <header class="sx-drawer-head">
          <div>
            <h2>{{ visitor.label }}</h2>
            <p>
              <em class="sx-tag" :class="{ 'is-back': visitor.returning }">{{ visitor.returning ? `Returning · ${visitor.daysEver} days` : 'New' }}</em>
              <em v-if="visitor.kind === 'account'" class="sx-tag">Signed in</em>
              <span>{{ ago(visitor.last) }}<template v-if="from"> · {{ from }}</template></span>
            </p>
          </div>
          <button type="button" class="sx-drawer-close" @click="$emit('close')">
            Close
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>
        <div class="sx-drawer-body">
          <p v-if="visitor.sub" class="sx-note">{{ visitor.sub }}</p>
          <VisitorFacts :visitor="visitor" :from="from" wide />
          <p v-if="visitor.did.length" class="sx-note sx-didlist"><b>Did</b> <span v-for="d in visitor.did" :key="d.key">{{ d.label }}<template v-if="d.n > 1"> ×{{ fmt(d.n) }}</template><template v-if="d.about.length">: {{ d.about.join(', ') }}</template></span></p>
          <p v-if="visitor.areas.length" class="sx-note sx-didlist"><b>Looked at</b> <span v-for="a in visitor.areas.slice(0, 8)" :key="a.area">{{ areaLabel(a.area) }}<template v-if="a.n > 1"> ×{{ fmt(a.n) }}</template></span></p>
          <h3 class="sx-steps-title">Step by step</h3>
          <p v-if="error" class="cl-banner is-error" role="alert">{{ error }}</p>
          <p v-else-if="!sessions" class="st-empty">Loading…</p>
          <VisitorTimeline v-else :sessions="sessions" :words="words" />
          <RouterLink class="sx-link" :to="{ query: { tab: 'visitors', v: visitor.key } }">Open their full record</RouterLink>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import VisitorTimeline from '../VisitorTimeline.vue'
import VisitorFacts from './VisitorFacts.vue'
import { ago, areaLabel, fmt } from '../statsFormat'

// One visitor's steps, in a panel over the page: it scrolls by itself, so the list behind stays where it was.
// (The page is held still by utils/modalScrollLock.js, which watches for aria-modal.)
defineProps({
  visitor: { type: Object, required: true },
  sessions: { type: Array, default: null },
  error: { type: String, default: '' },
  words: { type: Array, default: () => [] },
  from: { type: String, default: '' },
})
const emit = defineEmits(['close'])

const panel = ref(null)
let opener = null
const onKey = (e) => e.key === 'Escape' && emit('close')
onMounted(async () => {
  opener = document.activeElement
  document.addEventListener('keydown', onKey)
  await nextTick()
  panel.value?.focus({ preventScroll: true })
})
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey)
  // Back to the row it was opened from, without moving the page.
  opener?.focus?.({ preventScroll: true })
})
</script>
