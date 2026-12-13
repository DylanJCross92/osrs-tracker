<template>
  <!-- The road to the goal in the header: what is being trained, what the plan had them train on the way up, and what it goes on to. -->
  <div class="modal-overlay" @click.self="$emit('close')">
    <div class="modal-card share-modal-card gpm" role="dialog" aria-modal="true" aria-labelledby="gpm-h" :style="{ '--skill': color }">
      <div class="share-modal-header">
        <span class="gpm-head">
          <img :src="skillIconSrc(goal.skill)" alt="" width="30" height="30" />
          <span>
            <h2 id="gpm-h">{{ goal.title }}</h2>
            <small v-if="goal.date">by {{ goal.date }}</small>
          </span>
        </span>
        <button class="btn-text" type="button" aria-label="Close" @click="$emit('close')">✕</button>
      </div>

      <dl class="gpm-facts">
        <div><dt>Now</dt><dd>{{ goal.current }}</dd></div>
        <div><dt>XP to go</dt><dd>{{ formatXp(path.remainingXp) }}</dd></div>
        <div v-if="path.hours != null"><dt>Training</dt><dd>{{ formatHours(path.hours) }}</dd></div>
        <div v-if="path.netGp != null"><dt>{{ path.netGp >= 0 ? 'Profit' : 'GP cost' }}</dt><dd :class="gpClass(path.netGp)">{{ formatGp(path.netGp) }}</dd></div>
      </dl>
      <p class="gpm-source">{{ source }}</p>

      <p v-if="path.quests.length" class="gpm-quests"><b>Quests first:</b> {{ path.quests.map((q) => q.name).join(', ') }}</p>

      <p v-if="path.pastQuests.length" class="gpm-quests is-done"><b>Started with quests:</b> {{ path.pastQuests.map((q) => q.name).join(', ') }}</p>

      <ol class="gpm-route">
        <li v-for="(s, i) in path.steps" :key="i" :class="`is-${s.state}`">
          <span class="gpm-levels">{{ s.from }} → {{ s.to }}</span>
          <div class="gpm-step">
            <p class="gpm-method">
              <img v-if="s.icon" :src="s.icon" alt="" width="20" height="20" />
              <b>{{ s.name }}</b>
              <em v-if="s.state === 'now'">Now</em>
              <span v-if="s.state === 'done'" class="sr-only">(done)</span>
              <svg v-if="s.state === 'done'" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
            </p>
            <p v-if="s.meta" class="gpm-meta">{{ s.meta }}</p>
          </div>
        </li>
      </ol>
      <p v-if="path.warning" class="gpm-source">{{ path.warning }}</p>

      <section v-if="milestones.length" class="gpm-miles" aria-labelledby="gpm-miles-h">
        <h3 id="gpm-miles-h" class="sec-title">Milestones</h3>
        <ol>
          <li v-for="s in milestones" :key="s.level">
            <b>Level {{ s.level }}</b>
            <time :datetime="s.at">{{ dayOf(s.at) }}</time>
          </li>
          <li class="is-goal">
            <b>{{ goal.title }}</b>
            <span>{{ goal.date ? `expected ${goal.date}` : 'the goal' }}</span>
          </li>
        </ol>
      </section>

      <section v-if="next.length" class="gpm-next" aria-labelledby="gpm-next-h">
        <h3 id="gpm-next-h" class="sec-title">Then</h3>
        <ul>
          <li v-for="n in next.slice(0, MAX_NEXT)" :key="`${n.skill}-${n.to}`">
            <img :src="skillIconSrc(n.skill)" alt="" width="20" height="20" />
            <b>{{ n.skill }}</b> {{ n.from }} → {{ n.to }}
            <small v-if="n.hours != null">{{ formatHours(n.hours) }}</small>
          </li>
        </ul>
        <p v-if="next.length > MAX_NEXT" class="gpm-source">and {{ next.length - MAX_NEXT }} more</p>
      </section>

      <div class="gpm-actions">
        <button class="btn btn-ghost" type="button" @click="$emit('goals')">All goals</button>
        <RouterLink v-if="isOwner && goal.path.planId" class="btn btn-primary" :to="{ name: 'plannerPlan', params: { id: goal.path.planId } }">Open in the planner</RouterLink>
        <!-- Anyone else can take it for their own: the planner copies it and works it out from their stats. -->
        <RouterLink v-else-if="!isOwner" class="btn btn-primary gpm-use" :to="useLink" @click="track('profile_goal_use')">Use this goal</RouterLink>
      </div>
    </div>
  </div>
</template>

<script setup>
import '@/assets/css/goal-path.css'
import { computed, onBeforeUnmount, onMounted } from 'vue'
import { RouterLink } from 'vue-router'
import { useLivePrices } from '@/composables/useLivePrices'
import { methodIconSrc } from '@/data/methodIcons'
import { SKILL_COLORS } from '@/data/skillColors'
import { track } from '@/utils/analytics'
import { copyGoalLink, goalMilestones, goalRoute } from '@/utils/goalPath'
import { formatXp, skillIconSrc } from '@/utils/osrsSkills'
import { formatGp, formatHours, formatNum } from '@/utils/planner'

const props = defineProps({
  // headerGoalView's answer, with a `path`.
  goal: { type: Object, required: true },
  // The player's newest stats, and their tracked history (oldest first).
  latest: { type: Object, default: null },
  history: { type: Array, default: () => [] },
  isOwner: { type: Boolean, default: false },
  displayName: { type: String, required: true },
})
const emit = defineEmits(['close', 'goals'])

const MAX_NEXT = 5

// The Grand Exchange prices behind the gp figures.
useLivePrices()

const color = computed(() => SKILL_COLORS[props.goal.skill] || 'var(--gold-bright)')
const worked = computed(() => goalRoute(props.goal.path, { latest: props.latest, isOwner: props.isOwner }))
const next = computed(() => worked.value.next)
const useLink = computed(() => copyGoalLink(props.goal.path, { own: worked.value.own, by: props.displayName }))
const milestones = computed(() => goalMilestones(props.goal.path, { latest: props.latest, history: props.history }))
const dayOf = (at) => new Date(at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
const stepOf = (s) => ({ from: s.startLevel, to: s.endLevel, name: s.method?.name || 'No method listed', icon: s.method ? methodIconSrc(s.method) : '', method: s.method?.id || s.method?.name })
const rateOf = (s) => (s.calendar ? s.xpPerDay && `~${formatNum(s.xpPerDay)} xp/day` : s.xpPerHour && `~${formatNum(s.xpPerHour)} xp/h`)
const path = computed(() => {
  const { route: r, past, pastQuests } = worked.value
  const ahead = r.segments.filter((s) => !s.done).map((s) => ({ ...stepOf(s), state: 'next', meta: [rateOf(s), !s.calendar && s.hours != null && formatHours(s.hours)].filter(Boolean).join(' · ') }))
  const done = past.map((s) => ({ ...stepOf(s), state: 'done', meta: '' }))
  if (ahead.length) {
    ahead[0].state = 'now'
    // The method being trained now usually started lower down: that is one step, not two.
    if (done.at(-1)?.method === ahead[0].method) ahead[0].from = done.pop().from
  }
  // A step that began and ended inside one level has nothing to show.
  return { remainingXp: r.remainingXp, hours: r.hours, netGp: r.netGp, warning: r.warning, quests: r.questList || [], pastQuests, steps: [...done.filter((s) => s.to > s.from), ...ahead] }
})
const source = computed(() => {
  if (worked.value.own) return props.isOwner ? 'The route in your plan.' : `The route in ${props.displayName}'s plan.`
  if (props.goal.path.saved) return `The fastest route from here. ${props.displayName} has not shared their own.`
  return 'The fastest route from here.'
})
const gpClass = (gp) => (gp >= 0 ? 'planner-gain' : 'planner-cost')

const onKey = (e) => e.key === 'Escape' && emit('close')
onMounted(() => document.addEventListener('keydown', onKey))
onBeforeUnmount(() => document.removeEventListener('keydown', onKey))
</script>
