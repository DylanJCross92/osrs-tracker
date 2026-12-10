<template>
  <section aria-labelledby="mf-h">
    <h2 id="mf-h" class="sec-title mf-head">Top 50 most followed players</h2>
    <p v-if="error" class="cl-banner is-error" role="alert">{{ error }}</p>
    <p v-else-if="!data" class="st-empty">Loading…</p>
    <p v-else-if="!data.players.length" class="st-empty">Nobody has been followed yet.</p>
    <template v-else>
      <p class="mf-sum"><b>{{ fmt(data.totals.follows) }}</b> {{ plural(data.totals.follows, 'follow') }} from <b>{{ fmt(data.totals.accounts) }}</b> {{ plural(data.totals.accounts, 'account') }}, across <b>{{ fmt(data.totals.players) }}</b> {{ plural(data.totals.players, 'player') }}.</p>
      <ol class="mf-list">
        <li v-for="(p, i) in data.players" :key="characterKey(p)">
          <RouterLink class="mf-row" :to="profileLocation(p)">
            <span class="mf-rank">{{ i + 1 }}</span>
            <span class="adm-av" aria-hidden="true"><PlayerAvatar :name="p.username" /></span>
            <span class="adm-main">
              <b><span class="adm-name">{{ p.displayName }}</span><PlayerBadge :label="p.badge" :claimed="p.claimed" /><HardcoreTag v-if="p.mode === 'hardcore'" short /></b>
            </span>
            <span class="mf-nums">
              <b>{{ count(p.followers, 'follower') }}</b>
              <small :class="{ 'is-up': p.added }">{{ p.added ? `+${fmt(p.added)} in ${rangeText(data.days)}` : `none new in ${rangeText(data.days)}` }}</small>
            </span>
          </RouterLink>
        </li>
      </ol>
    </template>
    <p class="st-note">Only follows from signed-in accounts are counted. People who follow while signed out keep that list in their own browser.</p>
  </section>
</template>

<script setup>
import { watch } from 'vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import PlayerBadge from '@/components/PlayerBadge.vue'
import HardcoreTag from '@/components/HardcoreTag.vue'
import { statsApi } from '@/api/stats'
import { characterKey, profileLocation } from '@/utils/characters'
import { count, fmt, rangeText } from './statsFormat'
import { useStatsLoad } from './useStatsLoad'

const props = defineProps({ days: { type: Number, required: true } })
const { data, error, load } = useStatsLoad((d) => statsApi.followers(d), 'Could not load the followers.')
watch(() => props.days, (d) => load(d), { immediate: true })

const plural = (n, word) => (n === 1 ? word : `${word}s`)
</script>
