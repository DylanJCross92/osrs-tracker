<template>
  <section id="champions" class="dsc-sec" aria-labelledby="dsc-champions-h">
    <div class="dsc-sec-head">
      <h2 id="dsc-champions-h"><span><span class="dsc-when">{{ title.replace('champions', '') }}</span>champions</span></h2>
      <div class="dsc-seg" role="group" aria-label="Period">
        <button v-for="p in BOARD_PERIODS" :key="p.key" type="button" :aria-pressed="p.key === period" @click="$emit('update:period', p.key)">{{ p.label }}</button>
      </div>
    </div>

    <div v-if="loading" class="dsc-top3 dsc-sk" aria-busy="true" aria-label="Loading the champions">
      <div v-for="i in 3" :key="i" class="dsc-champ" :class="`p${i}`" />
    </div>
    <p v-else-if="!list.length" class="dsc-empty">Nobody has gained XP {{ word }} yet. Train now and the top spot is yours.</p>
    <template v-else>
      <div class="dsc-top3">
        <article v-for="(r, i) in list.slice(0, 3)" :key="r.p.id" class="dsc-champ" :class="`p${i + 1}`">
          <span class="dsc-place" aria-hidden="true">{{ i + 1 }}</span>
          <span class="dsc-champ-av"><PlayerAvatar :name="r.p.username" /></span>
          <span class="dsc-champ-who">
            <span class="dsc-champ-name">
              <svg v-if="i === 0" viewBox="0 0 40 26" role="img" aria-label="Champion"><path d="M2 6l10 8L20 1l8 13 10-8-4 19H6z" /></svg>
              <RouterLink class="dsc-cover" :to="profileTo(r.p)" @click="visit">{{ r.p.displayName }}</RouterLink>
              <PlayerBadge :label="r.p.badge" :claimed="r.p.claimed" />
            </span>
            <span class="dsc-champ-xp">+{{ i === 0 ? r.xp.toLocaleString('en-US') : formatXp(r.xp) }}<span class="sr-only"> XP</span></span>
            <span class="dsc-champ-skills">
              <img v-for="s in r.p.gains[period].topSkills || []" :key="s.skill" :src="skillIconSrc(s.skill)" :alt="s.skill" :title="`${s.skill} +${formatXp(s.xp)}`" width="16" height="16" />
            </span>
            <span v-if="i === 0 && record" class="dsc-champ-record">{{ record }}</span>
          </span>
          <CheerPill v-if="period === 'day' && day" :key="`${r.p.id}:${day}`" compact source="champions" :player-id="r.p.id" type="day_gain" :value="day" :count="cheers[r.p.id] || 0" :about="`${r.p.displayName} on today's gains`" />
        </article>
      </div>
      <ol class="dsc-chase" start="4">
        <li v-for="(r, i) in list.slice(3, 10)" :key="r.p.id">
          <span class="dsc-chase-rank">{{ i + 4 }}</span>
          <RouterLink class="dsc-cover" :to="profileTo(r.p)" @click="visit">{{ r.p.displayName }}</RouterLink>
          <span class="dsc-up">+{{ formatXp(r.xp) }}</span>
        </li>
        <!-- Your own place when it is further down; without a player, the way in. -->
        <li v-if="mine >= 10" class="dsc-chase-you">
          <span class="dsc-chase-rank">{{ mine + 1 }}</span>
          <RouterLink class="dsc-cover" :to="profileTo(list[mine].p)" @click="visit">You</RouterLink>
          <span class="dsc-up">+{{ formatXp(list[mine].xp) }}</span>
        </li>
        <li v-else-if="!me && list.length >= 10" class="dsc-chase-you">
          <span class="dsc-chase-rank">?</span>
          <button type="button" class="dsc-cover" @click="$emit('spot')">Your spot?</button>
          <span class="dsc-up" title="XP needed to enter the top 10">{{ formatXp(list[9].xp) }}</span>
        </li>
      </ol>
    </template>
    <p class="dsc-note">
      Ranked among OSRS accounts tracked by TickGains.
      <RouterLink :to="{ name: 'leaderboard', query: { mode: 'gains', period, skill: 'Overall' } }">Full leaderboard →</RouterLink>
    </p>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import PlayerBadge from '@/components/PlayerBadge.vue'
import CheerPill from '@/components/CheerPill.vue'
import { BOARD_PERIODS, findPlayer, periodOf, ranked } from '@/utils/discoverBoard'
import { formatXp, skillIconSrc } from '@/utils/osrsSkills'
import { track } from '@/utils/analytics'

const props = defineProps({
  players: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  period: { type: String, default: 'day' },
  // Today's leader's record as top gainer: { username, days, bestXp, tenure }.
  topGainer: { type: Object, default: null },
  // Congratulations given to today's top three: { playerId: count }, and the game day they are for.
  cheers: { type: Object, default: () => ({}) },
  day: { type: Number, default: 0 },
  // The visitor's own player, when the site knows it.
  me: { type: String, default: '' },
})
defineEmits(['update:period', 'spot'])

const list = computed(() => ranked(props.players, props.period))
// Where the visitor is on this list (0 is first), or -1.
const mine = computed(() => {
  const p = findPlayer(props.players, props.me)
  return p ? list.value.findIndex((r) => r.p.id === p.id) : -1
})
const title = computed(() => periodOf(props.period).title)
const word = computed(() => periodOf(props.period).word)
const profileTo = (p) => ({ name: 'playerDetail', params: { username: p.username } })
const visit = () => track('discover_profile_visit', { section: 'champions' })

// "3 hours at the top · 5 days as top gainer · best day +4.1M"
const record = computed(() => {
  const t = props.topGainer
  if (props.period !== 'day' || !t || t.username !== list.value[0]?.p.username) return ''
  const parts = []
  if (t.tenure) parts.push(`${t.tenure.text} at the top`)
  if (t.days > 1) parts.push(`${t.days.toLocaleString('en-US')} days as top gainer`)
  if (t.bestXp > 0 && t.days > 1) parts.push(`best +${formatXp(t.bestXp)}`)
  return parts.join(' · ')
})
</script>
