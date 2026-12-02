<template>
  <p v-if="!rows.length" class="st-empty">{{ emptyText }}</p>
  <div v-else>
    <ol class="sh-list">
      <li v-for="r in shown" :key="r.key" class="sh-row">
        <div class="sh-top">
          <span class="sh-name">
            <RouterLink v-if="r.to" :to="r.to">{{ r.name }}</RouterLink><template v-else>{{ r.name }}</template>
            <i v-if="r.tag" class="sh-tag">{{ r.tag }}</i>
          </span>
          <span class="sh-nums">
            <template v-if="r.tracked"><b>{{ fmt(r.visits) }}</b><small>{{ r.visits === 1 ? 'visit' : 'visits' }}</small></template>
            <template v-else><b class="is-none">-</b><small>visits not tracked</small></template>
          </span>
        </div>

        <div class="sh-bar" role="img" :aria-label="`${fmt(r.visits)} visits, ${fmt(r.shares)} shares`">
          <i class="is-visits" :style="{ width: `${pct(r.visits, maxVisits)}%` }" />
        </div>

        <p class="sh-meta">
          <span><b>{{ fmt(r.shares) }}</b> {{ r.shares === 1 ? 'share' : 'shares' }}<template v-if="how(r)"> ({{ how(r) }})</template></span>
          <span v-if="r.tracked && r.shares && r.visits">{{ (r.visits / r.shares).toFixed(1) }} visits per share</span>
        </p>
        <p v-if="r.parts?.length" class="sh-parts"><span v-for="p in r.parts" :key="p">{{ p }}</span></p>
        <p v-if="r.tracked && r.visits && r.sources" class="sh-from">
          <template v-if="r.sources?.length">
            <span class="sh-from-k">Opened from</span>
            <span v-for="s in r.sources" :key="s.source" class="sh-src"><b>{{ fmt(s.visits) }}</b> {{ s.label }}</span>
            <span v-if="unknown(r) > 0" class="sh-src is-old"><b>{{ fmt(unknown(r)) }}</b> earlier, source not recorded</span>
          </template>
          <span v-else class="sh-src is-old">Where these visitors came from was not recorded yet.</span>
        </p>
      </li>
    </ol>
    <button v-if="rows.length > limit" class="btn-text sh-more" type="button" @click="all = !all">{{ all ? 'Show fewer' : `Show all ${rows.length}` }}</button>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { fmt } from './statsFormat'

// A ranked list for the Sharing page, written so nothing needs to scroll sideways: each line is a name, its visits and shares, a bar, and short
// sentences about how it was shared and where its visitors came from.
// rows: [{ key, name, to?, tag?, tracked, visits, shares, methods?: { link, image, social }, parts?: [text], sources?: [{ source, label, visits }] }]
const props = defineProps({
  rows: { type: Array, required: true },
  limit: { type: Number, default: 8 },
  emptyText: { type: String, default: 'Nothing recorded in this time yet.' },
})
const all = ref(false)
const shown = computed(() => (all.value ? props.rows : props.rows.slice(0, props.limit)))
const maxVisits = computed(() => Math.max(1, ...props.rows.map((r) => (r.tracked ? r.visits : 0))))
const pct = (n, max) => (n > 0 ? Math.max(2, Math.round((n / max) * 100)) : 0)

function how(r) {
  const m = r.methods
  if (!m) return ''
  return [m.link && `${fmt(m.link)} ${m.link === 1 ? 'link' : 'links'}`, m.image && `${fmt(m.image)} ${m.image === 1 ? 'image' : 'images'}`, m.social && `${fmt(m.social)} ${m.social === 1 ? 'post' : 'posts'}`].filter(Boolean).join(', ')
}
// Visits from before where they came from was recorded for each link.
const unknown = (r) => r.visits - (r.sources || []).reduce((n, s) => n + s.visits, 0)
</script>
