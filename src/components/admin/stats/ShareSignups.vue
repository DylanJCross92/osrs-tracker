<template>
  <p v-if="!lines.length" class="st-empty">{{ emptyText }}</p>
  <ol v-else class="sh-list">
    <li v-for="l in lines" :key="l.key" class="sh-row">
      <div class="sh-top">
        <span class="sh-name">
          <RouterLink v-if="l.player" :to="{ name: 'playerDetail', params: { username: l.player } }">{{ l.name }}</RouterLink><template v-else>{{ l.name }}</template>
          <i v-if="!l.player" class="sh-tag">{{ l.label }}</i>
        </span>
        <span class="sh-nums"><b>{{ fmt(l.signups) }}</b><small>{{ l.signups === 1 ? 'sign-up' : 'sign-ups' }}</small></span>
      </div>
      <div class="sh-bar" role="img" :aria-label="`${fmt(l.signups)} sign-ups, ${fmt(l.claimed)} claimed a profile`">
        <i class="is-visits" :style="{ width: `${Math.max(2, Math.round((l.signups / max) * 100))}%` }" />
      </div>
      <p v-if="l.shared?.length" class="sh-parts"><span v-for="w in l.shared" :key="`${w.kind}:${w.detail}`">{{ what(w) }}</span></p>
      <p class="sh-meta">
        <span><b>{{ fmt(l.started) }}</b> started a claim</span>
        <span><b>{{ fmt(l.claimed) }}</b> claimed a profile</span>
      </p>
    </li>
  </ol>
</template>

<script setup>
import { computed } from 'vue'
import { fmt } from './statsFormat'

// Which shared links brought people who made an account, and how many of them then claimed a profile. Same lines as the other Sharing lists.
// lines: [{ key, name, player, label, signups, started, claimed, shared: [{ kind, label, detail, signups, claimed }] }]
const props = defineProps({
  lines: { type: Array, required: true },
  emptyText: { type: String, default: 'No one has signed up after opening a shared link in this time yet.' },
})
// "Wrapped: 1 sign-up", "Record (biggest-day): 2 sign-ups, 1 claimed".
const what = (w) => `${w.label}${w.detail ? ` (${w.detail})` : ''}: ${fmt(w.signups)} ${w.signups === 1 ? 'sign-up' : 'sign-ups'}${w.claimed ? `, ${fmt(w.claimed)} claimed` : ''}`
const max = computed(() => Math.max(1, ...props.lines.map((l) => l.signups)))
</script>
