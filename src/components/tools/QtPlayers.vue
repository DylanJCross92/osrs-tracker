<template>
  <div class="qtl">
    <!-- The site's player search: typing shows tracked players in a dropdown, and a name we do not track yet is added with Enter. -->
    <QtPlayerBox mode="go" hint="Press Enter to open a player. A name we do not track yet is added." />

    <section class="qt-sec">
      <header class="qt-sec-head"><h3>Recently searched</h3></header>
      <ul v-if="recent.length" class="qt-people" aria-label="Recently searched players">
        <li v-for="p in recent" :key="`${p.username}:${p.mode}`">
          <RouterLink :to="profileLocation(p)"><b>{{ p.displayName }}</b><small>{{ line(p) }}</small></RouterLink>
        </li>
      </ul>
      <p v-else class="qt-hint">Players you search for show up here, so getting back to one is a tap.</p>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted } from 'vue'
import QtPlayerBox from './QtPlayerBox.vue'
import { recentSearches } from '@/composables/useRecentPlayers'
import { usePlayersStore } from '@/stores/players'
import { profileLocation, sameCharacter } from '@/utils/characters'
import { formatXp } from '@/utils/osrsSkills'

// Players: search one (or add a new name), or jump back to the ones searched for lately (the same list the search boxes remember).
const store = usePlayersStore()
onMounted(() => {
  store.lookUp(recentSearches().slice(0, 8).map((r) => r.username)).catch(() => {})
})

const recent = computed(() =>
  recentSearches()
    .slice(0, 8)
    .map((r) => {
      const p = store.players.find((x) => sameCharacter(x, r))
      return { username: r.username, displayName: p?.displayName || r.displayName, mode: r.mode, overallLevel: p?.latest?.overallLevel ?? null, overallXp: p?.latest?.overallXp ?? null }
    }),
)
const line = (p) => [p.overallLevel ? `${p.overallLevel.toLocaleString('en-US')} total` : '', p.overallXp ? `${formatXp(p.overallXp)} XP` : ''].filter(Boolean).join(' · ') || 'Tracked player'
</script>
