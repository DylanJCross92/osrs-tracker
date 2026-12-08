<template>
  <div class="pg-plan-view">
    <button class="btn-text pg-back" type="button" @click="$emit('back')">← All plans</button>

    <article class="card pg-hero">
      <div class="pg-hero-top">
        <div class="pg-hero-text">
          <p class="pg-kicker">{{ isOwner ? 'Your plan' : `${displayName}'s plan` }}<template v-if="plan.inHeader"> · Profile goal</template></p>
          <h3 class="pg-plan-name">{{ plan.name }}</h3>
          <p v-if="plan.origin" class="pg-credit">
            Based on <RouterLink :to="originLink(plan.origin, true)">{{ plan.origin.planName || 'a plan' }}</RouterLink>
            by <RouterLink :to="originLink(plan.origin, false)">{{ plan.origin.displayName }}</RouterLink>
          </p>
        </div>
        <div class="pg-hero-pct">
          <b>{{ progress.pctText }}</b>
          <span>{{ progress.done }} of {{ progress.total }} {{ progress.total === 1 ? 'skill' : 'skills' }} reached</span>
        </div>
      </div>
      <div class="level-progress-track"><div class="level-progress-fill" :style="{ width: `${progress.pct}%` }" /></div>

      <div v-if="tiles.length" class="plan-tiles pg-tiles">
        <div v-for="t in tiles" :key="t.label" class="plan-tile"><span>{{ t.label }}</span><b>{{ t.value }}</b><small>{{ t.note }}</small></div>
      </div>

      <div class="pg-hero-actions">
        <button v-if="canUse" class="btn btn-primary" type="button" @click="useIt">Use this plan</button>
        <RouterLink v-if="isOwner" class="btn btn-ghost" :to="{ name: 'plannerPlan', params: { id: plan.planId } }" @click="track('profile_goals_plan_click', { owner: true })">Open in the planner <span aria-hidden="true">→</span></RouterLink>
        <RouterLink v-else-if="!canUse" class="btn btn-ghost" :to="{ name: 'planner', query: { u: username } }" @click="track('profile_goals_plan_click', { owner: false })">Plan {{ displayName }}'s next goals <span aria-hidden="true">→</span></RouterLink>
      </div>
    </article>

    <!-- The training path: the whole plan in the planner's own design when it is shown, otherwise what the profile knows -->
    <section class="pg-block" aria-labelledby="pg-path-h">
      <h3 id="pg-path-h" class="sec-title">Training path</h3>
      <PlanDetails v-if="canSeeFull" :plan="plan.snapshot.plan" mode="live" :rsn="username" heading="" note="Estimates only: time and gp come from community rates and assume the plan owner's choices." hide-tiles />
      <ul v-else-if="goalCards.length" class="pg-cards">
        <li v-for="g in goalCards" :key="g.id" class="card pg-card" :class="{ 'is-done': g.reached }">
          <div class="pg-card-top">
            <img :src="skillIconSrc(g.skill)" alt="" width="30" height="30" />
            <span class="pg-card-title"><b>{{ g.skill }}</b><small>{{ g.title }}</small></span>
            <span v-if="g.reached" class="pg-done">Reached</span>
            <span class="pg-pct">{{ g.percent }}%</span>
          </div>
          <div class="level-progress-track"><div class="level-progress-fill" :style="{ width: `${g.percent}%` }" /></div>
          <p class="pg-meta">{{ g.reached ? 'Goal reached!' : `${formatXp(g.currentXp)} of ${formatXp(g.targetXp)} XP · ${formatXp(g.remainingXp)} to go` }}<button class="btn-text pg-share" type="button" @click="$emit('share', g)">Share</button></p>
        </li>
      </ul>
      <p v-else class="card pg-empty">{{ displayName }} has not shared the details of this plan.</p>
    </section>

    <!-- The owner decides what visitors can do -->
    <section v-if="isOwner" class="card pg-access" aria-labelledby="pg-access-h">
      <h3 id="pg-access-h" class="pg-access-h">Who can see and use this plan</h3>
      <p v-if="!plan.hasPlan" class="pg-publish">
        <span>Only the progress is public so far. To let people see the whole plan or use it, publish the full plan first.</span>
        <button class="btn btn-primary" type="button" :disabled="busy || !savedPlan" @click="publishNow">Publish the whole plan</button>
        <small v-if="!savedPlan">Open the plan in the planner on the device you made it on, then come back here.</small>
      </p>
      <ul class="pg-switches">
        <li v-for="o in options" :key="o.key">
          <label class="pg-switch" :class="{ 'is-off': !plan.hasPlan && o.needsPlan }">
            <span class="pg-switch-text"><b>{{ o.label }}</b><small>{{ o.hint }}</small></span>
            <input type="checkbox" :checked="plan[o.key]" :disabled="busy || (!plan.hasPlan && o.needsPlan)" @change="setOption(o.key, $event.target.checked)" />
            <span class="pg-switch-ui" aria-hidden="true" />
          </label>
        </li>
      </ul>
      <button class="btn-text pg-del" type="button" :disabled="busy" @click="removeIt">Hide this plan from my profile</button>
      <p v-if="error" class="auth-error" role="alert">{{ error }}</p>
    </section>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import PlanDetails from '@/components/planner/PlanDetails.vue'
import { ApiError } from '@/api/client'
import { goalsApi } from '@/api/goals'
import { formatXp, skillIconSrc } from '@/utils/osrsSkills'
import { formatHours, formatNum } from '@/utils/planner'
import { listSavedPlans, profilePlanPayload } from '@/utils/plannerTools'
import { hidePlan, unhidePlan } from '@/utils/profileHidden'
import { track } from '@/utils/analytics'
import { profilePlanProgress } from '@/utils/profilePlans'

// One plan shown on a profile, opened: its figures, the training path in the planner's own design (when the owner shows it), a way to use it, and, for the owner,
// who may see and use it. `plan` is an item of the profile's shown plans; `goals` the profile's goals (the goal plan's progress, when the details are not shown).
const props = defineProps({
  username: { type: String, required: true },
  displayName: { type: String, required: true },
  plan: { type: Object, required: true },
  goals: { type: Array, default: () => [] },
  isOwner: { type: Boolean, default: false },
  // The profile player's newest snapshot and snapshots (oldest first), to measure the plan against.
  latest: { type: Object, default: null },
  history: { type: Array, default: null },
})
// `update` carries what the server answered: { goals, plan, plans }.
const emit = defineEmits(['back', 'update', 'share'])
const router = useRouter()
const busy = ref(false)
const error = ref('')
const message = (err) => (err instanceof ApiError ? err.message : 'Something went wrong, please try again.')

const progress = computed(() => profilePlanProgress(props.plan, props.latest, props.history))
const canSeeFull = computed(() => !!props.plan.snapshot && (props.isOwner || props.plan.showFull))
const canUse = computed(() => !!props.plan.snapshot && !props.isOwner && props.plan.allowUse)
const goalCards = computed(() => (props.plan.isGoal ? props.goals.filter((g) => g.fromPlan) : []))
const originLink = (o, toPlan) => ({ name: 'playerDetail', params: { username: o.username }, query: toPlan ? (o.planId ? { tab: 'goals', plan: o.planId } : { tab: 'goals' }) : {} })

// The figures: from the plan's own estimates, once the plan itself is there to read.
const tiles = computed(() => {
  const s = props.plan.snapshot?.summary
  const out = []
  if (s && canSeeFull.value) {
    if (s.totalHours != null) out.push({ label: 'Training time', value: formatHours(s.totalHours), note: s.days != null && props.plan.snapshot.plan.hoursPerDay ? `${s.days.toLocaleString('en-US')} day${s.days === 1 ? '' : 's'} at ${props.plan.snapshot.plan.hoursPerDay} h/day` : '' })
    if (s.totalXp) out.push({ label: 'XP to gain', value: formatNum(s.totalXp), note: `${props.plan.count} ${props.plan.count === 1 ? 'skill' : 'skills'}` })
  }
  if (props.plan.usage) {
    out.push({ label: 'Using this plan', value: String(props.plan.usage.using), note: `${props.plan.usage.using === 1 ? 'person' : 'people'} right now` })
    out.push({ label: 'Finished it', value: String(props.plan.usage.completed), note: `${props.plan.usage.completed === 1 ? 'person' : 'people'} so far` })
  }
  return out
})

function useIt() {
  track('profile_plan_use', { goals: props.plan.count })
  router.push({ name: 'plannerNew', query: { fromProfile: props.username, plan: props.plan.planId } })
}

// --- The owner's choices ------------------------------------------------------------------------------------------------
const options = [
  { key: 'showFull', needsPlan: true, label: 'Show the full plan', hint: 'Visitors can open the route, steps, time and GP, not just the progress.' },
  { key: 'allowUse', needsPlan: true, label: 'Let people use it', hint: 'They get their own copy, worked out from their own stats. You are credited on it.' },
  { key: 'showUsage', needsPlan: false, label: 'Show how many use it', hint: 'Shows how many people use this plan and how many have finished it.' },
]
async function run(fn) {
  busy.value = true
  error.value = ''
  try {
    emit('update', await fn())
  } catch (err) {
    error.value = message(err)
  } finally {
    busy.value = false
  }
}
const setOption = (key, value) => run(() => goalsApi.setPlanSettings(props.username, props.plan.planId, { [key]: value }))
// The plan in this browser's saved plans, which the whole plan can be published from.
const savedPlan = computed(() => listSavedPlans().find((p) => p.id === props.plan.planId) || null)
const publishNow = () => savedPlan.value && (unhidePlan(props.plan.planId), run(() => goalsApi.setPlan(props.username, profilePlanPayload(savedPlan.value))))
async function removeIt() {
  if (!window.confirm(`Hide "${props.plan.name}" from your profile? The plan itself stays in the planner.`)) return
  await run(() => goalsApi.removePlan(props.username, props.plan.planId))
  // Plans show by default, so a hidden one is remembered and not put back.
  hidePlan(props.plan.planId)
  emit('back')
}
</script>
