<template>
  <!-- The goal beside the name on a wide screen, in the skill's own colour: what and by when, then the road from the level it started at, through the level now,
       to the goal. Pressing it shows how to get there (GoalPathModal). -->
  <button type="button" class="ph-goal" :style="{ '--skill': color, '--at': goal.pct + '%', '--pct': goal.pct / 100 }" :aria-label="label" @click="$emit('open')">
    <span class="phg-tag" aria-hidden="true">Goal</span>
    <span class="phg-head">
      <span v-if="goal.skill" class="phg-icon"><img :src="skillIconSrc(goal.skill)" alt="" width="24" height="24" /></span>
      <span class="phg-name">
        <b>{{ goal.title }}</b>
        <span v-if="goal.date || goal.count > 1">
          <template v-if="goal.date">by <strong>{{ goal.date }}</strong></template>
          <template v-if="goal.date && goal.count > 1"> · </template>
          <template v-if="goal.count > 1">{{ goal.done }} of {{ goal.count }} done</template>
        </span>
      </span>
    </span>
    <span class="phg-bar" aria-hidden="true"><i /><em>{{ goal.current }}</em></span>
    <span v-if="goal.start || goal.target" class="phg-ends">
      <span v-if="goal.start">Started at <b>{{ goal.start }}</b></span>
      <span v-if="goal.target" class="phg-end">Goal <b>{{ goal.target }}</b></span>
    </span>
  </button>
</template>

<script setup>
import { computed } from 'vue'
import { SKILL_COLORS } from '@/data/skillColors'
import { skillIconSrc } from '@/utils/osrsSkills'

const props = defineProps({
  // See utils/headerGoal.js.
  goal: { type: Object, required: true },
})
defineEmits(['open'])

const color = computed(() => SKILL_COLORS[props.goal.skill] || 'var(--gold-bright)')
const label = computed(() => {
  const g = props.goal
  return `Goal: ${g.title}${g.date ? ` by ${g.date}` : ''}. ${g.start ? `Started at ${g.start}. ` : ''}${g.current}${g.target ? ' now' : ''}. ${g.path ? 'See how to get there' : 'Open goals'}`
})
</script>
