<!-- The newest activity in one slim line near the top, so the page is seen to be moving before anyone scrolls. The full feed is further down. -->
<template>
  <section v-if="latest.length" class="dsc-now" aria-label="The latest activity">
    <h2><span class="disc-live-dot" aria-hidden="true" />Just happened</h2>
    <TransitionGroup name="dsc-now" tag="ul">
      <li v-for="g in latest" :key="g.key">
        <RouterLink :to="{ name: 'playerDetail', params: { username: g.username } }">
          <img v-if="skillOf(g)" :src="skillIconSrc(skillOf(g))" alt="" width="20" height="20" />
          <span v-else class="dsc-now-glyph" :class="g.kind" aria-hidden="true">{{ g.kind === 'gain' ? '▲' : '★' }}</span>
          <span class="dsc-now-text">
            <b>{{ g.displayName }}</b>
            <template v-if="g.levels.length">{{ g.maxes.length && g.maxes.length === g.levels.length ? ' hit ' : ' reached ' }}<em :class="{ gold: g.maxes.length }">{{ levelsText(g) }}</em></template>
            <template v-else-if="g.gain"> gained <em class="stat-gain">+{{ formatXp(g.gain.xp) }} XP</em></template>
            <template v-else> unlocked <em class="gold">{{ g.milestones[0]?.title }}</em></template>
          </span>
          <time>{{ ago(g.at) }}</time>
        </RouterLink>
      </li>
    </TransitionGroup>
    <button type="button" class="dsc-now-all" @click="$emit('all')">All activity&nbsp;↓</button>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { groupActivity, levelsText } from '@/utils/activityGroups'
import { formatXp, skillIconSrc } from '@/utils/osrsSkills'

const props = defineProps({
  events: { type: Array, default: () => [] }, // the feed's events, newest first
  ago: { type: Function, required: true },
})
defineEmits(['all'])

// The newest line of three different players: one busy player does not fill the whole row.
const latest = computed(() => {
  const seen = new Set()
  return groupActivity(props.events)
    .filter((g) => !seen.has(g.username) && seen.add(g.username))
    .slice(0, 3)
})
const skillOf = (g) => g.levels[0]?.skill || g.single?.skill || ''
</script>
