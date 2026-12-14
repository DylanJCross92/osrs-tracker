<template>
  <div class="sx-head">
    <h2 id="sx-sharing-title">Sharing</h2>
    <div class="st-range" role="group" aria-label="Sharing time range">
      <button v-for="d in [7, 30, 90]" :key="d" type="button" class="st-range-btn" :class="{ on: days === d }" :aria-pressed="days === d" @click="days = d">{{ rangeText(d) }}</button>
    </div>
  </div>
  <div class="sx-cols is-three">
    <div>
      <h3>Who shares the most</h3>
      <p v-if="sharersError" class="cl-banner is-error" role="alert">{{ sharersError }}</p>
      <p v-else-if="!who" class="st-empty">Loading…</p>
      <p v-else-if="!who.sharers.length" class="st-empty">Nobody has shared anything in this time.</p>
      <ul v-else class="sx-rank">
        <li v-for="s in who.sharers" :key="s.key">
          <span><RouterLink :to="{ query: { tab: 'visitors', v: s.key } }">{{ s.label }}</RouterLink><small>{{ s.things.map(thing).join(' · ') }}</small></span>
          <b>{{ fmt(s.shares) }}<small>{{ s.shares === 1 ? 'share' : 'shares' }}</small></b>
        </li>
      </ul>
    </div>
    <div>
      <h3>Shares that bring visits</h3>
      <p v-if="sharesError" class="cl-banner is-error" role="alert">{{ sharesError }}</p>
      <p v-else-if="!shares" class="st-empty">Loading…</p>
      <p v-else-if="!items.length" class="st-empty">No shared link has been opened in this time.</p>
      <ul v-else class="sx-rank">
        <li v-for="i in items" :key="`${i.kind}:${i.item}`">
          <span>{{ i.label }}: {{ i.item }}<small>{{ count(i.shares, 'share') }}<template v-if="i.sources?.length"> · opened from {{ i.sources.slice(0, 2).map((s) => s.label).join(', ') }}</template></small></span>
          <b>{{ fmt(i.visits) }}<small>{{ i.visits === 1 ? 'visit' : 'visits' }}</small></b>
        </li>
      </ul>
    </div>
    <div>
      <h3>Players that bring visits</h3>
      <p v-if="!shares && !sharesError" class="st-empty">Loading…</p>
      <p v-else-if="!players.length" class="st-empty">No player's link has been opened in this time.</p>
      <ul v-else class="sx-rank">
        <li v-for="p in players" :key="p.player">
          <span><RouterLink :to="{ name: 'playerDetail', params: { username: p.player } }">{{ p.player }}</RouterLink><small>{{ p.kinds.slice(0, 3).map((k) => k.label).join(', ') }} · {{ count(p.shares, 'share') }}</small></span>
          <b>{{ fmt(p.visits) }}<small>{{ p.visits === 1 ? 'visit' : 'visits' }}</small></b>
        </li>
      </ul>
    </div>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { statsApi } from '@/api/stats'
import { count, fmt, rangeText } from '../statsFormat'
import { useStatsLoad } from '../useStatsLoad'

// Who shares, and which links and players bring people in.
const days = ref(7)
const sharers = useStatsLoad((d) => statsApi.sharers(d), 'Could not load who shares.')
const { data: who, error: sharersError } = sharers
const all = useStatsLoad((d) => statsApi.shares(d), 'Could not load the shares.')
const { data: shares, error: sharesError } = all
watch(
  days,
  (d) => {
    sharers.load(d)
    all.load(d)
  },
  { immediate: true },
)

const items = computed(() => (shares.value?.items || []).filter((i) => i.visits > 0).slice(0, 8))
const players = computed(() => (shares.value?.players || []).filter((p) => p.visits > 0).slice(0, 8))
const thing = (t) => `${t.kind}${t.item ? ` ${t.item}` : ''}${t.n > 1 ? ` ×${t.n}` : ''}`
</script>
