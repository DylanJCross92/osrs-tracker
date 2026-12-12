<template>
  <div v-if="hasSkills" class="trk-plan">
    <template v-if="goals.length">
      <button type="button" class="btn btn-primary" aria-haspopup="dialog" @click="openPlan">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="0.8" fill="currentColor" /></svg>
        Plan these levels
      </button>
      <span class="trk-plan-note">
        A plan for the {{ goals.length }} skill{{ goals.length === 1 ? '' : 's' }} you still need to train<template v-if="req.quests.length">, including what {{ plural(req.quests.length, 'quest') }} first need</template>.
        <template v-if="!player">It starts every skill from level 1: add your name under "What to do next" for your own levels.</template>
      </span>
    </template>
    <p v-else class="trk-plan-done"><span aria-hidden="true">✓</span> You already have every level this needs<template v-if="req.quests.length">, including for the quests first</template>.</p>
    <Teleport v-if="shown" to="body">
      <div class="modal-overlay qpm-overlay" @pointerdown.self="shown = false">
        <div class="modal-card qpm-card pl-card" role="dialog" aria-modal="true" :aria-label="title">
          <div class="share-modal-header">
            <span class="qpm-kicker">Plan these levels</span>
            <button class="btn-text" type="button" aria-label="Close" @click="shown = false">✕</button>
          </div>
          <h3 class="pl-title">{{ title }}</h3>
          <p class="pl-sum">
            <span><b>{{ rows.length }}</b> {{ rows.length === 1 ? 'skill' : 'skills' }} to train</span>
            <span>about <b>{{ formatSkillHours(totalHours) }}</b> of skilling</span>
            <span><b>{{ formatXp(totalXp) }}</b> XP</span>
          </p>
          <ul class="pl-rows">
            <li v-for="r in rows" :key="r.skill">
              <img :src="skillIconSrc(r.skill)" :alt="r.skill" width="24" height="24" />
              <span class="pl-skill"><b>{{ r.skill }}</b><small>Level {{ r.from }} <span aria-hidden="true">→</span> <i>{{ r.to }}</i></small></span>
              <span class="pl-xp">{{ formatXp(r.xp) }} XP</span>
              <span class="pl-hours">{{ formatSkillHours(r.hours) }}</span>
            </li>
          </ul>
          <p class="pl-note">
            The fastest way to each level, at the planner's usual rates<template v-if="req.quests.length">, including what {{ plural(req.quests.length, 'quest') }} first need</template>.
            <template v-if="!player">It starts every skill from level 1: add your name for your own levels.</template>
          </p>
          <div class="pl-foot">
            <RouterLink class="btn btn-primary" :to="{ name: 'plannerNew', query }" @click="track('tracker_plan_levels', { kind, to: 'planner' })">Open it in the planner</RouterLink>
            <button class="btn btn-ghost" type="button" @click="shown = false">Close</button>
          </div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useTrackerPlayer } from '@/composables/useTrackerPlayer'
import { goalsForLevels, planQuery } from '@/utils/requirementPlan'
import { track } from '@/utils/analytics'
import { formatSkillHours, skillingBreakdown } from '@/utils/skillingTime'
import { formatXp, skillIconSrc } from '@/utils/osrsSkills'

// "Plan these levels": shows the plan over the page, skill by skill, without leaving it, with a link to open it in the planner (a goal for every skill a quest or diary tier needs (and the quests it needs first), from the player's
// own XP when one is loaded). req: { skills, quests } from utils/requirementPlan.js.
const props = defineProps({ req: { type: Object, required: true }, kind: { type: String, default: 'quest' }, name: { type: String, default: '' } })
const { player, xp } = useTrackerPlayer()

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`
const hasSkills = computed(() => Object.keys(props.req.skills).length > 0)
const goals = computed(() => goalsForLevels(props.req.skills, xp.value))
const query = computed(() => planQuery({ goals: goals.value, username: player.value?.username || '', name: props.name }))
const shown = ref(false)
const title = computed(() => props.name.replace(/ levels$/, '') || 'The levels you need')
// The skill-by-skill plan is worked out when the window opens, not for every quest on the page.
const plan = computed(() => (shown.value ? skillingBreakdown(props.req.skills, xp.value) : { rows: [], totalHours: 0, totalXp: 0 }))
const rows = computed(() => plan.value.rows)
const totalHours = computed(() => plan.value.totalHours)
const totalXp = computed(() => plan.value.totalXp)
function openPlan() {
  shown.value = true
  track('tracker_plan_levels', { kind: props.kind, to: 'modal' })
}
const onKey = (e) => e.key === 'Escape' && (shown.value = false)
watch(shown, (on) => (on ? document.addEventListener('keydown', onKey) : document.removeEventListener('keydown', onKey)))
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
</script>
