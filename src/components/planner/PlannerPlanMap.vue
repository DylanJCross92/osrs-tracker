<template>
  <div class="ppm">
    <p class="ppm-lead">
      The steps in the order they are trained.
      <template v-if="mappedCount">{{ mappedCount }} of {{ items.length }} {{ items.length === 1 ? 'step has' : 'steps have' }} a place on the map. Pick a step to see where it goes, what it needs and how to get there.</template>
      <template v-else>None of these steps has a place on the map yet.</template>
    </p>
    <div class="ppm-body">
      <ol class="ppm-list">
        <li v-for="(it, i) in items" :id="`ppm-step-${i + 1}`" :key="it.step.id" class="ppm-step" :class="{ 'is-on': it === picked, 'is-none': !it.mapped }">
          <button type="button" class="ppm-row" :disabled="!it.mapped" :aria-expanded="it === picked" @click="pick(it)">
            <span class="ppm-n" aria-hidden="true">{{ i + 1 }}</span>
            <span class="ppm-main">
              <b><img :src="skillIconSrc(it.step.skill)" alt="" width="18" height="18" />{{ it.step.skill }} <em>{{ it.step.seg.startLevel }} → {{ it.step.seg.endLevel }}</em></b>
              <span class="ppm-where">
                <template v-if="it.mapped">{{ it.step.seg.method.name }}<template v-if="!it.run"> · {{ it.view.spot.name }}</template></template>
                <template v-else>{{ it.step.seg.method ? it.step.seg.method.name : 'No catalog method' }} · no map for this yet</template>
              </span>
            </span>
            <span v-if="it.mapped && !it.run" class="gd-state" :class="`is-${it.view.state}`">{{ STATE[it.view.state] }}</span>
            <span class="ppm-hours">{{ it.step.seg.hours == null ? '-' : it.step.seg.calendar ? daysLabel(it.step.seg) : formatHours(it.step.seg.hours) }}</span>
            <svg v-if="it.mapped" class="ppm-chev" :class="{ open: it === picked }" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
          </button>
          <div v-if="it === picked" class="ppm-detail">
            <PlannerLevelScope :skill="it.step.skill" :level="it.step.seg.startLevel">
              <!-- A run (Farming): every stop of the guide's run, the ones not open yet greyed with what they need, just like the guide -->
              <GuidePlan v-if="run" v-model="routeId" :guide="it.guide" :plan="run.plan" :level="it.step.seg.startLevel" :start-level="it.step.seg.startLevel" :selected="spotId" :other-view="run.other" :detail="run.picked" @select="pickSpot" />
              <GuideSpotDetail v-else :view="it.view" :level="it.step.seg.startLevel" />
            </PlannerLevelScope>
            <RouterLink class="ppm-guide" :to="{ path: guidePath(it.guide), query: { level: String(it.step.seg.startLevel), spot: spotId || it.raw.id } }">Open the {{ it.step.skill }} guide →</RouterLink>
          </div>
        </li>
      </ol>
      <div v-if="mappedCount" class="ppm-map">
        <GuideMap :views="mapViews" :stops="mapStops" :selected="mapSelected" :focus="focus" :dim-others="!!run && run.plan.steps.length > 0" :draw-line="!!run" @select="pickPin" />
        <p class="ppm-map-note">{{ picked ? '' : 'Numbers match the steps. ' }}Drag to move the map, use + and − to zoom.</p>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, inject, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import GuideMap from '@/components/guides/GuideMap.vue'
import GuidePlan from '@/components/guides/GuidePlan.vue'
import GuideSpotDetail from '@/components/guides/GuideSpotDetail.vue'
import PlannerLevelScope from '@/components/planner/PlannerLevelScope.vue'
import { guidePath } from '@/data/guides'
import { plannerRequirementContext } from '@/composables/plannerRequirementContext'
import { mapSteps } from '@/utils/planMap'
import { planFor, spotViews } from '@/utils/guides'
import { skillIconSrc } from '@/utils/osrsSkills'
import { formatHours } from '@/utils/planner'
import { daysLabel } from '@/utils/farmingRuns'
import '@/assets/css/guides.css'

// The steps of a skill as an itinerary beside the world map. Each step that has a place (an Agility course, a Farming run) is a numbered pin. Picking one
// shows only that step on the map: a course is its one spot, a run is its route through every stop of the guide (the ones the level does not open yet
// included, greyed), as on the guide page. Steps with no place yet stay in the list, greyed, so the whole plan is still here.
const props = defineProps({ steps: { type: Array, default: () => [] } })

const STATE = { open: 'Ready', unconfirmed: 'Check what it needs', locked: 'Not open yet' }
const reqCtx = inject(plannerRequirementContext, null)
const ctx = computed(() => reqCtx?.value || {})
const items = computed(() => mapSteps(props.steps, ctx.value).map((it) => ({ ...it, run: it.mapped && !!it.guide.routes?.length })))
const mappedCount = computed(() => items.value.filter((i) => i.mapped).length)

// Opens on the step being worked on now (the first one still to do), or the first with a place when that one has none, so it is clear a step opens.
const current = items.value[0]?.mapped ? items.value[0] : items.value.find((i) => i.mapped)
const selected = ref(current ? current.step.id : '')
const routeId = ref('')
const spotId = ref('')
const picked = computed(() => items.value.find((i) => i.mapped && i.step.id === selected.value) || null)
const pick = (it) => {
  selected.value = selected.value === it.step.id ? '' : it.step.id
  spotId.value = ''
  routeId.value = ''
}
const pickSpot = (id) => (spotId.value = spotId.value === id ? '' : id)
watch(
  picked,
  (it) => {
    if (it?.run && !routeId.value) routeId.value = it.guide.routes[0].id
  },
  { immediate: true },
)

// The picked run as the guide page works it out, at the level the step starts.
const run = computed(() => {
  const it = picked.value
  if (!it?.run) return null
  const level = it.step.seg.startLevel
  const at = { ...ctx.value, levels: { ...(ctx.value.levels || {}), [it.step.skill]: level } }
  const plan = planFor(it.guide, { ctx: at, level, routeId: routeId.value })
  const views = spotViews(it.guide, at)
  const picked_ = views.find((v) => v.spot.id === spotId.value) || null
  const inPlan = new Set((plan.list || plan.steps).map((s) => s.spot.id))
  return { plan, views, picked: picked_, other: picked_ && !inPlan.has(picked_.spot.id) ? picked_ : null }
})

// What the map shows. Nothing picked: one pin for each step. A course: its one spot. A run: every spot of the guide with the run's stops numbered and joined.
const mapViews = computed(() => {
  if (run.value) return run.value.views
  if (picked.value) return [picked.value.view]
  const byId = new Map()
  items.value.forEach((it) => it.mapped && byId.set(it.view.spot.id, it.view))
  return [...byId.values()]
})
const mapStops = computed(() => {
  if (run.value) return run.value.plan.steps
  if (picked.value) return [{ spot: picked.value.view.spot, state: picked.value.view.state, number: items.value.indexOf(picked.value) + 1 }]
  return items.value.flatMap((it, i) => (it.mapped ? [{ spot: it.view.spot, state: it.view.state, number: i + 1 }] : []))
})
const mapSelected = computed(() => (run.value ? spotId.value : picked.value ? picked.value.view.spot.id : ''))
// A single place is zoomed to; a run shows the whole mainland.
const focus = computed(() => (picked.value && !run.value ? 'spot' : 'mainland'))

function pickPin(pin) {
  if (run.value) return pickSpot(pin)
  const it = items.value.find((i) => i.mapped && i.view.spot.id === pin)
  if (!it) return
  pick(it)
  document.getElementById(`ppm-step-${items.value.indexOf(it) + 1}`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
}
</script>
