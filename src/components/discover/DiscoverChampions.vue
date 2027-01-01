<template>
  <section id="champions" class="dsc-sec" aria-labelledby="dsc-champions-h">
    <div class="dsc-sec-head"><h2 id="dsc-champions-h">Champions</h2></div>

    <!-- Three plain lists side by side: the top three XP gainers today, this week and this month. -->
    <div class="dsc-trio">
      <div v-for="col in columns" :key="col.key" class="dsc-col" :class="`is-${col.key}`">
        <header class="dsc-col-head">
          <h3>{{ col.label }}</h3>
          <RouterLink :to="{ name: 'leaderboard', query: { mode: 'gains', period: col.key, skill: 'Overall' } }">Leaderboard →</RouterLink>
        </header>
        <ol v-if="loading" class="dsc-board dsc-sk" aria-busy="true" :aria-label="`Loading ${col.label.toLowerCase()}’s champions`">
          <li v-for="i in 3" :key="i" class="dsc-row" :class="`p${i}`" />
        </ol>
        <p v-else-if="!col.rows.length" class="dsc-empty">Nobody has gained XP {{ col.word }} yet.</p>
        <ol v-else class="dsc-board">
          <li v-for="(r, i) in col.rows" :key="r.p.id" class="dsc-row" :class="`p${i + 1}`" :title="i === 0 && col.note ? `${r.p.displayName}: ${col.note}` : undefined">
            <span class="dsc-row-place" aria-hidden="true">{{ i + 1 }}</span>
            <span class="dsc-row-av"><PlayerAvatar :name="r.p.username" /></span>
            <span class="dsc-row-main">
              <span class="dsc-row-name">
                <RouterLink class="dsc-cover" :to="profileTo(r.p)" @click="visit">{{ r.p.displayName }}</RouterLink>
                <PlayerBadge :label="r.p.badge" :claimed="r.p.claimed" /><RelationMark :name="r.p.username || r.p.displayName" />
              </span>
              <small class="dsc-row-sub">
                <span v-if="topSkill(r, col.key)" class="dsc-row-skill" :title="`${topSkill(r, col.key).skill} +${formatXp(topSkill(r, col.key).xp)}`"><img :src="skillIconSrc(topSkill(r, col.key).skill)" alt="" width="14" height="14" />{{ topSkill(r, col.key).skill }}</span>
              </small>
            </span>
            <span class="dsc-row-xp">+{{ formatXp(r.xp) }} <small>XP</small></span>
            <CheerPill v-if="col.key === 'day' && day" :key="`${r.p.id}:${day}`" compact source="champions" :player-id="r.p.id" type="day_gain" :value="day" :count="cheers[r.p.id] || 0" :about="`${r.p.displayName} on today's gains`" />
          </li>
        </ol>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import PlayerBadge from '@/components/PlayerBadge.vue'
import RelationMark from '@/components/RelationMark.vue'
import CheerPill from '@/components/CheerPill.vue'
import { BOARD_PERIODS, ranked } from '@/utils/discoverBoard'
import { formatXp, skillIconSrc } from '@/utils/osrsSkills'
import { track } from '@/utils/analytics'

const props = defineProps({
  players: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  // Today's leader's record as top gainer: { username, days, bestXp, tenure }.
  topGainer: { type: Object, default: null },
  // Congratulations given to today's top three: { playerId: count }, and the game day they are for.
  cheers: { type: Object, default: () => ({}) },
  day: { type: Number, default: 0 },
})

const profileTo = (p) => ({ name: 'playerDetail', params: { username: p.username } })
const visit = () => track('discover_profile_visit', { section: 'champions' })
const topSkill = (r, key) => (r.p.gains[key].topSkills || [])[0] || null

// The leader's record as top gainer (Today only): "3 days at the top".
const record = computed(() => {
  const t = props.topGainer
  const leader = ranked(props.players, 'day')[0]
  return t && leader && t.username === leader.p.username && t.tenure ? `${t.tenure.text} at the top` : ''
})
const LABELS = { day: 'Today', week: 'This week', month: 'This month' }
const columns = computed(() => BOARD_PERIODS.map((p) => ({ key: p.key, label: LABELS[p.key], word: p.word, rows: ranked(props.players, p.key).slice(0, 3), note: p.key === 'day' ? record.value : '' })))
</script>
