<template>
  <!-- Nothing to buy, no quests and no requirements: nothing is drawn at all. -->
  <div v-if="!allClear" class="pd">
    <!-- One row that previews what is inside; each item opens its own part underneath (and closes again) -->
    <div class="pd-tabs" role="group" aria-label="Details for this route">
      <button v-for="t in tabs" :key="t.key" class="pd-tab" :class="{ 'is-on': tab === t.key, 'is-bad': t.bad, 'is-live': t.live }" type="button" :aria-expanded="tab === t.key" :aria-controls="`pd-${id}`" @click="pick(t.key)">
        <span class="pd-tab-label">{{ t.label }}</span>
        <span v-if="t.value" class="pd-tab-value">{{ t.value }}</span>
        <svg class="pd-chev" :class="{ open: tab === t.key }" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </button>
    </div>

    <div v-if="tab" :id="`pd-${id}`" class="pd-body">
      <!-- XP boosts: gear and perks the player has, which speed up every plan for this skill -->
      <section v-if="tab === 'boosts'" class="pd-sec">
        <p class="pd-boost-note pd-boost-lead">Tick what you have. It speeds up every {{ goal.skill }} plan<template v-if="boostSaved >= 0.1">, and saves about {{ formatHours(boostSaved) }} on this one</template>.</p>

        <div v-if="boosts.outfit" class="pd-boost-group">
          <div class="pd-boost-head">
            <b>{{ boosts.outfit.name }}</b>
            <span class="stat-gain">+{{ outfitNow }}%</span>
            <button class="btn-text pd-boost-set" type="button" @click="toggleSet">{{ allPieces ? 'Clear' : 'I have the full set' }}</button>
          </div>
          <ul class="pd-boosts">
            <li v-for="p in pieces" :key="p.id">
              <label class="pd-boost">
                <input type="checkbox" :checked="has(p.id)" :aria-label="`${p.name}, +${p.pct}%`" @change="setHave(p.id, $event.target.checked)" />
                <span>{{ p.name }}</span><small>+{{ p.pct }}%</small>
              </label>
            </li>
          </ul>
          <p class="pd-boost-note">Each piece adds its share, and the whole set adds 0.5% more, 2.5% in all. {{ boosts.outfit.note }}</p>
        </div>

        <ul v-if="boosts.items.length" class="pd-boosts pd-boost-items">
          <li v-for="it in boosts.items" :key="it.id">
            <label class="pd-boost is-item">
              <input type="checkbox" :checked="has(it.id)" :aria-label="it.name" @change="setHave(it.id, $event.target.checked)" />
              <span class="pd-boost-main"><b>{{ it.name }}</b><small>{{ it.detail }}</small></span>
            </label>
          </li>
        </ul>

        <ul v-if="boosts.perks.length" class="pd-boosts pd-boost-perks" aria-label="Perks from your Achievement Diaries">
          <li v-for="pk in boosts.perks" :key="pk.id" :class="{ 'is-on': pk.on }">
            <span class="pd-perk-state" aria-hidden="true">{{ pk.on ? '✓' : '–' }}</span>
            <span class="pd-boost-main"><b>{{ pk.label }}</b><small>{{ pk.detail }}</small></span>
          </li>
        </ul>
        <p v-if="boosts.perks.length" class="pd-boost-note">Diary perks follow the tiers you have ticked. <RouterLink :to="{ name: 'quests' }">Tick your diaries in the tracker</RouterLink></p>
      </section>

      <!-- Training order: the stretches of this skill in order, on the world map where a guide has the place -->
      <section v-if="tab === 'order'" class="pd-sec">
        <PlannerPlanMap :steps="orderSteps" />
      </section>

      <section v-if="tab === 'materials'" class="pd-sec">
        <PlannerMaterials :plan="plan" />
      </section>

      <section v-if="tab === 'quests'" class="pd-sec">
        <p class="pd-boost-note pd-boost-lead">Tick a quest to do it first for free {{ goal.skill }} xp.</p>
        <ul class="pd-quests is-pick">
          <li v-for="r in shownRows" :key="r.id" :class="{ 'is-on': r.on, 'is-locked': r.locked }" :tabindex="r.locked && !r.on ? 0 : null">
            <label class="pd-q">
              <input type="checkbox" :checked="r.on" :disabled="r.locked && !r.on" :aria-label="`Do ${r.name} first`" @change="toggleQuest(r.id)" />
              <span class="pd-q-main">
                <b>{{ r.name }}</b>
                <span class="stat-gain">+{{ formatNum(r.xp) }} xp</span>
                <small v-if="r.first" class="pd-q-first">needed first by a quest you ticked</small>
                <small v-else-if="r.locked" class="pd-q-need"><svg class="pd-lock-icon" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></svg>needs {{ r.need }} {{ goal.skill }}</small>
                <small v-else-if="r.needs">needs {{ r.needs }}</small>
                <small v-else-if="r.minutes">about {{ r.minutes }} min</small>
              </span>
            </label>
            <span v-if="r.locked && !r.on" class="pd-lock" role="tooltip">
              <b>Needs {{ r.need }} {{ goal.skill }}</b>
              <span>This route starts you at level {{ r.have }}. Quests are done first.</span>
            </span>
            <button v-if="!r.on" class="pd-q-done" type="button" title="Mark this quest as finished. It is saved and skipped everywhere in the planner." @click="markDone(r)">Already done</button>
          </li>
        </ul>
        <button v-if="quests.rows.length > shownRows.length" type="button" class="btn-text pd-q-more" @click="allQuests = true">Show {{ quests.rows.length - shownRows.length }} more</button>
        <div v-if="plan.questList?.length > 1" class="pd-order">
          <h5>Do them in this order</h5>
          <ol>
            <li v-for="q in plan.questList" :key="q.id"><b>{{ q.name }}</b><span class="stat-gain">+{{ formatNum(q.xp) }} xp</span><small v-if="q.why">{{ q.why }}</small></li>
          </ol>
        </div>
        <p v-if="plan.questList?.length" class="planner-hint">These quests are done first, which takes {{ formatHours(plan.questHours || 0) }} and skips part of the training below.</p>
        <p v-if="quests.done.length" class="pd-done">
          <span class="pd-done-label"><svg class="pd-tick" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>Already finished</span>
          <button v-for="q in quests.done" :key="q.id" class="pd-done-chip" type="button" title="Not finished after all? Click to count it again." @click="setQuestDone(q.name, false)">{{ q.name }} ×</button>
        </p>
      </section>

      <section v-if="tab === 'requirements'" class="pd-sec">
        <p class="pd-boost-note pd-boost-lead">What each method on this route asks for. <RouterLink :to="{ name: 'quests' }">Tick off quests and diaries in the tracker</RouterLink></p>
        <div v-for="a in routeMethods" :key="a.method.id" class="goal-req-method" :class="`is-${a.state}`">
          <div class="goal-req-head">
            <b>{{ a.method.name }}</b>
            <span class="goal-req-state">{{ STATE_TEXT[a.state] }}</span>
          </div>
          <RequirementList :items="a.items" :method-name="a.method.name" />
        </div>
      </section>
    </div>
  </div>
</template>

<script setup>
import { ironModeRef } from '@/composables/useAccountType'
import { computed, inject, ref } from 'vue'
import PlannerMaterials from '@/components/planner/PlannerMaterials.vue'
import PlannerPlanMap from '@/components/planner/PlannerPlanMap.vue'
import { mapSteps } from '@/utils/planMap'
import { plannerRequirementContext } from '@/composables/plannerRequirementContext'
import RequirementList from '@/components/planner/RequirementList.vue'
import { useRouteRequirements } from '@/composables/useRouteRequirements'
import { materialsForPlan } from '@/utils/plannerTools'
import { getQuest, questsForSkill, withPrerequisites, withoutQuest, withoutUnreachable } from '@/data/quests'
import { track } from '@/utils/analytics'
import { useRequirements } from '@/composables/useRequirements'
import { useDoneQuests } from '@/composables/useDoneQuests'
import { formatHours, formatNum, levelAtXp } from '@/utils/planner'
import { hoursForXp } from '@/utils/methodRates'
import { activeBoostIds, boostsForSkill, outfitPct, piecesOf } from '@/data/xpBoosts'
import { buyOf } from '@/utils/priceBook'
import { gpText } from '@/utils/geFormat'

// Everything a skill's route needs, read-only: what to buy (at live Grand Exchange prices), which quests it does first, and what each method
// requires. It sits under the route on the plan page, folded to one line that says what is inside; the skill editor has the same things to change.
const props = defineProps({
  plan: { type: Object, required: true },
  goal: { type: Object, required: true },
})
const emit = defineEmits(['patch'])

const STATE_TEXT = { blocked: 'Requirement missing', unconfirmed: 'Needs confirming', planned: 'Your plan covers it', available: 'Requirements met' }
const tab = ref('')
const pick = (key) => {
  tab.value = tab.value === key ? '' : key
  if (tab.value) track('planner_details_opened', { skill: props.goal.skill, part: key })
}
const id = computed(() => props.goal.skill.toLowerCase())
const mats = computed(() => materialsForPlan(props.plan))
// Whether there is anything to list for the materials (a priced list, or a note that some items are not tracked).
const matsListed = computed(() => !!(mats.value.rows.length || mats.value.untracked.length || mats.value.supplies.length))
// A route with nothing to buy, no quests and no requirements has nothing to open.
// The quests that give free xp in this skill: what is in the plan, what could be added, and what is already finished.
const { setQuestDone, confirmations, setAnswer, setMany } = useRequirements()
const doneQuestIds = useDoneQuests()
const quests = computed(() => {
  const skill = props.goal.skill
  const all = questsForSkill(skill)
  const done = new Set(doneQuestIds.value)
  const plannedList = props.plan.questList || []
  const planned = new Set(plannedList.map((q) => q.id))
  const remaining = Math.max((props.plan.targetXp || 0) - (props.plan.currentXp || 0), 0)
  const plannedXp = plannedList.reduce((sum, q) => sum + q.xp, 0)
  // Every quest that gives xp in this skill is offered (the ones you can still use, biggest first, locked ones too), so ticking one never brings new
  // ones in. The only rows that can be added are the quests a ticked one needs first, which the plan has to do too: those say so.
  const offered = new Set(all.filter((x) => !done.has(x.id) && x.rewards[skill] <= remaining).map((x) => x.id))
  const have = levelAtXp((props.plan.currentXp || 0) + plannedXp, true)
  const rows = []
  if (remaining) {
    for (const quest of all.filter((x) => offered.has(x.id))) {
      const on = planned.has(quest.id)
      const need = quest.reqs[skill]
      // A level the quest asks for can come from the quests already ticked: they are done first.
      rows.push({ id: quest.id, name: quest.name, xp: quest.rewards[skill], need, needs: quest.needs, minutes: quest.minutes, on, locked: !on && need != null && have < need, have, first: false })
    }
  }
  for (const q of plannedList) {
    if (offered.has(q.id)) continue
    const full = getQuest(q.id)
    rows.push({ id: q.id, name: q.name, xp: q.xp, needs: full?.needs || '', minutes: q.minutes || full?.minutes || 0, on: true, locked: false, first: true })
  }
  const position = new Map(all.map((q, i) => [q.id, i]))
  rows.sort((a, b) => (position.get(a.id) ?? 1e9) - (position.get(b.id) ?? 1e9))
  return { rows, options: rows.filter((r) => !r.on), done: all.filter((q) => done.has(q.id)) }
})
// The first eight, and any quest that is ticked or needed first; "Show more" opens the rest.
const QUEST_LIMIT = 8
const allQuests = ref(false)
const shownRows = computed(() => {
  const rows = quests.value.rows
  if (allQuests.value || rows.length <= QUEST_LIMIT) return rows
  const top = new Set(rows.slice(0, QUEST_LIMIT).map((r) => r.id))
  return rows.filter((r) => top.has(r.id) || r.on)
})
// Ticking a quest ticks what it needs first; unticking one unticks whatever needs it. The plan changes as you click.
function toggleQuest(id) {
  const current = props.goal.quests || []
  const on = !current.includes(id)
  track('planner_quest_toggled', { quest: id, skill: props.goal.skill, enabled: on, source: 'details' })
  // Unticking one also drops a quest that only had its level because of it.
  emit('patch', { quests: on ? withPrerequisites([...current, id]) : withoutUnreachable(withoutQuest(current, id), { skill: props.goal.skill, startXp: props.plan.currentXp || 0, done: new Set(doneQuestIds.value) }) })
}
function markDone(row) {
  track('planner_quest_marked_done', { quest: row.id, skill: props.goal.skill, source: 'details' })
  setQuestDone(row.name, true)
}
const hasQuestInfo = computed(() => !!(quests.value.rows.length || quests.value.done.length))

// --- XP boosts: gear and perks that raise this skill's XP an hour (data/xpBoosts.js). The answers are the same ones the planner keeps for gear and
// quests, so they are saved in the browser and the account.
const boostIds = computed(() => activeBoostIds(confirmations.value))
const boosts = computed(() => boostsForSkill(props.goal.skill, boostIds.value))
const pieces = computed(() => (boosts.value.outfit ? piecesOf(boosts.value.outfit) : []))
const has = (id) => confirmations.value[id] === 'have'
const allPieces = computed(() => pieces.value.length > 0 && pieces.value.every((p) => has(p.id)))
const outfitNow = computed(() => (boosts.value.outfit ? outfitPct(boosts.value.outfit, boostIds.value) : 0))
function setHave(id, on) {
  track('planner_xp_boost_toggled', { boost: id, skill: props.goal.skill, enabled: on })
  setAnswer(id, on ? 'have' : null)
}
function toggleSet() {
  const on = !allPieces.value
  track('planner_xp_boost_toggled', { boost: boosts.value.outfit.key, skill: props.goal.skill, enabled: on, set: true })
  setMany(Object.fromEntries(pieces.value.map((p) => [p.id, on ? 'have' : null])))
}
// What the boosts save on this goal: for each stretch trained with a boosted method, the hours it would take at the method's own rate, less what it takes.
const boostSaved = computed(() =>
  (props.plan.segments || []).reduce((sum, seg) => {
    const base = seg.method?.boost?.base
    if (!base || seg.hours == null) return sum
    const without = hoursForXp(base, seg.fromXp, seg.toXp)
    return without != null ? sum + Math.max(without - seg.hours, 0) : sum
  }, 0),
)
// The stretches of this skill as steps, and how many of them have a place on a guide map (the tab is only offered then).
const reqCtx = inject(plannerRequirementContext, null)
const orderSteps = computed(() => (props.plan.segments || []).map((seg, i) => ({ id: `${props.goal.skill}:${i}`, skill: props.goal.skill, seg })))
const onMap = computed(() => mapSteps(orderSteps.value, reqCtx?.value || {}).filter((m) => m.mapped).length)
const allClear = computed(() => !onMap.value && !boosts.value.any && !matsListed.value && !hasQuestInfo.value && !routeMethods.value.length)
// What the materials cost to buy now, or null when none of them has a price yet.
const cost = computed(() => {
  let total = 0
  let any = false
  for (const t of mats.value.totals) {
    const each = buyOf(t.name)
    if (each != null) {
      total += each * t.qty
      any = true
    }
  }
  return any ? Math.round(total) : null
})
const { routeMethods } = useRouteRequirements(computed(() => props.plan))
const blocked = computed(() => routeMethods.value.filter((a) => a.state === 'blocked').length)

// The row of parts, each with a short preview of what is inside it (only the parts that have something to show).
const tabs = computed(() => {
  const out = []
  if (boosts.value.any) out.push({ key: 'boosts', label: 'XP boosts', value: boostSaved.value >= 0.1 ? `saves ${formatHours(boostSaved.value)}` : '', live: boostSaved.value >= 0.1 })
  if (matsListed.value) {
    const n = mats.value.totals.length
    const noun = ironModeRef.value ? (n === 1 ? 'supply' : 'supplies') : n === 1 ? 'material' : 'materials'
    out.push({ key: 'materials', label: ironModeRef.value ? 'Supplies' : 'Materials', value: n ? `${n} ${noun}${cost.value != null ? ` · ${gpText(cost.value)} gp` : ''}` : 'not listed' })
  }
  if (hasQuestInfo.value) {
    const planned = props.plan.questList?.length || 0
    const options = quests.value.options.length
    out.push({ key: 'quests', label: 'Quests', value: planned ? `${planned} in the plan` : options ? `${options} to consider` : 'finished' })
  }
  if (routeMethods.value.length) {
    const n = routeMethods.value.length
    out.push({ key: 'requirements', label: 'Requirements', value: blocked.value ? `${blocked.value} missing` : `${n} ${n === 1 ? 'set' : 'sets'}`, bad: !!blocked.value })
  }
  if (onMap.value) out.push({ key: 'order', label: 'Training order', value: `${onMap.value} on the map` })
  return out
})
</script>
