<template>
  <div>
    <p v-if="error" class="cl-banner is-error" role="alert">{{ error }}</p>
    <p v-else-if="!stats" class="st-empty">Loading…</p>
    <template v-else>
      <section class="st-tiles" aria-label="Summary">
        <div class="st-tile">
          <span class="st-tile-label">Wearing a theme now</span>
          <b class="st-tile-num">{{ fmt(stats.wearing) }}</b>
          <small>of {{ count(stats.claimed, 'claimed player') }}</small>
        </div>
        <div class="st-tile">
          <span class="st-tile-label">Tried a theme</span>
          <b class="st-tile-num is-visits">{{ fmt(stats.tried.people) }}</b>
          <small>people in {{ rangeText(days) }} · {{ fmt(stats.tried.visitors) }} on unclaimed profiles, {{ fmt(stats.tried.owners) }} on their own</small>
        </div>
        <div class="st-tile">
          <span class="st-tile-label">Claims from a try-on</span>
          <b class="st-tile-num">{{ fmt(claimsFromTry) }}</b>
          <small>people who started a claim after trying, in {{ rangeText(days) }}</small>
        </div>
      </section>

      <section class="st-card" aria-labelledby="st-th-steps">
        <div class="st-card-head"><h2 id="st-th-steps" class="sec-title">From opening the themes to wearing one</h2></div>
        <StatBars :items="steps" color="var(--st-a)" />
        <p class="st-note">Different people at each step in {{ rangeText(days) }}. Admins and owners are not counted, and nor are browsers that ask not to be tracked.</p>
      </section>

      <div class="st-pair">
        <section class="st-card" aria-labelledby="st-th-worn">
          <div class="st-card-head"><h2 id="st-th-worn" class="sec-title">Worn now</h2></div>
          <StatBars :items="worn" empty-text="Nobody is wearing a theme yet." />
        </section>
        <section class="st-card" aria-labelledby="st-th-tried">
          <div class="st-card-head"><h2 id="st-th-tried" class="sec-title">Most tried on</h2></div>
          <StatBars :items="tried" color="var(--st-c)" />
          <p class="st-note">People who tried each theme first when they opened the themes.</p>
        </section>
      </div>

      <section class="st-card" aria-labelledby="st-th-players">
        <div class="st-card-head"><h2 id="st-th-players" class="sec-title">Players wearing one</h2></div>
        <p v-if="!stats.players.length" class="st-empty">Nobody is wearing a theme yet.</p>
        <div v-else class="st-table-wrap">
          <table class="st-table">
            <thead><tr><th>Player</th><th>Theme</th></tr></thead>
            <tbody>
              <tr v-for="p in stats.players" :key="p.username">
                <th scope="row"><RouterLink :to="{ name: 'playerDetail', params: { username: p.username } }">{{ p.displayName || p.username }}</RouterLink></th>
                <td>{{ themeName(p.theme) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
  </div>
</template>

<script setup>
import { computed, watch } from 'vue'
import { statsApi } from '@/api/stats'
import { themeByKey } from '@/data/profileThemes'
import StatBars from './StatBars.vue'
import { count, fmt, rangeText } from './statsFormat'
import { useStatsLoad } from './useStatsLoad'

const props = defineProps({ days: { type: Number, required: true } })

const { data: stats, error, load } = useStatsLoad((d) => statsApi.themes(d), 'Could not load the theme numbers.')
watch(() => props.days, (d) => load(d), { immediate: true })

const themeName = (key) => themeByKey(key)?.name || (key === 'classic' ? 'Classic gold' : key)
const bars = (rows) => (rows || []).slice(0, 12).map((r) => ({ key: r.theme, label: themeName(r.theme), value: r.n }))
const worn = computed(() => bars(stats.value?.worn))
const tried = computed(() => bars(stats.value?.triedThemes))
const steps = computed(() => (stats.value?.steps || []).map((s) => ({ key: s.key, label: s.label, value: s.people })))
const claimsFromTry = computed(() => stats.value?.steps.find((s) => s.key === 'claimed')?.people || 0)
</script>
