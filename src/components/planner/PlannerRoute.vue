<template>
  <!-- A route that can be edited reads as a timeline of levels: each stop is the level a method starts at, the line between two stops can take a new method -->
  <ol v-if="skill && (segments.length || questList.length)" class="rtl" aria-label="Training route by level">
    <li v-if="questList.length" class="rtl-stop">
      <span class="rtl-dot" aria-hidden="true" />
      <div class="rtl-level"><b>Quests</b><small>done first</small></div>
      <div class="rtl-card rtl-quest" :class="{ 'is-pick': canEditQuests }" :title="canEditQuests ? 'See and change the quests' : questTitle" v-bind="canEditQuests ? { role: 'button', tabindex: 0, 'aria-haspopup': 'dialog', 'aria-label': `See and change the ${questList.length === 1 ? 'quest' : 'quests'}` } : {}" @click="canEditQuests && (questOpen = true)" @keydown.enter.self.prevent="canEditQuests && (questOpen = true)" @keydown.space.self.prevent="canEditQuests && (questOpen = true)">
        <span class="rtl-main">
          <span class="rtl-name">{{ questList.length === 1 ? questList[0].name : `${questList.length} quests first, in order` }}</span>
          <small class="rtl-meta">{{ questList.length === 1 ? 'it skips the early levels' : questNames }} · {{ formatNum(questXp) }} xp</small>
        </span>
        <span class="rtl-nums"><span class="planner-step-gp">Free</span><span class="planner-step-hours">{{ formatQuestTime(questMinutes) }}</span></span>
        <span v-if="canEditQuests" class="planner-step-chev"><span class="planner-step-change">Details</span><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg></span>
      </div>
    </li>
    <template v-for="(seg, k) in segments" :key="k">
      <li v-if="k > 0 || questList.length" class="rtl-add">
        <button type="button" class="rtl-add-btn" :aria-label="`Add a method at level ${seg.startLevel}`" aria-haspopup="dialog" @click="openAt(k)">
          <i aria-hidden="true" /><span>Add a method at level {{ seg.startLevel }}</span>
        </button>
      </li>
      <li class="rtl-stop" :class="{ 'is-done': seg.done }">
        <span class="rtl-dot" aria-hidden="true" />
        <div class="rtl-level"><b>Level {{ seg.startLevel }}</b><small>{{ seg.endLevel - seg.startLevel }} {{ seg.endLevel - seg.startLevel === 1 ? 'level' : 'levels' }}</small></div>
        <div
          :class="['rtl-card', 'is-pick', `planner-step-${seg.kind}`, { 'planner-step-gap': !seg.method, 'is-done': seg.done }]"
          role="button"
          tabindex="0"
          aria-haspopup="dialog"
          :aria-label="`Choose a method for levels ${seg.startLevel} to ${seg.endLevel}`"
          title="Choose a method for these levels"
          @click="editing = k"
          @keydown.enter.self.prevent="editing = k"
          @keydown.space.self.prevent="editing = k"
        >
          <span class="rtl-main">
            <!-- The picture stands alone on the left; the name and the line under it start at the same place -->
            <img v-if="iconOf(seg.method)" class="route-ico" :src="iconOf(seg.method)" alt="" width="22" height="22" loading="lazy" /><span v-else class="route-ico" aria-hidden="true" />
            <span class="rtl-name">
              {{ seg.method ? seg.method.name : 'No catalog method' }}
              <RouteReqTip v-if="flag(seg)" :flag="flag(seg)" />
              <em v-if="badgeOf(seg)" class="rtl-badge" :class="`is-${badgeOf(seg).kind}`" :title="badgeOf(seg).title">{{ badgeOf(seg).text }}</em>
            </span>
            <small class="rtl-meta">
              <span class="rm-xp">{{ formatNum(seg.xp) }} xp</span><template v-if="seg.xpPerHour"><i class="rm-dot" aria-hidden="true" /><span class="rm-rate" :title="rateNote(seg)">~{{ seg.calendar ? `${formatNum(seg.xpPerDay)} xp/day` : `${rateText(seg)} xp/h` }}</span><RateLadderTip v-if="!seg.calendar && stepRangeText(seg.method, seg.startLevel, seg.endLevel)" :method="seg.method" :start-level="seg.startLevel" :end-level="seg.endLevel">{{ stepRangeText(seg.method, seg.startLevel, seg.endLevel) }} as you level</RateLadderTip></template>
            </small>
            <small v-if="placesLine(seg.method)" class="rtl-where" title="The best places to train this. Open the method to see them all."><svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.3" /></svg>{{ placesLine(seg.method) }}</small>
          </span>
          <span class="rtl-nums">
            <span class="planner-step-gp gp-figure" :class="gpClass(seg.netGp)"><i v-if="seg.method && seg.method.id && isLive(seg.method.id, seg.method.xpPerHour)" class="live-dot" title="Worked out from live Grand Exchange prices" aria-hidden="true" /><GpTip :method="seg.method && !seg.netGpRange && seg.method.gpPerHour !== undefined && seg.method.id ? segmentMethod(seg) : null" :hours="seg.hours">{{ seg.netGp == null ? 'Unpriced' : seg.netGpRange ? formatGpRange(seg.netGpRange) : formatGp(seg.netGp) }}</GpTip></span>
            <span class="planner-step-hours">{{ seg.hours == null ? '-' : seg.calendar ? daysLabel(seg) : formatHours(seg.hours) }}</span>
          </span>
          <span class="planner-step-chev"><span class="planner-step-change">Change</span><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg></span>
        </div>
      </li>
    </template>
    <li v-if="segments.length" class="rtl-add">
      <button type="button" class="rtl-add-btn" :aria-label="`Add a method before level ${segments[segments.length - 1].endLevel}`" aria-haspopup="dialog" @click="openAt(segments.length)">
        <i aria-hidden="true" /><span>Add a method before level {{ segments[segments.length - 1].endLevel }}</span>
      </button>
    </li>
    <li v-if="segments.length" class="rtl-stop rtl-end">
      <span class="rtl-dot" aria-hidden="true" />
      <div class="rtl-level"><b>Level {{ segments[segments.length - 1].endLevel }}</b><small>goal</small></div>
    </li>
  </ol>
  <ol v-else-if="segments.length || questList.length" class="planner-route">
    <li v-if="questList.length" class="planner-step planner-step-quest" :title="questTitle">
      <span class="planner-step-levels">Quests</span>
      <span class="planner-step-name">
        {{ questList.length === 1 ? questList[0].name : `${questList.length} quests first, in order` }}
        <em>{{ questList.length === 1 ? 'done first, it skips the early levels' : questNames }}</em>
      </span>
      <span class="planner-step-meta">{{ formatNum(questXp) }} xp</span>
      <span class="planner-step-gp">Free</span>
      <span class="planner-step-hours">{{ formatQuestTime(questMinutes) }}</span>
    </li>
    <li
      v-for="(seg, k) in segments"
      :key="k"
      :class="['planner-step', `planner-step-${seg.kind}`, { 'planner-step-gap': !seg.method, 'is-pick': !!skill, 'is-done': seg.done }]"
      v-bind="skill ? { role: 'button', tabindex: 0, 'aria-haspopup': 'dialog', 'aria-label': `Choose a method for levels ${seg.startLevel} to ${seg.endLevel}`, title: 'Choose a method for these levels' } : {}"
      @click="skill && (editing = k)"
      @keydown.enter.self.prevent="skill && (editing = k)"
      @keydown.space.self.prevent="skill && (editing = k)"
    >
      <span class="planner-step-levels">{{ seg.startLevel }} → {{ seg.endLevel }}</span>
      <span class="planner-step-name">
        <img v-if="iconOf(seg.method)" class="route-ico" :src="iconOf(seg.method)" alt="" width="20" height="20" loading="lazy" /><span v-else class="route-ico" aria-hidden="true" />{{ seg.method ? seg.method.name : 'No catalog method' }}
        <RouteReqTip v-if="flag(seg)" :flag="flag(seg)" />
        <em v-if="badgeOf(seg)" class="rtl-badge" :class="`is-${badgeOf(seg).kind}`" :title="badgeOf(seg).title">{{ badgeOf(seg).text }}</em>
        <em v-if="placesLine(seg.method)" class="rm-where" title="The best places to train this. Open the step to see them all."><svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.3" /></svg>{{ placesLine(seg.method) }}</em>
      </span>
      <span class="planner-step-meta">
        <span class="rm-xp">{{ formatNum(seg.xp) }} xp</span><template v-if="seg.xpPerHour"><i class="rm-dot" aria-hidden="true" /><span class="rm-rate" :title="rateNote(seg)">~{{ seg.calendar ? `${formatNum(seg.xpPerDay)} xp/day` : `${rateText(seg)} xp/h` }}</span><RateLadderTip v-if="!seg.calendar && stepRangeText(seg.method, seg.startLevel, seg.endLevel)" :method="seg.method" :start-level="seg.startLevel" :end-level="seg.endLevel">{{ stepRangeText(seg.method, seg.startLevel, seg.endLevel) }} as you level</RateLadderTip></template>
      </span>
      <span class="planner-step-gp gp-figure" :class="gpClass(seg.netGp)"><i v-if="seg.method && seg.method.id && isLive(seg.method.id, seg.method.xpPerHour)" class="live-dot" title="Worked out from live Grand Exchange prices" aria-hidden="true" /><GpTip :method="seg.method && !seg.netGpRange && seg.method.gpPerHour !== undefined && seg.method.id ? segmentMethod(seg) : null" :hours="seg.hours">{{ seg.netGp == null ? 'Unpriced' : seg.netGpRange ? formatGpRange(seg.netGpRange) : formatGp(seg.netGp) }}</GpTip></span>
      <span class="planner-step-hours">{{ seg.hours == null ? '-' : seg.calendar ? daysLabel(seg) : formatHours(seg.hours) }}</span>
      <span v-if="skill" class="planner-step-chev"><span class="planner-step-change">Change</span><svg v-if="skill" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg></span>
    </li>
  </ol>

  <PlannerQuestSheet v-if="canEditQuests && questOpen" :skill="skill" :planned="questList" :ids="questGoal.quests || []" :current-xp="questGoal.currentXp || 0" :target-xp="questGoal.targetXp || 0" :rate="routeRate" @update="(ids) => emit('quests', ids)" @close="questOpen = false" />

  <!-- The choices open over the page, so nothing underneath moves -->
  <Teleport to="body">
    <div v-if="skill && current" class="modal-overlay msheet-overlay" @click.self="close">
      <div class="modal-card msheet" role="dialog" aria-modal="true" aria-labelledby="msheet-h">
        <div class="share-modal-header">
          <h2 id="msheet-h">{{ current.kind === 'custom' ? 'Add a method' : `Method for levels ${current.startLevel} to ${current.endLevel}` }}</h2>
          <button ref="closeBtn" class="btn-text" type="button" aria-label="Close" @click="close">✕</button>
        </div>
        <div class="msheet-tabs pm-tabs" role="tablist" aria-label="Which methods to show">
          <button type="button" role="tab" :aria-selected="tab === 'best'" :class="{ active: tab === 'best' }" @click="setTab('best')">Recommended<small>the best options for these levels</small></button>
          <button type="button" role="tab" :aria-selected="tab === 'all'" :class="{ active: tab === 'all' }" @click="setTab('all')">All training methods<small>{{ catalogue.length }} you can use in this route</small></button>
          <button type="button" role="tab" :aria-selected="tab === 'own'" :class="{ active: tab === 'own' }" @click="setTab('own')">Your own<small>{{ haveSaved ? `${savedCount} saved` : 'enter your own rates' }}</small></button>
        </div>
        <!-- One search across every method of the skill and the player's own saved ones -->
        <label class="msheet-find">
          <span class="sr-only">Search methods</span>
          <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <input v-model="query" type="search" autocomplete="off" placeholder="Search all methods, including your own" />
        </label>
        <!-- Only this part scrolls: the title and tabs above and the levels bar below stay in view -->
        <div class="msheet-body">
        <p v-if="current.kind === 'manual'" class="msheet-reset">
          You picked <b>{{ current.method?.name }}</b> for these levels.
          <button class="btn-text" type="button" @click="apply(null)">Let the planner pick instead</button>
        </p>
        <template v-if="searching">
          <MethodPicker
            v-if="found.length"
            key="search"
            :from-level="current.startLevel"
            :to-level="current.endLevel"
            inline
            initial-sort="level"
            :model-value="pickedId || current.method?.id || ''"
            :methods="found"
            :note-for="noteFor"
            :allow-custom="false"
            :farm-runs="farmRuns"
            :edit-runs="editRuns"
            @update:farm-runs="(v) => emit('farm-runs', v)"
            @update:model-value="(id) => select(current, id)"
          />
          <section v-if="ownFound.length" class="msheet-own-found" aria-label="Your own methods">
            <h4 class="msheet-sub">Your own</h4>
            <MethodPicker key="search-own" inline :allow-custom="false" model-value="" :methods="ownFound.map(asMethod)" @update:model-value="useOwn" />
          </section>
          <p v-if="!found.length && !ownFound.length" class="msheet-note">No method matches "{{ query.trim() }}". Clear the search to see them all.</p>
        </template>
        <template v-else>
        <p v-if="tab === 'best' && !best.length" class="msheet-note">No method in the catalog covers these levels. Open All training methods to see what exists for {{ skill }}.</p>
        <p v-if="tab === 'all'" class="msheet-note">Pick a method, then choose which levels to use it for. Anywhere it does not reach, the planner fills in the rest.</p>
        <!-- Something the list does not have: the player's own methods, saved ones to reuse and a form for a new one -->
        <CustomMethodFields v-if="tab === 'own'" v-model="own" :skill="skill" />
        <MethodPicker
          v-else
          :key="tab"
          :from-level="current.startLevel"
          :to-level="current.endLevel"
          inline
          :initial-sort="tab === 'best' ? 'xp' : 'level'"
          :model-value="pickedId || current.method?.id || ''"
          :methods="shown"
          :note-for="noteFor"
          :allow-custom="false"
          :farm-runs="farmRuns"
          :edit-runs="editRuns"
          @update:farm-runs="(v) => emit('farm-runs', v)"
          @update:model-value="(id) => select(current, id)"
        />
        </template>
        </div>
        <!-- A method is picked first; then the levels it is used for are chosen here and confirmed with one button -->
        <div v-if="picked || ownChoice" class="msheet-apply" role="group" aria-label="Levels to use it for">
          <div class="msheet-apply-line">
            <span>Use <b>{{ picked ? picked.name : ownChoice.name || CUSTOM_NAME }}</b> for levels from</span>
            <select v-model.number="rangeFrom" aria-label="From level" @change="fixRange('from')"><option v-for="l in fromOptions" :key="l" :value="l">{{ l }}</option></select>
            <span>to</span>
            <select v-model.number="rangeTo" aria-label="To level" @change="fixRange('to')"><option v-for="l in toOptions" :key="l" :value="l">{{ l }}</option></select>
          </div>
          <button type="button" class="btn btn-primary" @click="ownChoice ? applyOwn() : apply()">{{ unchanged ? 'Keep it' : 'Use it' }}</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, inject, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import GpTip from '@/components/planner/GpTip.vue'
import MethodPicker from '@/components/planner/MethodPicker.vue'
import PlannerQuestSheet from '@/components/planner/PlannerQuestSheet.vue'
import CustomMethodFields from '@/components/planner/CustomMethodFields.vue'
import { useCustomMethods } from '@/composables/useCustomMethods'
import { asMethod } from '@/utils/customMethods'
import { routeFlag } from '@/utils/requirements'
import { averageBetween, hasTypicalRange, segmentMethod, stepRangeText, typicalRangeText } from '@/utils/methodRates'
import RouteReqTip from '@/components/planner/RouteReqTip.vue'
import RateLadderTip from '@/components/planner/RateLadderTip.vue'
import { plannerRequirementContext } from '@/composables/plannerRequirementContext'
import { methodsForSkill } from '@/data/trainingMethods'
import { methodIconSrc } from '@/data/methodIcons'
import { formatNum, formatHours, formatGp, formatGpRange, CUSTOM_ID, CUSTOM_NAME, cleanCustomMethod } from '@/utils/planner'
import { daysLabel } from '@/utils/farmingRuns'
import { isLive } from '@/utils/methodPricing'
import { placesLine } from '@/data/methodLocations'

// A step's xp an hour: the best case the wiki gives, with what a typical player gets when the method differs a lot ('830K-1.1M').
const rateText = (seg) => (hasTypicalRange(seg.method) ? typicalRangeText(seg.method, seg.xpPerHour) : formatNum(seg.xpPerHour))
const rateNote = (seg) => (hasTypicalRange(seg.method) && !seg.calendar ? 'From what a typical player gets (our estimate) up to the best case the wiki gives.' : undefined)

// With a skill, every step can be changed: the player picks the method for that set of levels and the parent stores it.
const props = defineProps({
  segments: { type: Array, required: true },
  skill: { type: String, default: '' },
  // The quests done before the route starts: [{ id, name, xp, minutes }] (from planGoal's questList).
  quests: { type: Array, default: () => [] },
  // With this ({ quests: ids, currentXp, targetXp }) the quests row opens a window to see each quest and add or remove them; the parent stores the ids ('quests').
  questGoal: { type: Object, default: null },
  // For Farming: the runs a day of each kind of patch the goal does, and whether they can be changed from the method list ('farm-runs').
  farmRuns: { type: Object, default: null },
  editRuns: { type: Boolean, default: false },
})
const emit = defineEmits(['set', 'quests', 'farm-runs'])
const questOpen = ref(false)
const canEditQuests = computed(() => !!props.questGoal && !!props.skill && questList.value.length > 0)
// xp an hour over the whole route, to say how much training time the quests save.
const routeRate = computed(() => {
  const xp = props.segments.reduce((sum, s) => sum + (s.hours ? s.xp : 0), 0)
  const hours = props.segments.reduce((sum, s) => sum + (s.hours || 0), 0)
  return hours > 0 ? xp / hours : 0
})

const questList = computed(() => props.quests || [])
const questXp = computed(() => questList.value.reduce((sum, x) => sum + x.xp, 0))
const questMinutes = computed(() => questList.value.reduce((sum, x) => sum + x.minutes, 0))
// In the order they are done, so the line reads as the route: each one after what it needs.
const questNames = computed(() => questList.value.map((x) => x.name).join(' → '))
const questTitle = computed(() => questList.value.map((x, i) => `${i + 1}. ${x.name}: +${formatNum(x.xp)} xp${x.why ? ` (${x.why})` : ''}`).join('\n'))
const formatQuestTime = (min) => (min >= 60 ? formatHours(min / 60) : `~${min} min`)

const editing = ref(-1)
// Opened from the link under the steps instead of from one step: the whole route, a range the player then narrows down.
const custom = ref(null)
// The levels the pick will be used for. It starts as the step's levels, and the player can widen or move it (even across several steps).
const bounds = computed(() => ({ start: props.segments[0]?.startLevel ?? 1, end: props.segments[props.segments.length - 1]?.endLevel ?? 99 }))
// The method picked in the list, waiting for its levels to be confirmed, and the levels chosen for it.
const pickedId = ref(null)
const picked = computed(() => (pickedId.value ? methodsForSkill(props.skill).find((m) => m.id === pickedId.value) || null : null))
const rangeFrom = ref(1)
// Nothing to change: the step's own method with the step's own levels.
const unchanged = computed(() => {
  const seg = current.value
  if (!seg || seg.kind === 'custom' || rangeFrom.value !== seg.startLevel || rangeTo.value !== seg.endLevel) return false
  if (ownChoice.value) return !!seg.method?.custom && seg.method.name === (ownChoice.value.name || CUSTOM_NAME) && seg.method.xpPerHour === ownChoice.value.xpPerHour && (seg.method.gpPerHour ?? null) === ownChoice.value.gpPerHour
  return !!picked.value && picked.value.id === seg.method?.id
})
// The player's own method: whether its form is open, what is typed in it, and the cleaned figures once there are enough to use.
const ownOpen = computed(() => tab.value === 'own')
const customs = useCustomMethods()
const savedCount = computed(() => (props.skill ? customs.methodsFor(props.skill).length : 0))
const haveSaved = computed(() => savedCount.value > 0)
const own = ref({ name: '', xpPerHour: null, gpPerHour: null, intensity: '', minLevel: null, note: '' })
const ownChoice = computed(() => (ownOpen.value ? cleanCustomMethod(own.value) : null))
function showOwn() {
  tab.value = 'own'
  pickedId.value = null
}
const rangeTo = ref(99)
const current = computed(() => (editing.value >= 0 ? props.segments[editing.value] : custom.value ? { kind: 'custom', startLevel: custom.value.start, endLevel: custom.value.end, method: null } : null))
// The first level is the lowest the method can be started at (or where the route starts, if that is later); the last is up to the route's end.
// The last level a range can reach: the route's end, or (for a method of your own, which may need a high level) up to 99, which raises the goal to match.
const reach = computed(() => (ownOpen.value ? Math.max(99, bounds.value.end) : bounds.value.end))
const fromOptions = computed(() => {
  const lo = Math.max(bounds.value.start, picked.value?.minLevel ?? ownChoice.value?.minLevel ?? 1)
  const hi = Math.max(reach.value - 1, lo)
  return Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)
})
const toOptions = computed(() => Array.from({ length: Math.max(reach.value - rangeFrom.value, 1) }, (_, i) => rangeFrom.value + 1 + i))
function setRange(from, to) {
  rangeFrom.value = from
  rangeTo.value = to
}
// Keeps the two levels inside the options and in order (at least one level apart).
function fixRange(edited) {
  const lo = fromOptions.value[0]
  const end = reach.value
  let from = Math.min(Math.max(Math.round(Number(rangeFrom.value)) || lo, lo), Math.max(end - 1, lo))
  let to = Math.min(Math.max(Math.round(Number(rangeTo.value)) || end, from + 1), end)
  if (edited === 'to' && to <= from) from = Math.max(to - 1, lo)
  setRange(from, to)
}
const openRange = () => {
  custom.value = { start: bounds.value.start, end: bounds.value.end }
  editing.value = -1
}
// The "+" on the line before step k: a new method starting at the level that step starts at. On the line after the last step (k is the
// number of steps) it opens on the last step's levels, to be narrowed down (say 75 to 90) with the level dropdowns.
const openAt = (k) => {
  const seg = props.segments[Math.min(k, props.segments.length - 1)]
  custom.value = { start: seg.startLevel, end: seg.endLevel }
  editing.value = -1
}
// A small badge by a step's method name saying why the route uses it (the longer wording is its tooltip).
const badgeOf = (seg) => {
  if (seg.done && seg.kind !== 'manual') return { kind: 'done', text: 'Done', title: 'Already trained' }
  if (seg.kind === 'manual') return seg.done ? { kind: 'manual', text: 'Your pick', title: 'What you picked for these levels' } : { kind: 'manual', text: 'Your pick', title: 'You picked this method for these levels' }
  return { main: { kind: 'main', text: 'Chosen', title: 'The method you chose' }, prep: { kind: 'prep', text: 'To unlock', title: 'Trained to unlock the method you chose' }, post: { kind: 'post', text: 'After cap', title: 'Used after the method you chose caps out' } }[seg.kind] || null
}
const iconOf = (m) => methodIconSrc(m)
const closeBtn = ref(null)
const close = () => {
  query.value = ''
  editing.value = -1
  custom.value = null
  pickedId.value = null
}

// Two views of the choices for a step: the few best options, or every method that works for all of those levels.
const tab = ref('best') // 'best', 'all' or 'own'
// The search box: every method of the skill that can be used in this route, and the player's own saved ones, matched on any words of the name, what it needs and what it is.
const query = ref('')
const words = computed(() => query.value.toLowerCase().split(/\s+/).filter(Boolean))
const searching = computed(() => words.value.length > 0)
const matches = (text) => words.value.every((w) => text.includes(w))
const found = computed(() => (searching.value ? catalogue.value.filter((m) => matches(`${m.name} ${m.description || ''} ${m.requirements || ''} ${m.intensity || ''}`.toLowerCase())) : []))
const ownFound = computed(() => (searching.value && props.skill ? customs.methodsFor(props.skill).filter((m) => matches(`${m.name} ${m.note || ''} ${m.intensity || ''}`.toLowerCase())) : []))
// A saved method of the player's own picked from the results: its figures go in the Your own form, ready to use.
function useOwn(id) {
  const m = customs.methodsFor(props.skill).find((x) => asMethod(x).id === id)
  if (!m) return
  own.value = { name: m.name, xpPerHour: m.xpPerHour, gpPerHour: m.gpPerHour ?? null, intensity: m.intensity || '', minLevel: m.minLevel || null, note: m.note || '' }
  showOwn()
  query.value = ''
}
function setTab(next) {
  query.value = ''
  if (next === 'own') showOwn()
  else tab.value = next
}
// Every method that can be used somewhere in these levels. The ones that cover all of them are the best fit for the whole stretch;
// the others (they start later, or stop earlier) are still choices, and are used for the levels they cover.
const all = computed(() => (current.value ? overlapping(current.value.startLevel, current.value.endLevel) : []))
const covers = (m, from, to) => m.minLevel <= from && (m.maxLevel == null || m.maxLevel >= to - 1)
const whole = computed(() => (current.value ? all.value.filter((m) => covers(m, current.value.startLevel, current.value.endLevel)) : []))
// A method's xp an hour across these levels (its tiers averaged over them), so the shortlist ranks what the player would really get.
const rateHere = (m) => averageBetween(m, current.value.startLevel, current.value.endLevel)
const best = computed(() => {
  const list = whole.value.length ? whole.value : all.value
  if (!list.length) return []
  const ids = new Set()
  const top = (items, score) => items.length && ids.add(items.reduce((a, b) => (score(b) > score(a) ? b : a)).id)
  top(list, rateHere)
  top(list.filter((m) => !ids.has(m.id)), rateHere) // runner-up on XP
  // Anything nearly as fast as the best is worth a look too (a method with no quest, Wilderness or desert needs can be the better choice for a player
  // than the fastest one): up to six by speed, within a quarter of the top rate.
  const byRate = [...list].sort((a, b) => rateHere(b) - rateHere(a))
  const fastest = byRate[0] ? rateHere(byRate[0]) : 0
  for (const m of byRate) if (ids.size < 6 && rateHere(m) >= fastest * 0.75) ids.add(m.id)
  top(list.filter((m) => m.gpPerHour != null && m.gpPerHour > 0), (m) => m.gpPerHour)
  top(list.filter((m) => m.gpPerHour != null), (m) => m.gpPerHour / rateHere(m))
  // The method the route uses for these levels right now stays in view.
  if (current.value?.method?.id && all.value.some((m) => m.id === current.value.method.id)) ids.add(current.value.method.id)
  return all.value.filter((m) => ids.has(m.id))
})
// Every method of the skill that can be started before the route ends: ones meant for lower levels, ones that cover this step, and ones that
// unlock later (picking one asks which levels to use it for, so it can be set for a range that starts above this step).
const catalogue = computed(() => (current.value ? methodsForSkill(props.skill).filter((m) => m.minLevel < bounds.value.end) : []))
// Meant for lower levels: still something you can do, but the planner would not pick it here.
const pastBest = (m, cur) => m.maxLevel != null && m.maxLevel + 1 <= cur.startLevel
const noteFor = (m) => (current.value && pastBest(m, current.value) ? `Best up to level ${m.maxLevel}` : '')
const shown = computed(() => (tab.value === 'best' ? best.value : catalogue.value))
// Escape closes the sheet (and only the sheet, not a dialog underneath it).
const onKey = (e) => {
  if (e.key === 'Escape') {
    // In the search box Escape clears what is typed first.
    if (query.value && e.target?.closest?.('.msheet-find')) {
      e.stopPropagation()
      query.value = ''
      return
    }
    // A dropdown that is open takes the key first, to close its own list.
    if (e.target?.closest?.('.ssel, .crsel')?.querySelector('.ssel-menu, .crsel-menu')) return
    e.stopPropagation()
    close()
  }
}
watch(
  () => editing.value >= 0 || !!custom.value,
  (open) => {
    if (open) {
      // A step that already has a method opens with it selected, and the levels it covers filled in, so they can be changed straight away.
      const ownId = current.value.method?.id
      pickedId.value = ownId && methodsForSkill(props.skill).some((m) => m.id === ownId) ? ownId : null
      // A step that is the player's own method opens with its figures in the form.
      const mine = current.value.method?.custom ? current.value.method : null
      own.value = mine ? { name: mine.name === CUSTOM_NAME ? '' : mine.name, xpPerHour: mine.xpPerHour, gpPerHour: mine.gpPerHour ?? null, intensity: mine.intensity || '', minLevel: mine.minLevel || null, note: mine.description || '' } : { name: '', xpPerHour: null, gpPerHour: null, intensity: '', minLevel: null, note: '' }
      setRange(current.value.startLevel, current.value.endLevel)
      // Start on the best options, unless the pick already made is not one of them.
      const picked = current.value?.kind === 'manual' ? current.value.method?.id : null
      query.value = ''
      tab.value = mine ? 'own' : (picked && !best.value.some((m) => m.id === picked)) || !best.value.length ? 'all' : 'best'
      document.addEventListener('keydown', onKey, true)
      nextTick(() => closeBtn.value?.focus())
    } else document.removeEventListener('keydown', onKey, true)
  },
)
onBeforeUnmount(() => document.removeEventListener('keydown', onKey, true))

// Methods that work for every level from `from` up to (but not including) `to`.
const overlapping = (from, to) => methodsForSkill(props.skill).filter((m) => m.minLevel < to && (m.maxLevel == null || m.maxLevel + 1 > from))
// Picking a method in the list does not change the plan yet: it asks for the levels first (starting with the step's own levels,
// moved to where the method can be started), and "Use ..." confirms. "Let the planner pick" has no levels to ask for, so it applies at once.
function select(seg, id) {
  if (id === '__recommended') return apply(null)
  const m = methodsForSkill(props.skill).find((x) => x.id === id)
  if (!m) return
  pickedId.value = id
  const lo = Math.max(bounds.value.start, m.minLevel)
  const from = Math.min(Math.max(seg.startLevel, m.minLevel), Math.max(bounds.value.end - 1, lo))
  setRange(from, seg.endLevel > from ? seg.endLevel : bounds.value.end)
  nextTick(() => document.querySelector('.msheet-apply')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }))
}
function apply(methodId = pickedId.value) {
  const seg = current.value
  if (methodId) {
    const same = rangeFrom.value === seg.startLevel && rangeTo.value === seg.endLevel
    // The step already uses it (and it was not picked by hand): nothing to change.
    if (seg.kind !== 'custom' && same && methodId === seg.method?.id) return close()
    emit('set', { fromLevel: rangeFrom.value, toLevel: rangeTo.value, methodId })
  } else emit('set', { fromLevel: seg.startLevel, toLevel: seg.endLevel, methodId: null })
  close()
}

// A method of your own that needs a level starts there, like the list's methods do: the levels move up to it when it is set.
watch(
  () => (ownOpen.value ? ownChoice.value?.minLevel ?? 0 : 0),
  (min) => {
    const seg = current.value
    if (!seg) return
    const lo = Math.max(bounds.value.start, min)
    const from = Math.min(Math.max(seg.startLevel, min), Math.max(reach.value - 1, lo))
    setRange(from, seg.endLevel > from ? seg.endLevel : reach.value)
  },
)

function applyOwn() {
  if (!ownChoice.value) return
  emit('set', { fromLevel: rangeFrom.value, toLevel: rangeTo.value, methodId: CUSTOM_ID, custom: ownChoice.value })
  close()
}

const reqCtx = inject(plannerRequirementContext, null)
// A marker next to a step whose method has a missing or unconfirmed requirement.
const flag = (seg) => routeFlag(seg.method, reqCtx?.value)
const gpClass = (gp) => (gp == null ? '' : gp >= 0 ? 'planner-gain' : 'planner-cost')
</script>
