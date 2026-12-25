<template>
  <ul class="clan-comps">
    <li v-for="c in items" :key="`${c.isBingo ? 'b' : 'c'}${c.id}`" class="clan-comp" :class="`is-${c.status}`">
      <!-- A bingo: same row, a board for its picture -->
      <RouterLink v-if="c.isBingo" class="clan-comp-link" :to="{ name: 'clanBingo', params: { slug: c.slug, id: c.id } }" :aria-label="`Open ${c.title}`">
        <span class="clan-comp-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M9 3v18M15 3v18M3 9h18M3 15h18" /></svg>
        </span>
        <span class="clan-comp-body">
          <span class="clan-comp-top">
            <b>{{ c.title }}</b>
            <span class="cmt-pill-status" :class="`is-${c.status}`"><i aria-hidden="true" />{{ statusLabel(c) }}</span>
          </span>
          <span class="clan-comp-tags">
            <span class="cmt-tag">Bingo</span>
            <span class="cmt-tag">{{ c.mode === 'solo' ? `${c.teams} players` : `${c.teams} teams` }}</span>
            <span class="cmt-tag">{{ c.size }}×{{ c.size }}</span>
          </span>
          <span v-if="c.leader" class="clan-winner">{{ c.status === 'finished' ? `${c.leader.name} won with ${c.leader.blackout ? 'a full board' : `${c.leader.tiles} of ${c.tilesTotal} tiles`}` : `${c.leader.name} leads with ${c.leader.tiles} of ${c.tilesTotal} tiles` }}</span>
        </span>
        <span class="clan-comp-clock" :class="{ 'is-live': c.status === 'running' }">{{ clockText(c, now) }}</span>
      </RouterLink>
      <RouterLink v-else class="clan-comp-link" :to="{ name: 'competition', params: { id: c.id } }" :aria-label="`Open ${c.title}`">
        <span class="clan-comp-icon" aria-hidden="true"><img :src="metricIcon(c)" alt="" width="30" height="30" /></span>
        <span class="clan-comp-body">
          <span class="clan-comp-top">
            <b>{{ c.title }}</b>
            <span class="cmt-pill-status" :class="`is-${c.status}`"><i aria-hidden="true" />{{ statusLabel(c) }}</span>
          </span>
          <span class="clan-comp-tags">
            <span class="cmt-tag">{{ metricLabel(c) }}</span>
            <span class="cmt-tag">{{ c.entrants }} {{ c.entrants === 1 ? 'member' : 'members' }}</span>
          </span>
          <span class="clan-comp-when">
            <span>{{ dayText(c.startsAt) }}</span>
            <span class="clan-comp-arrow" aria-hidden="true">to</span>
            <span>{{ dayText(c.endsAt) }}</span>
          </span>
          <span v-if="c.status === 'running'" class="clan-comp-track" aria-hidden="true"><i :style="{ width: `${progressOf(c)}%` }" /></span>
          <span v-if="c.winners.length" class="clan-winner">
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path v-for="d in RECORD_ICONS.trophy" :key="d" :d="d" /></svg>
            {{ c.winners.map((w) => w.displayName).join(' and ') }} won with {{ c.metric === 'activity' ? gainText(c, c.winners[0].gain) : `+${formatXp(c.winners[0].gain)}` }}
          </span>
        </span>
        <span class="clan-comp-clock" :class="{ 'is-live': c.status === 'running' }">{{ clockText(c, now) }}</span>
      </RouterLink>
    </li>
  </ul>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { clockText } from '@/utils/competitionForm'
import { formatXp } from '@/utils/osrsSkills'
import { gainText, metricIcon, metricLabel as metricText } from '@/utils/competitionMetric'
import { RECORD_ICONS } from '@/utils/recordText'

// A clan's competitions (and bingos, marked isBingo with the clan's slug) as rows: what it measures, when it runs, how far along it is and who won. Used on the clan page's Overview and Competitions tabs.
defineProps({ items: { type: Array, required: true } })

const metricLabel = metricText
const dayText = (d) => new Date(d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', ...(new Date(d).getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) })
const statusLabel = (c) => ({ scheduled: 'Upcoming', running: 'Running', finished: 'Finished', cancelled: 'Cancelled' })[c.status] || c.status

// A ticking clock for the countdowns, and how far through a running competition is.
const now = ref(Date.now())
let ticker = null
onMounted(() => (ticker = setInterval(() => (now.value = Date.now()), 30_000)))
onBeforeUnmount(() => clearInterval(ticker))
const progressOf = (c) => {
  const start = new Date(c.startsAt).getTime()
  const end = new Date(c.endsAt).getTime()
  return Math.min(Math.max(((now.value - start) / (end - start)) * 100, 0), 100)
}
</script>
