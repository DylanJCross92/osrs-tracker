<template>
  <section class="pg" aria-labelledby="pg-h">
    <h2 id="pg-h" class="sr-only">{{ isOwner ? 'Your plans' : `${displayName}'s plans` }}</h2>

    <!-- One plan opened: the full plan -->
    <ProfilePlanView v-if="opened" :username="username" :display-name="displayName" :plan="opened" :goals="goals" :is-owner="isOwner" :latest="latest" :history="history" @back="select('')" @update="(r) => emit('update', r)" @share="(g) => emit('share', g)" />

    <template v-else>

      <!-- The plans shown on the profile, as cards like the planner's own list: the ones still going first, the finished ones below -->
      <section v-if="activePlans.length" class="pg-block pg-first" aria-labelledby="pg-plans-h">
        <h3 id="pg-plans-h" class="sec-title">{{ isOwner ? 'Your plans' : `${displayName}'s plans` }}</h3>
        <ul class="po-grid pg-grid">
          <ProfilePlanCard v-for="p in activePlans" :key="p.planId" :plan="p" :username="displayName" :latest="latest" :history="history" @open="select" />
        </ul>
      </section>

      <!-- Plans that reached every goal stay here to look back on -->
      <section v-if="donePlans.length" class="pg-block" :class="{ 'pg-first': !activePlans.length }" aria-labelledby="pg-done-h">
        <header class="po-hist-head pg-done-head">
          <h3 id="pg-done-h" class="sec-title">Completed <span>{{ donePlans.length }}</span></h3>
          <p>{{ isOwner ? 'Plans you have finished.' : `Plans ${displayName} has finished.` }}</p>
        </header>
        <ul class="po-grid po-grid-done pg-grid">
          <ProfilePlanCard v-for="p in donePlans" :key="p.planId" :plan="p" :username="displayName" :latest="latest" :history="history" @open="select" />
        </ul>
      </section>

      <!-- Goals set one by one before plans could be shown (still here until removed) -->
      <section v-if="otherGoals.length" class="pg-block" aria-labelledby="pg-other-h">
        <h3 id="pg-other-h" class="sec-title">{{ plans.length ? 'Other goals' : (isOwner ? 'Your goals' : `${displayName}'s goals`) }}</h3>
        <ul class="pg-cards">
          <li v-for="g in otherGoals" :key="g.id" class="card pg-card" :class="{ 'is-done': g.reached, 'is-target': targetId === g.id }">
            <div class="pg-card-top">
              <img :src="skillIconSrc(g.skill)" alt="" width="30" height="30" />
              <span class="pg-card-title"><b>{{ g.skill }}</b><small>{{ g.title }}</small></span>
              <span v-if="g.pinned" class="pg-pin" title="Pinned to the top of the profile">Pinned</span>
              <span v-if="g.reached" class="pg-done">Reached</span>
              <span class="pg-pct">{{ g.percent }}%</span>
            </div>
            <div class="level-progress-track"><div class="level-progress-fill" :style="{ width: `${g.percent}%` }" /></div>
            <p class="pg-meta">{{ g.reached ? 'Goal reached!' : `${formatXp(g.currentXp)} of ${formatXp(g.targetXp)} XP · ${formatXp(g.remainingXp)} to go` }}</p>
            <div class="pg-actions">
              <button class="btn btn-ghost" type="button" @click="$emit('share', g)">Share</button>
              <template v-if="isOwner">
                <button v-if="!plans.length" class="btn-text" type="button" @click="togglePin(g)">{{ g.pinned ? 'Unpin' : 'Pin to profile' }}</button>
                <button class="btn-text pg-del" type="button" @click="remove(g)">Remove from profile</button>
              </template>
            </div>
          </li>
        </ul>
      </section>

      <!-- The items the owner is chasing, when they have turned that on -->
      <ProfileItemGoals :username="username" :display-name="displayName" :player-id="playerId" :is-owner="isOwner" />

      <!-- Nothing shown yet: what goals are for, and the way to make a plan -->
      <section v-if="empty" class="pg-zero" aria-labelledby="pg-zero-h">
        <span class="pg-zero-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.2" fill="currentColor" /></svg>
        </span>
        <h3 id="pg-zero-h">{{ isOwner ? 'Set your first goal' : `${displayName} has no plan yet` }}</h3>
        <p class="pg-zero-lead">
          <template v-if="isOwner">Make a plan in the planner and it shows up here by itself, and in your profile header and on your dashboard. Visitors can follow it as you train.</template>
          <template v-else>Plans {{ displayName }} makes show up here with live progress. You can plan their next goals yourself and see what it would take.</template>
        </p>
        <!-- Where a first goal is closest: the skills nearest level 99, each opening the planner with that goal filled in -->
        <div v-if="suggestions.length" class="pg-zero-ideas">
          <h4>{{ isOwner ? 'Your skills nearest level 99' : 'Skills nearest level 99' }}</h4>
          <ul>
            <li v-for="g in suggestions" :key="g.skill">
              <RouterLink :to="{ name: 'planner', query: g.query }" @click="track('profile_goals_suggestion_click', { owner: isOwner, skill: g.skill })">
                <img :src="skillIconSrc(g.skill)" alt="" width="26" height="26" />
                <span class="pg-zero-idea-main"><b>{{ g.skill }}</b><small>Level {{ g.level }} · {{ formatXp(g.remaining) }} XP to 99</small></span>
                <span class="pg-zero-idea-go">Plan it <span aria-hidden="true">→</span></span>
              </RouterLink>
            </li>
          </ul>
        </div>
        <h4 class="pg-zero-sub">What a plan shows</h4>
        <ul class="pg-zero-points">
          <li>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 17l6-6 4 4 8-9" /><path d="M15 6h6v6" /></svg>
            <span><b>Live progress</b><small>Each goal's XP and levels, measured against the tracked stats.</small></span>
          </li>
          <li>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>
            <span><b>Time to go</b><small>Hours and days left at the pace the plan assumes.</small></span>
          </li>
          <li>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><ellipse cx="12" cy="6" rx="7" ry="3" /><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6" /><path d="M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6" /></svg>
            <span><b>Profit or cost</b><small>What the training route earns or costs in gp.</small></span>
          </li>
        </ul>
        <RouterLink class="btn" :class="isOwner ? 'btn-primary' : 'btn-ghost'" :to="{ name: 'planner', query: { u: username } }" @click="track('profile_goals_plan_click', { owner: isOwner })">
          {{ isOwner ? 'Make your first plan' : `Plan ${displayName}'s next goals` }} <span aria-hidden="true">→</span>
        </RouterLink>
      </section>
      <p v-if="error" class="auth-error" role="alert">{{ error }}</p>

      <!-- Nothing shown yet: the way to make a plan -->
      <div v-if="!plans.length && !empty" class="pg-plan">
        <RouterLink class="btn" :class="isOwner ? 'btn-primary' : 'btn-ghost'" :to="{ name: 'planner', query: { u: username } }" @click="track('profile_goals_plan_click', { owner: isOwner })">
          {{ isOwner ? 'Plan your goals in the planner' : `Plan ${displayName}'s next goals` }} <span aria-hidden="true">→</span>
        </RouterLink>
      </div>
    </template>
  </section>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import ProfileItemGoals from '@/components/itemgoals/ProfileItemGoals.vue'
import ProfilePlanCard from '@/components/profile/ProfilePlanCard.vue'
import ProfilePlanView from '@/components/profile/ProfilePlanView.vue'
import { ApiError } from '@/api/client'
import { goalsApi } from '@/api/goals'
import { formatXp, skillIconSrc } from '@/utils/osrsSkills'
import { listSavedPlans, profilePlanPayload } from '@/utils/plannerTools'
import { AUTO_FAST, encodePlan, xpAtLevel } from '@/utils/planner'
import { showSavedPlans } from '@/composables/useProfilePlan'
import { profilePlanFinish, profilePlanProgress } from '@/utils/profilePlans'
import { track } from '@/utils/analytics'

const props = defineProps({
  username: { type: String, required: true },
  displayName: { type: String, required: true },
  goals: { type: Array, required: true },
  // Every plan shown on the profile, goal plan first (see goalsApi.list).
  plans: { type: Array, default: () => [] },
  isOwner: { type: Boolean, default: false },
  // The profile player's newest snapshot and snapshots (oldest first), to measure the plans against.
  latest: { type: Object, default: null },
  history: { type: Array, default: null },
  // A goal to point at (from a shared link).
  targetId: { type: Number, default: null },
  // The profile player's id, to read their kill counts for the item goals.
  playerId: { type: [Number, String], default: null },
})
// `update` carries what the server answered ({ goals, plan, plans }, or just { goals }).
const emit = defineEmits(['update', 'share'])
const route = useRoute()

const otherGoals = computed(() => props.goals.filter((g) => !g.fromPlan))
// The three skills nearest level 99 (by XP still to go), each with the planner link that has that goal filled in.
const XP99 = xpAtLevel(99)
const suggestions = computed(() =>
  Object.entries(props.latest?.skills || {})
    .filter(([skill, s]) => skill !== 'Overall' && Number.isFinite(s?.xp) && s.xp < XP99)
    .sort((a, b) => XP99 - a[1].xp - (XP99 - b[1].xp))
    .slice(0, 3)
    .map(([skill, s]) => ({
      skill,
      level: s.level,
      remaining: XP99 - s.xp,
      query: Object.fromEntries(encodePlan({ username: props.username, hoursPerDay: 2, goals: [{ skill, currentXp: s.xp, targetXp: XP99, methodId: AUTO_FAST, customXpPerHour: 0 }], members: true })),
    })),
)
// Nothing to show: no plan and no goal.
const empty = computed(() => !props.plans.length && !otherGoals.value.length)
// A plan whose every goal is reached is finished: it moves into the Completed section (the newest finish first), and comes back if a goal is raised.
const isDone = (p) => profilePlanProgress(p, props.latest, props.history).pct >= 100
const activePlans = computed(() => props.plans.filter((p) => !isDone(p)))
const donePlans = computed(() =>
  props.plans
    .filter(isDone)
    .map((p) => ({ p, at: Date.parse(profilePlanFinish(p, props.history).completedAt || '') || 0 }))
    .sort((a, b) => b.at - a.at)
    .map((x) => x.p),
)
const error = ref('')
const message = (err) => (err instanceof ApiError ? err.message : 'Something went wrong, please try again.')

// The plan opened is in the address (?plan=), so it can be linked to and survives a refresh.
const selected = ref(typeof route.query.plan === 'string' ? route.query.plan : '')
const opened = computed(() => props.plans.find((p) => p.planId === selected.value) || null)
function select(id) {
  selected.value = id
  const url = new URL(window.location.href)
  if (id) url.searchParams.set('plan', id)
  else url.searchParams.delete('plan')
  window.history.replaceState(window.history.state, '', url)
  if (id) track('profile_plan_open', { owner: props.isOwner })
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
// A plan shown on the profile before its whole plan was kept has only its progress. The owner opening the tab here, on the device the plan is saved on, brings
// it up to date once, so its card has the time, days and profit like the planner's own (visitors still only see what the owner allows).
const brought = new Set()
watch(
  () => props.plans,
  async (plans) => {
    if (!props.isOwner) return
    for (const p of plans) {
      if (p.hasPlan || brought.has(p.planId)) continue
      brought.add(p.planId)
      const saved = listSavedPlans().find((x) => x.id === p.planId)
      if (!saved) continue
      try {
        emit('update', await goalsApi.setPlan(props.username, profilePlanPayload(saved)))
      } catch {
        // The plan just keeps showing its progress until the next save.
      }
    }
  },
  { immediate: true },
)
// Plans show on the profile by default, so the owner opening the tab on the device their plans are saved on puts the ones not shown yet there too (the older ones
// as well; the ones they took off stay off).
const offered = ref(false)
watch(
  () => props.isOwner,
  async (owner) => {
    if (!owner || offered.value) return
    offered.value = true
    const added = await showSavedPlans(props.username, props.plans)
    if (added) emit('update', { plans: added })
  },
  { immediate: true },
)
// A plan that is no longer shown closes itself.
watch(() => props.plans.length, () => { if (selected.value && !opened.value && props.plans.length) selected.value = '' })

async function togglePin(g) {
  try {
    emit('update', await goalsApi.pin(props.username, g.id, !g.pinned))
  } catch (err) {
    error.value = message(err)
  }
}
async function remove(g) {
  if (!window.confirm(`Remove the goal "${g.title}"?`)) return
  try {
    emit('update', await goalsApi.remove(props.username, g.id))
  } catch (err) {
    error.value = message(err)
  }
}
</script>
