<template>
  <div class="plan-details">
    <div v-if="!hideTiles" class="plan-tiles">
      <div class="plan-tile"><span>Training time</span><b>{{ formatHours(totals.totalHours) }}</b><small>{{ totals.days == null ? '' : `${totals.days.toLocaleString('en-US')} day${totals.days === 1 ? '' : 's'} at ${plan.hoursPerDay} h/day` }}</small><small v-if="typicalExtra > 0.05" class="plan-typical" title="The time above is the best case the wiki gives for these methods. A typical player is slower: this is our estimate.">about {{ formatHours(totals.totalHours + typicalExtra) }} at a typical pace</small></div>
      <div class="plan-tile">
        <span>Net GP</span>
        <b :class="gpClass(totals.netGp)">{{ totals.netGp == null ? 'No GP data' : formatGp(totals.netGp) }}</b>
        <small>{{ totals.netGp == null ? '' : totals.netGp >= 0 ? 'estimated profit' : 'estimated cost' }}</small>
      </div>
      <div class="plan-tile"><span>XP to gain</span><b>{{ formatNum(xpToGain) }}</b><small>{{ plan.goals.length }} skill{{ plan.goals.length === 1 ? '' : 's' }}{{ hitpointsXp ? `, plus ${formatXp(hitpointsXp)} Hitpoints xp` : '' }}</small></div>
    </div>

    <PlannerProgress v-if="progress" readonly :progress="progress" :updated-at="player?.latest?.capturedAt || ''" :baseline-at="plan.statsAt || ''" :hours-per-day="plan.hoursPerDay" />
    <p v-else-if="mode === 'live'" class="planner-hint">Live progress needs {{ rsn }} to be tracked on TickGains. Showing the plan as it was made.</p>

    <h2 v-if="heading" class="sp-goals-title sec-title">{{ heading }}</h2>
    <ol class="sp-goals">
      <li v-for="(g, i) in plan.goals" :key="g.skill" class="sp-goal" :class="{ done: progress?.per[i]?.done }">
        <div class="sp-goal-head">
          <span class="sp-order">{{ i + 1 }}</span>
          <img :src="skillIconSrc(g.skill)" :alt="g.skill" width="28" height="28" />
          <span class="sp-goal-title">
            <b>{{ g.skill }}</b>
            <em>{{ levelAtXp(g.currentXp, true) }} → {{ levelAtXp(g.targetXp, true) }}</em>
          </span>
          <span class="sp-goal-method">{{ methodText(g, shown[i]) }}</span>
          <span class="sp-goal-nums">
            <span><small>Time</small>{{ shown[i].remainingXp === 0 && !shown[i].questList?.length ? 'Done' : formatHours(shown[i].hours) }}</span>
            <span><small>Net GP</small><b :class="gpClass(shown[i].netGp)">{{ shown[i].netGp == null ? '-' : formatGp(shown[i].netGp) }}</b></span>
            <span v-if="timeline.entries[i]?.endDate"><small>Done by</small>{{ fmtDate(timeline.entries[i].endDate) }}</span>
          </span>
        </div>
        <span v-if="progress" class="sp-goal-bar" aria-hidden="true"><i :style="{ width: progress.per[i].pct * 100 + '%' }" /></span>
        <details v-if="shown[i].segments.length" class="sp-steps">
          <summary>Steps</summary>
          <PlannerRoute :segments="shown[i].segments" />
        </details>
      </li>
    </ol>
    <p v-if="note" class="planner-hint">{{ note }}</p>
  </div>
</template>

<script setup>
import { computed, onMounted } from 'vue'
import PlannerProgress from '@/components/planner/PlannerProgress.vue'
import PlannerRoute from '@/components/planner/PlannerRoute.vue'
import { usePlayersStore } from '@/stores/players'
import { getMethod } from '@/data/trainingMethods'
import { typicalExtraHours } from '@/utils/methodRates'
import { formatXp, skillIconSrc } from '@/utils/osrsSkills'
import { formatGp, formatHours, formatNum, isAuto, levelAtXp, planGoal, planTotals } from '@/utils/planner'
import { STRATEGY_LABELS, buildProgress, buildTimeline, liveGoalFor, resolveGoal } from '@/utils/plannerTools'
import { useLivePrices } from '@/composables/useLivePrices'

// A shared plan in the planner's own design: the time, gp and xp tiles, each goal in training order with its method and numbers, and the steps of its route.
// With `mode` 'live' and the owner tracked on the site it also shows their progress, worked out the same way as in the planner. The pieces are read-only.
const props = defineProps({
  // The plan: { hoursPerDay, globalStrategy, gpValue, statsAt, goals: [{ skill, currentXp, targetXp, methodId, ... }] }.
  plan: { type: Object, required: true },
  mode: { type: String, default: 'static' },
  // The player whose progress to show (live mode).
  rsn: { type: String, default: '' },
  heading: { type: String, default: 'Goals, in training order' },
  note: { type: String, default: '' },
  // The time, gp and xp tiles are left out when the page already shows them.
  hideTiles: { type: Boolean, default: false },
})

// The Grand Exchange prices behind every gp figure.
useLivePrices()
const store = usePlayersStore()
onMounted(() => {
  if (props.mode === 'live' && props.rsn) store.loadPlayer(props.rsn).catch(() => {})
})

const resolve = (g) => resolveGoal(g, props.plan.globalStrategy, props.plan.gpValue)
const originalPlans = computed(() => props.plan.goals.map((g) => planGoal(resolve(g))))

// Live progress: the owner's tracked XP (public hiscores data) moves each goal's start up, exactly as in the planner.
const player = computed(() => (props.rsn ? store.players.find((p) => p.username.toLowerCase() === props.rsn.toLowerCase()) : null))
const tracking = computed(() => props.mode === 'live' && !!player.value?.latest && !!props.plan.statsAt)
const liveGoals = computed(() => props.plan.goals.map((g) => (tracking.value ? liveGoalFor(g, player.value.latest.skills?.[g.skill]?.xp) : g)))
const shown = computed(() => (tracking.value ? liveGoals.value.map((g) => planGoal(resolve(g))) : originalPlans.value))
const totals = computed(() => planTotals(originalPlans.value, props.plan.hoursPerDay))
// How much longer the plan takes at a typical pace than at the best case the wiki gives (0 when its methods do not vary much).
const typicalExtra = computed(() => typicalExtraHours(originalPlans.value))
const progress = computed(() => (tracking.value ? buildProgress(props.plan.goals, liveGoals.value, originalPlans.value, shown.value, props.plan.hoursPerDay, props.plan.statsAt, new Date(), undefined, player.value.latest.skills?.Hitpoints?.xp) : null))
// The XP the whole plan brings, with the Hitpoints that comes from its combat goals (see combatHitpoints).
const hitpointsXp = computed(() => (progress.value ? progress.value.hitpointsGained + progress.value.hitpointsLeft : totals.value.hitpoints?.xp || 0))
const xpToGain = computed(() => totals.value.totalXp - (totals.value.hitpoints?.xp || 0) + hitpointsXp.value)
// Dates only make sense when the plan is being followed from today (live); a static plan shows durations.
const timeline = computed(() => (tracking.value ? buildTimeline(liveGoals.value, shown.value, props.plan.hoursPerDay) : { entries: [] }))

function methodText(g, p) {
  const id = g.methodId === 'global' ? props.plan.globalStrategy : g.methodId
  if (id === 'custom') return 'Custom rate'
  if (isAuto(id)) return `${STRATEGY_LABELS[id]} route`
  return getMethod(id)?.name || p.method?.name || 'Chosen method'
}

const gpClass = (gp) => (gp == null ? '' : gp >= 0 ? 'planner-gain' : 'planner-cost')
const fmtDate = (d) => new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
</script>
