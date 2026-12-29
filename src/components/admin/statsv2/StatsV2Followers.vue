<template>
  <div class="sv2-rep">
    <section class="sv2-sec" aria-labelledby="sv2-fo-h">
      <StatsV2PageHead title="Most followed" :aside="`Top 50 · last ${rangeText(days)}`" :line="line" />
      <p v-if="error" class="sv2-empty" role="alert">{{ error }}</p>
      <StatsV2Skeleton v-else-if="!data" :lines="6" label="Loading the followers" />
      <p v-else-if="!data.players.length" class="sv2-empty">Nobody has been followed yet.</p>
      <template v-else>
        <StatsV2Figures :items="figures" />
        <ol class="sv2-fol">
          <li v-for="(p, i) in data.players" :key="characterKey(p)">
            <RouterLink class="sv2-fol-row" :to="profileLocation(p)">
              <span class="sv2-fol-rank">{{ i + 1 }}</span>
              <span class="adm-av" aria-hidden="true"><PlayerAvatar :name="p.username" /></span>
              <span class="sv2-fol-name"><b>{{ p.displayName }}</b><PlayerBadge :label="p.badge" :claimed="p.claimed" /><HardcoreTag v-if="p.mode === 'hardcore'" short /></span>
              <span class="sv2-list-num">{{ fmt(p.followers) }}<small :class="{ 'sv2-up': p.added }">{{ p.added ? `+${fmt(p.added)}` : 'none new' }}</small></span>
            </RouterLink>
          </li>
        </ol>
        <p class="sv2-note">Only follows from signed-in accounts are counted. People who follow while signed out keep that list in their own browser.</p>
      </template>
    </section>
  </div>
</template>

<script setup>
import { computed, watch } from 'vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import PlayerBadge from '@/components/PlayerBadge.vue'
import HardcoreTag from '@/components/HardcoreTag.vue'
import { statsApi } from '@/api/stats'
import { characterKey, profileLocation } from '@/utils/characters'
import { fmt, rangeText } from '../stats/statsFormat'
import { useStatsLoad } from '../stats/useStatsLoad'
import StatsV2Figures from './StatsV2Figures.vue'
import { num, positive } from './pageLine'
import StatsV2PageHead from './StatsV2PageHead.vue'
import StatsV2Skeleton from './StatsV2Skeleton.vue'

const props = defineProps({ days: { type: Number, required: true }, round: { type: Number, default: 0 } })
const emit = defineEmits(['loaded'])
const { data, error, load } = useStatsLoad((d) => statsApi.followers(d), 'Could not load the followers.')
watch(() => [props.days, props.round], ([d]) => load(d), { immediate: true })
watch(data, (d) => d && emit('loaded', new Date()))
const line = computed(() => {
  if (!data.value) return error.value ? '' : null
  const top = data.value.players[0]
  if (!top) return ''
  return [num(fmt(data.value.totals.follows), positive(data.value.totals.follows)), ' follows from ', num(fmt(data.value.totals.accounts)), ' accounts, ', num(top.displayName), ' the most followed with ', num(fmt(top.followers)), '.']
})
const figures = computed(() => [
  { label: 'Follows', value: fmt(data.value.totals.follows), sub: 'in all' },
  { label: 'Accounts following', value: fmt(data.value.totals.accounts), sub: 'signed-in accounts' },
  { label: `New in ${rangeText(props.days)}`, value: fmt(data.value.players.reduce((s, p) => s + (p.added || 0), 0)), sub: 'among the top 50' },
])
</script>
