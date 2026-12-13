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
    <!-- A podium: the winner stands tallest in the middle (the page's order stays 1, 2, 3 for reading). -->
    <div v-else class="dsc-top3">
      <article v-for="(r, i) in list.slice(0, 3)" :key="r.p.id" class="dsc-champ" :class="`p${i + 1}`">
        <span class="dsc-champ-hero">
          <template v-if="i === 0">
            <svg class="dsc-crowned" viewBox="0 0 40 26" role="img" aria-label="Champion"><path d="M2 6l10 8L20 1l8 13 10-8-4 19H6z" /></svg>
            <svg class="dsc-laurel" viewBox="0 0 120 120" aria-hidden="true">
              <g v-for="side in [1, -1]" :key="side" :transform="side < 0 ? 'matrix(-1 0 0 1 120 0)' : undefined">
                <ellipse v-for="leaf in LEAVES" :key="leaf.key" :cx="leaf.x" :cy="leaf.y" rx="7.5" ry="3" :transform="`rotate(${leaf.turn} ${leaf.x} ${leaf.y})`" />
              </g>
            </svg>
          </template>
          <span class="dsc-champ-av"><PlayerAvatar :name="r.p.username" /></span>
          <span class="dsc-place" aria-hidden="true">{{ i + 1 }}</span>
        </span>
        <span class="dsc-champ-name">
          <RouterLink class="dsc-cover" :to="profileTo(r.p)" @click="visit">{{ r.p.displayName }}</RouterLink>
          <PlayerBadge :label="r.p.badge" :claimed="r.p.claimed" />
        </span>
        <span class="dsc-champ-xp">+{{ i === 0 ? r.xp.toLocaleString('en-US') : formatXp(r.xp) }} <small>XP</small></span>
        <span class="dsc-champ-skills">
          <span v-for="s in r.p.gains[period].topSkills || []" :key="s.skill" :title="`${s.skill} +${formatXp(s.xp)}`">
            <img :src="skillIconSrc(s.skill)" :alt="s.skill" width="16" height="16" />+{{ formatXp(s.xp) }}
          </span>
        </span>
        <!-- The leader's record sits in the free top corner, so Today's cards stand no taller than the other periods'. -->
        <span v-if="i === 0 && record.length" class="dsc-champ-tenure"><span v-for="part in record" :key="part">{{ part }}</span></span>
        <span v-if="i > 0 && list[0].xp > r.xp" class="dsc-champ-record">{{ formatXp(list[0].xp - r.xp) }} behind first</span>
        <CheerPill v-if="period === 'day' && day" :key="`${r.p.id}:${day}`" compact source="champions" :player-id="r.p.id" type="day_gain" :value="day" :count="cheers[r.p.id] || 0" :about="`${r.p.displayName} on today's gains`" />
      </article>
    </div>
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
import { BOARD_PERIODS, periodOf, ranked } from '@/utils/discoverBoard'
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
})
defineEmits(['update:period'])

// The winner's laurel: pairs of leaves up one side of the picture (the other side is its mirror image).
const LEAVES = [128, 148, 168, 188, 208, 228].flatMap((deg) =>
  [-1, 1].map((out) => {
    const rad = (deg * Math.PI) / 180
    const r = 52 + out * 4
    return { key: `${deg}:${out}`, x: +(60 + r * Math.cos(rad)).toFixed(1), y: +(60 + r * Math.sin(rad)).toFixed(1), turn: deg + 90 + out * 28 }
  }),
)

const list = computed(() => ranked(props.players, props.period))
const title = computed(() => periodOf(props.period).title)
const word = computed(() => periodOf(props.period).word)
const profileTo = (p) => ({ name: 'playerDetail', params: { username: p.username } })
const visit = () => track('discover_profile_visit', { section: 'champions' })

// "3 hours at the top", "5 days as top gainer", "best +4.1M"
const record = computed(() => {
  const t = props.topGainer
  if (props.period !== 'day' || !t || t.username !== list.value[0]?.p.username) return []
  const parts = []
  if (t.tenure) parts.push(`${t.tenure.text} at the top`)
  if (t.days > 1) parts.push(`${t.days.toLocaleString('en-US')} days as top gainer`)
  if (t.bestXp > 0 && t.days > 1) parts.push(`best +${formatXp(t.bestXp)}`)
  return parts
})
</script>
