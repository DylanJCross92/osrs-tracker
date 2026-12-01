<template>
  <section class="pg" aria-labelledby="pg-h">
    <h2 id="pg-h" class="sr-only">{{ isOwner ? 'Your plans' : `${displayName}'s plans` }}</h2>

    <!-- One plan opened: the full plan -->
    <ProfilePlanView v-if="opened" :username="username" :display-name="displayName" :plan="opened" :goals="goals" :is-owner="isOwner" :latest="latest" :history="history" @back="select('')" @update="(r) => emit('update', r)" @share="(g) => emit('share', g)" />

    <template v-else>
      <p v-if="isOwner && !plans.length && !otherGoals.length" class="card pg-howto">Open the planner, open a plan's menu and choose <b>Show on profile</b>, or turn on <b>Show this plan on my profile</b> in its Plan settings. It then appears here as a card, with its progress, in your profile header and on your dashboard.</p>

      <!-- The plans shown on the profile, as cards like the planner's own list -->
      <section v-if="plans.length" class="pg-block pg-first" aria-labelledby="pg-plans-h">
        <h3 id="pg-plans-h" class="sec-title">{{ isOwner ? 'Your plans' : `${displayName}'s plans` }}</h3>
        <ul class="po-grid pg-grid">
          <ProfilePlanCard v-for="p in plans" :key="p.planId" :plan="p" :username="displayName" :latest="latest" :history="history" @open="select" />
        </ul>
        <p class="pg-hint">Open a plan to see all of it{{ isOwner ? ' and choose what visitors can see and use' : '' }}.</p>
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

      <p v-if="!isOwner && !plans.length && !otherGoals.length" class="card pg-empty">No public goal yet.</p>
      <p v-if="error" class="auth-error" role="alert">{{ error }}</p>

      <!-- Nothing shown yet: the way to make a plan -->
      <div v-if="!plans.length" class="pg-plan">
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
import ProfilePlanCard from '@/components/profile/ProfilePlanCard.vue'
import ProfilePlanView from '@/components/profile/ProfilePlanView.vue'
import { ApiError } from '@/api/client'
import { goalsApi } from '@/api/goals'
import { formatXp, skillIconSrc } from '@/utils/osrsSkills'
import { listSavedPlans, profilePlanPayload } from '@/utils/plannerTools'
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
})
// `update` carries what the server answered ({ goals, plan, plans }, or just { goals }).
const emit = defineEmits(['update', 'share'])
const route = useRoute()

const otherGoals = computed(() => props.goals.filter((g) => !g.fromPlan))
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
