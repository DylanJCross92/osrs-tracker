<template>
  <p v-if="pace" class="dash-pace">
    <span class="dash-pace-avg"><b>{{ formatXp(Math.round(pace.avg)) }} XP</b> a day this week</span>
    <span v-if="pace.change != null && Math.abs(pace.change) >= 3" class="dash-pace-vs" :class="pace.change > 0 ? 'is-up' : 'is-down'">
      {{ pace.change > 0 ? '▲' : '▼' }} {{ Math.abs(pace.change) }}% {{ pace.change > 0 ? 'up on' : 'down on' }} last week
    </span>
    <span v-if="pace.next" class="dash-pace-next">
      <img :src="skillIconSrc(pace.next.skill)" alt="" width="16" height="16" />At this pace: <b>99 {{ pace.next.skill }}</b> {{ when }}
    </span>
  </p>
</template>

<script setup>
import { computed } from 'vue'
import { weeklyPace } from '@/utils/weekPace'
import { formatXp, skillIconSrc } from '@/utils/osrsSkills'

// `tracked` are the player's tracked snapshots (oldest first), `latest` their newest stats.
const props = defineProps({ tracked: { type: Array, required: true }, latest: { type: Object, default: null } })
const pace = computed(() => weeklyPace({ tracked: props.tracked, latest: props.latest }))
// "on Dec 14" for a date this year, "in Mar 2027" once it is further off than a few months.
const when = computed(() => {
  const n = pace.value?.next
  if (!n) return ''
  if (n.days < 100) return `on ${n.date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`
  return `in ${n.date.toLocaleDateString(undefined, { month: 'short', year: 'numeric' })}`
})
</script>
