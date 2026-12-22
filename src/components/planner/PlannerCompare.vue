<template>
  <div class="planner-compare">
    <div class="planner-compare-head">
      <b>Compare routes</b>
      <span>Pick a route to use it for this skill. Differences are against your selected route.</span>
    </div>
    <div class="planner-table-scroll">
      <table class="planner-table">
        <thead>
          <tr><th>Strategy</th><th class="num">Hours</th><th class="num gp-figure">Net GP</th><th>vs. selected</th><th /></tr>
        </thead>
        <tbody>
          <tr v-for="row in rows" :key="row.id" :class="{ current: row.id === selectedId }">
            <td>{{ row.label }}</td>
            <td class="num">{{ formatHours(row.plan.hours) }}</td>
            <td class="num gp-figure" :class="gpClass(row.plan.netGp)">{{ row.plan.netGp == null ? 'No GP data' : formatGp(row.plan.netGp) }}</td>
            <td class="planner-table-note">
              <template v-if="row.id === selectedId">Selected</template>
              <template v-else-if="row.diff">
                <span>{{ row.diff.time }}</span>
                <span :class="row.diff.gpGood === true ? 'planner-gain' : row.diff.gpGood === false ? 'planner-cost' : ''">{{ row.diff.gp }}</span>
                <small v-if="row.diff.perHour">{{ row.diff.perHour }}</small>
              </template>
              <template v-else>Not enough data to compare</template>
            </td>
            <td><button v-if="row.id !== selectedId" class="btn btn-ghost" type="button" @click="$emit('pick', row.id)">Use this</button></td>
          </tr>
        </tbody>
      </table>
    </div>

    <details class="planner-all-methods" :open="openMethods" @toggle="onToggle">
      <summary>Compare Other Methods for {{ goal.skill }}</summary>
      <div v-if="open && methodRows.length" class="planner-table-scroll">
        <p class="planner-hint">Click a method to use it. The last column is against the method you have selected.</p>
        <table class="planner-table">
          <thead>
            <tr><th>Method</th><th class="num">Hours</th><th class="num gp-figure">Route net GP</th><th class="num gp-figure">Method GP/hr</th><th>vs. selected</th><th /></tr>
          </thead>
          <tbody>
            <tr v-for="row in shownRows" :key="row.method.id" :class="{ current: row.method.id === selectedId, 'is-pickable': row.method.id !== selectedId }" @click="row.method.id !== selectedId && $emit('pick', row.method.id)">
              <td>{{ row.method.name }}<small> lvl {{ row.method.minLevel }}+ · {{ row.method.intensity }}</small> <span v-if="profitTag(row.method)" class="planner-profit-tag">{{ profitTag(row.method) }}</span>
                <small v-if="hasOtherSteps(row.plan)" class="planner-compare-includes" title="The route uses other methods to unlock or follow this one, so route GP can differ from this method's own rate.">+ other methods in route</small>
              </td>
              <td class="num">{{ formatHours(row.plan.hours) }}</td>
              <td class="num gp-figure" :class="gpClass(row.plan.netGp)"><GpTip :method="row.method" :hours="row.plan.hours">{{ row.plan.netGp == null ? 'No GP data' : formatGp(row.plan.netGp) }}</GpTip></td>
              <td class="num gp-figure" :class="gpClass(row.method.gpPerHour)">{{ row.method.gpPerHour == null ? 'No GP data' : row.method.gpPerHour === 0 ? 'Break-even' : `${formatGp(row.method.gpPerHour)}/h` }}</td>
              <td class="planner-table-note">
                <template v-if="row.method.id === selectedId">Selected</template>
                <template v-else-if="row.diff"><span>{{ row.diff.time }}</span> <span :class="row.diff.gpGood === true ? 'planner-gain' : row.diff.gpGood === false ? 'planner-cost' : ''">{{ row.diff.gp }}</span></template>
              </td>
              <td><button v-if="row.method.id !== selectedId" class="btn btn-ghost" type="button" @click.stop="$emit('pick', row.method.id)">Use this</button></td>
            </tr>
          </tbody>
        </table>
        <button v-if="methodRows.length > SHOWN" class="btn btn-ghost planner-compare-more" type="button" @click="showAll = !showAll">{{ showAll ? 'Show fewer methods' : `Show all ${methodRows.length} methods` }}</button>
      </div>
      <p v-else-if="open" class="planner-hint">No other methods apply between these levels.</p>
    </details>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { track } from '@/utils/analytics'
import GpTip from '@/components/planner/GpTip.vue'
import { AUTO_FAST, AUTO_CHEAP, AUTO_BALANCED, AUTO_AFK, AUTO_PROFIT, compareMethods, profitableMethods, levelAtXp, formatHours, formatGp } from '@/utils/planner'

const props = defineProps({
  goal: { type: Object, required: true },
  plans: { type: Object, required: true },
  plan: { type: Object, required: true },
  selectedId: { type: String, required: true },
  // Starts with the methods table open (the calculators), rather than behind the summary line.
  openMethods: { type: Boolean, default: false },
})
defineEmits(['pick'])

const open = ref(props.openMethods)
// The quickest few are shown first, with the one in use kept in view; the rest are one click away.
const SHOWN = 6
const showAll = ref(false)
function onToggle(e) {
  open.value = e.target.open
  if (open.value && !props.openMethods) track('planner_compare_opened', { skill: props.goal.skill })
}
const hasOtherSteps = (plan) => plan.segments.some((seg) => seg.kind === 'prep' || seg.kind === 'post')
const gpClass = (gp) => (gp == null ? '' : gp >= 0 ? 'planner-gain' : 'planner-cost')

// Time and gp difference against the selected route, in plain words.
function diffOf(plan) {
  const base = props.plan
  if (base.hours == null || plan.hours == null) return null
  const extraHours = plan.hours - base.hours
  const time = Math.abs(extraHours) < 0.05 ? 'Same time' : extraHours < 0 ? `${formatHours(-extraHours)} saved` : `${formatHours(extraHours)} more`
  if (base.netGp == null || plan.netGp == null) return { time, gp: 'GP not comparable', gpGood: null, perHour: '' }
  const gpDelta = plan.netGp - base.netGp
  const amount = formatGp(Math.abs(gpDelta)).replace(/^[+-]/, '')
  const same = Math.abs(gpDelta) < 1000
  const gp = same ? 'Same GP' : gpDelta > 0 ? `${amount} earned or saved` : `${amount} more spent`
  const perHour = extraHours > 0.05 && gpDelta > 1000 ? `${formatGp(gpDelta / extraHours).replace(/^\+/, '')} per extra hour` : ''
  return { time, gp, gpGood: same ? null : gpDelta > 0, perHour }
}

const profitable = computed(() => profitableMethods(props.goal.skill, levelAtXp(props.goal.currentXp, true), levelAtXp(props.goal.targetXp, true)))
const profitTag = (meth) => (profitable.value[0]?.id === meth.id ? 'Most profitable' : meth.gpPerHour > 0 ? 'Profitable' : '')

const rows = computed(() => {
  const list = [
    { id: AUTO_FAST, label: 'Fastest', plan: props.plans.fast },
    { id: AUTO_CHEAP, label: 'Cheapest', plan: props.plans.cheap },
    { id: AUTO_BALANCED, label: 'Balanced', plan: props.plans.balanced },
    { id: AUTO_AFK, label: 'Low effort', plan: props.plans.afk },
  ]
  if (profitable.value.length) list.push({ id: AUTO_PROFIT, label: 'Most profitable', plan: props.plans.profit })
  // A hand-picked method or custom rate gets its own row so it can be weighed against the strategies.
  if (!list.some((r) => r.id === props.selectedId)) list.push({ id: props.selectedId, label: props.plan.method ? props.plan.method.name : 'Custom rate', plan: props.plan })
  return list.map((r) => ({ ...r, diff: diffOf(r.plan) }))
})

const shownRows = computed(() => {
  if (showAll.value || methodRows.value.length <= SHOWN) return methodRows.value
  return methodRows.value.filter((r, i) => i < SHOWN || r.method.id === props.selectedId)
})
const methodRows = computed(() => (open.value ? compareMethods({ ...props.goal, methodId: props.selectedId }).map((r) => ({ ...r, diff: diffOf(r.plan) })) : []))
</script>
