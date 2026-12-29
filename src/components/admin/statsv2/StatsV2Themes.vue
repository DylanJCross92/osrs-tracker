<template>
  <div class="sv2-rep">
    <section class="sv2-sec" aria-labelledby="sv2-th-h">
      <StatsV2PageHead title="Themes" :aside="`Last ${rangeText(days)}`" :line="line" />
      <p v-if="error" class="sv2-empty" role="alert">{{ error }}</p>
      <StatsV2Skeleton v-else-if="!stats" :lines="4" label="Loading the theme numbers" />
      <template v-else>
        <StatsV2Figures :items="figures" />

        <h3 class="sv2-sub-h sv2-tr-src-h">From opening the themes to wearing one</h3>
        <ol class="sv2-th-steps">
          <li v-for="(s, i) in steps" :key="s.key">
            <span>{{ s.label }}</span>
            <i class="sv2-bar-track" aria-hidden="true"><u :style="{ width: `${s.width}%` }" /></i>
            <b>{{ fmt(s.people) }}</b>
            <small>{{ i ? `${s.carried}% of the step before` : 'Started here' }}</small>
          </li>
        </ol>
        <p class="sv2-note">Different people at each step. Admins, owners and browsers that ask not to be tracked are not counted.</p>
      </template>
    </section>

    <section v-if="stats" class="sv2-sec sv2-two" aria-label="Which themes">
      <div>
        <h3 class="sv2-sub-h">Worn now</h3>
        <StatsV2Ranking :items="worn" empty="Nobody is wearing a theme yet." :limit="8" />
      </div>
      <div>
        <h3 class="sv2-sub-h">Most tried on</h3>
        <StatsV2Ranking :items="tried" empty="Nobody has tried a theme in this time." :limit="8" />
      </div>
    </section>

    <section v-if="stats" class="sv2-sec" aria-labelledby="sv2-th-players">
      <div class="sv2-sec-head"><h2 id="sv2-th-players" class="sv2-h">Players wearing one</h2></div>
      <p v-if="!stats.players.length" class="sv2-empty">Nobody is wearing a theme yet.</p>
      <ul v-else class="sv2-list">
        <li v-for="p in stats.players.slice(0, limit)" :key="p.username">
          <RouterLink :to="{ name: 'playerDetail', params: { username: p.username } }">{{ p.displayName || p.username }}</RouterLink>
          <span class="sv2-list-num">{{ themeName(p.theme) }}</span>
        </li>
      </ul>
      <button v-if="stats.players.length > limit" type="button" class="sv2-more" @click="limit += 20">Show more</button>
    </section>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { statsApi } from '@/api/stats'
import { themeByKey } from '@/data/profileThemes'
import { count, fmt, rangeText } from '../stats/statsFormat'
import { useStatsLoad } from '../stats/useStatsLoad'
import StatsV2Figures from './StatsV2Figures.vue'
import { num, positive } from './pageLine'
import StatsV2PageHead from './StatsV2PageHead.vue'
import StatsV2Ranking from './StatsV2Ranking.vue'
import StatsV2Skeleton from './StatsV2Skeleton.vue'

// Who tries profile themes, who keeps one, and which ones.
const props = defineProps({ days: { type: Number, required: true }, round: { type: Number, default: 0 } })
const emit = defineEmits(['loaded'])
const { data: stats, error, load } = useStatsLoad((d) => statsApi.themes(d), 'Could not load the theme numbers.')
watch(() => [props.days, props.round], ([d]) => load(d), { immediate: true })
watch(stats, (d) => d && emit('loaded', new Date()))
const limit = ref(20)

const themeName = (key) => themeByKey(key)?.name || (key === 'classic' ? 'Classic gold' : key)
const bars = (rows) => (rows || []).map((r) => ({ key: r.theme, label: themeName(r.theme), value: r.n }))
const worn = computed(() => bars(stats.value?.worn))
const tried = computed(() => bars(stats.value?.triedThemes))
const claimsFromTry = computed(() => stats.value?.steps.find((s) => s.key === 'claimed')?.people || 0)
const figures = computed(() => [
  { label: 'Wearing a theme', value: fmt(stats.value.wearing), sub: `of ${count(stats.value.claimed, 'claimed player')}` },
  { label: 'Tried a theme', value: fmt(stats.value.tried.people), sub: `${fmt(stats.value.tried.visitors)} on unclaimed profiles, ${fmt(stats.value.tried.owners)} on their own` },
  { label: 'Claims from a try-on', value: fmt(claimsFromTry.value), sub: 'started a claim after trying', good: claimsFromTry.value > 0 },
])
const line = computed(() => {
  const s = stats.value
  if (!s) return error.value ? '' : null
  return [num(fmt(s.wearing), positive(s.wearing)), ` ${s.wearing === 1 ? 'player wears' : 'players wear'} a theme, and `, num(fmt(s.tried.people), positive(s.tried.people)), ` ${s.tried.people === 1 ? 'person' : 'people'} tried one in this time.`]
})
const steps = computed(() => {
  const list = stats.value?.steps || []
  const top = Math.max(1, list[0]?.people || 0)
  return list.map((s, i) => ({ ...s, width: s.people ? Math.max(2, (s.people / top) * 100) : 0, carried: i && list[i - 1].people ? Math.min(100, Math.round((s.people / list[i - 1].people) * 100)) : 0 }))
})
</script>
