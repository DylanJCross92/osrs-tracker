<template>
  <section class="card tr-calc" aria-labelledby="tr-calc-h">
    <h2 id="tr-calc-h" class="sec-title">How long will this take you?</h2>
    <CalcPlayerLookup :skill="method.skill" @loaded="onPlayer" @cleared="player = null" />

    <div class="tr-calc-levels">
      <label><span>Current level</span><NumberInput :model-value="current" :min="1" :max="126" @update:model-value="setCurrent" /></label>
      <label><span>Target level</span><NumberInput :model-value="target" :min="1" :max="126" @update:model-value="setTarget" /></label>
    </div>

    <template v-if="plan && plan.remainingXp > 0">
      <dl class="tr-figures" aria-live="polite">
        <div><dt>Time</dt><dd>{{ formatHours(plan.hours) }}</dd></div>
        <div><dt>XP to go</dt><dd>{{ formatNum(plan.remainingXp) }}</dd></div>
        <div class="gp-figure">
          <dt>Net GP</dt>
          <dd :class="plan.netGp == null ? '' : plan.netGp >= 0 ? 'planner-gain' : 'planner-cost'">{{ plan.netGp == null ? 'No GP data' : plan.netGp === 0 ? 'Break-even' : formatGp(plan.netGp) }}</dd>
        </div>
      </dl>
      <p v-if="plan.gpPartial" class="planner-hint gp-figure">Some steps have no gp figure, so the total is incomplete.</p>
      <div v-if="others.length" class="tr-outside">
        <p>{{ outsideText }}</p>
        <ul>
          <li v-for="(s, i) in others" :key="i"><span>{{ s.method.name }}</span> <small>levels {{ s.startLevel }} to {{ s.endLevel }} · {{ formatHours(s.hours) }}</small></li>
        </ul>
      </div>
      <p v-if="status.state === 'blocked'" class="planner-warning">⚠ {{ status.text }}, which you told us you do not have.</p>
      <p v-if="plan.warning" class="planner-warning">⚠ {{ plan.warning }}</p>
      <button class="btn btn-primary tr-cta" type="button" @click="openPlanner">Create my full training plan →</button>
      <p class="planner-hint">Free, no sign-up. The Account Planner opens with this method and these levels.</p>
    </template>
    <p v-else class="empty-hint">Set a target above your current level.</p>
  </section>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import NumberInput from '@/components/NumberInput.vue'
import CalcPlayerLookup from '@/components/calculators/CalcPlayerLookup.vue'
import { methodsForSkill } from '@/data/trainingMethods'
import { useRequirements } from '@/composables/useRequirements'
import { useAccountType } from '@/composables/useAccountType'
import { freeMethodIds } from '@/utils/membership'
import { blockedMethodIds } from '@/utils/requirements'
import { eligibility, lastLevel } from '@/utils/trainingGuide'
import { AUTO_FAST, MAX_XP, planGoal, levelAtXp, xpAtLevel, formatNum, formatHours, formatGp } from '@/utils/planner'
import { addGoalToPlan } from '@/utils/addGoalToPlan'
import { trackGuide } from '@/utils/guideTrack'

// The calculator on one method's page. It is the planner's own engine: outside the levels the method covers, the planner's fastest method fills in,
// and the same goal opens in the planner.
const props = defineProps({ method: { type: Object, required: true } })
const emit = defineEmits(['context'])
const router = useRouter()
const { confirmations } = useRequirements()
const { members } = useAccountType()

const guide = computed(() => ({ template: 'method', skill: props.method.skill, method: props.method.id }))
const startLevel = () => Math.max(props.method.minLevel, props.method.skill === 'Hitpoints' ? 10 : 1)
const xp = ref(xpAtLevel(startLevel()))
const target = ref(Math.max(lastLevel(props.method), startLevel() + 1))
const player = ref(null)
const current = computed(() => levelAtXp(xp.value, true))

function setCurrent(v) {
  if (v == null) return
  xp.value = xpAtLevel(Math.min(Math.max(v, 1), 126))
  trackGuide('calc_used', guide.value)
}
function setTarget(v) {
  if (v == null) return
  target.value = v
  trackGuide('calc_used', guide.value)
}
function onPlayer(p) {
  player.value = p
  const theirs = p.latest?.skills?.[props.method.skill]?.xp
  if (theirs != null) {
    xp.value = theirs
    // Already past the method's last level: aim for the next one that is still ahead.
    if (current.value >= target.value) target.value = current.value < 99 ? 99 : Math.min(current.value + 1, 126)
  }
  trackGuide('account_loaded', guide.value)
}

// Everything known about levels: the loaded player's skills, or just the level typed in for this one.
const levels = computed(() => {
  const all = Object.fromEntries(Object.entries(player.value?.latest?.skills || {}).map(([skill, s]) => [skill, levelAtXp(s.xp, true)]))
  return { ...all, [props.method.skill]: current.value }
})
watch([levels, player], () => emit('context', { levels: levels.value, level: current.value, player: player.value }), { immediate: true })

const ctx = computed(() => ({ levels: levels.value, confirmations: confirmations.value }))
const status = computed(() => eligibility(props.method, ctx.value))
const targetXp = computed(() => Math.min(xpAtLevel(target.value || 1), MAX_XP))
const goal = computed(() => {
  const free = freeMethodIds(props.method.skill)
  const freeOnly = !members.value && free.includes(props.method.id)
  return { skill: props.method.skill, currentXp: xp.value, targetXp: targetXp.value, methodId: props.method.id, allowedMethodIds: freeOnly ? free : undefined }
})
const plan = computed(() => {
  if (targetXp.value <= xp.value) return null
  const rest = methodsForSkill(props.method.skill).filter((m) => m.id !== props.method.id)
  return planGoal({ ...goal.value, blockedMethodIds: blockedMethodIds(rest, ctx.value) })
})

const others = computed(() => (plan.value?.segments || []).filter((s) => s.kind !== 'main' && s.method))
const used = computed(() => (plan.value?.segments || []).some((s) => s.kind === 'main'))
const outsideText = computed(() => {
  const { minLevel, maxLevel, name } = props.method
  const range = maxLevel == null ? `from level ${minLevel}` : `from level ${minLevel} to ${maxLevel}`
  if (used.value) return `${name} is used ${range}. The rest of your goal takes the fastest method at each level:`
  if (maxLevel != null && current.value > maxLevel) return `You are past ${name}, which is listed ${range}. From your level the planner would use:`
  return `${name} is used ${range}, which your goal does not reach. It would be trained like this:`
})

function openPlanner() {
  trackGuide('planner_open', guide.value)
  // A method the goal never passes through is not forced into the plan: the fastest route goes instead.
  const chosen = used.value ? goal.value : { ...goal.value, methodId: AUTO_FAST }
  router.push(addGoalToPlan({ goal: chosen, username: player.value?.username || '' }))
}
</script>
