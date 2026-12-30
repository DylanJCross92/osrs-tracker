<template>
  <Teleport to="body">
    <div class="sv2-drawer-overlay" @click.self="$emit('close')">
      <div ref="panel" class="sv2-drawer" role="dialog" aria-modal="true" :aria-label="`Visitor ${visitor.label}`" tabindex="-1">
        <header class="sv2-drawer-head">
          <div>
            <h2>{{ visitor.label }}</h2>
            <p>
              <span v-if="!visitor.partial" class="sv2-vis-tag" :class="{ 'is-back': visitor.returning }">{{ row.tag }}</span>
              <span v-if="visitor.kind === 'account'" class="sv2-vis-tag">Signed in</span>
              <span>Last seen {{ ago(visitor.last) }}</span>
            </p>
            <p v-if="visitor.sub" class="sv2-drawer-sub">{{ visitor.sub }}</p>
          </div>
          <button type="button" class="sv2-drawer-close" aria-label="Close" @click="$emit('close')">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
          </button>
        </header>

        <div class="sv2-drawer-body">
          <dl class="sv2-drawer-facts">
            <div v-if="!visitor.partial"><dt>Came from</dt><dd>{{ row.origin }}<small v-if="row.detail">{{ row.detail }}</small></dd></div>
            <div><dt>Steps</dt><dd>{{ fmt(visitor.events || 0) }}</dd></div>
            <div><dt>On the site</dt><dd>{{ visitor.activeSecs ? duration(visitor.activeSecs * 1000) : '–' }}</dd></div>
            <div v-if="visitor.daysEver != null"><dt>Days seen</dt><dd>{{ fmt(visitor.daysEver) }}</dd></div>
          </dl>

          <section v-if="visitor.time?.length || visitor.areas?.length" class="sv2-drawer-sec">
            <h3>Where they looked</h3>
            <ul class="sv2-drawer-bars">
              <li v-for="a in places" :key="a.area">
                <span>{{ areaLabel(a.area) }}</span>
                <i aria-hidden="true"><u :style="{ width: `${(a.value / places[0].value) * 100}%` }" /></i>
                <b>{{ a.text }}</b>
              </li>
            </ul>
          </section>

          <section v-if="visitor.did?.length" class="sv2-drawer-sec">
            <h3>What they did</h3>
            <ul class="sv2-drawer-did">
              <li v-for="d in visitor.did" :key="d.key"><b>{{ d.label }}</b><span v-if="d.n > 1"> ×{{ fmt(d.n) }}</span><small v-if="d.about?.length">{{ d.about.join(', ') }}</small></li>
            </ul>
          </section>

          <section class="sv2-drawer-sec">
            <h3>Step by step</h3>
            <p v-if="error" class="sv2-empty" role="alert">{{ error }}</p>
            <p v-else-if="!sessions" class="sv2-empty">Loading…</p>
            <VisitorTimeline v-else :sessions="sessions" :words="words" />
          </section>
          <button v-if="canRemove && visitor.kind === 'visitor'" type="button" class="sv2-more sv2-drawer-delete" @click="emit('remove')">Delete this visitor’s records</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import VisitorTimeline from '../stats/VisitorTimeline.vue'
import { ago, areaLabel, duration, fmt } from '../stats/statsFormat'
import { visitorRow } from './visitorRows'

// One visitor in a panel over the page: the few facts first, then where they looked and what they did, then every step. It scrolls by itself, so
// the list behind stays where it was (utils/modalScrollLock.js holds the page still while aria-modal is open).
const props = defineProps({
  visitor: { type: Object, required: true },
  sessions: { type: Array, default: null },
  error: { type: String, default: '' },
  words: { type: Array, default: () => [] },
  canRemove: { type: Boolean, default: true },
})
const emit = defineEmits(['close', 'remove'])

const row = computed(() => visitorRow(props.visitor))
// Time on each part of the site when it is known, else how many pages they opened there.
const places = computed(() => {
  const v = props.visitor
  if (v.time?.length) return v.time.map((t) => ({ area: t.area, value: t.secs, text: duration(t.secs * 1000) }))
  return (v.areas || []).slice(0, 5).map((a) => ({ area: a.area, value: a.n, text: `${fmt(a.n)} ${a.n === 1 ? 'view' : 'views'}` }))
})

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
  opener?.focus?.({ preventScroll: true })
})
</script>
