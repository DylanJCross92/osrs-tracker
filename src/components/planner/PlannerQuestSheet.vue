<template>
  <Teleport to="body">
    <div class="modal-overlay msheet-overlay" @click.self="$emit('close')">
      <div class="modal-card msheet qs" role="dialog" aria-modal="true" aria-labelledby="qs-h">
        <div class="share-modal-header">
          <h2 id="qs-h">{{ skill }} quests</h2>
          <button ref="closeBtn" class="btn-text" type="button" aria-label="Close" @click="$emit('close')">✕</button>
        </div>

        <div class="msheet-body">
          <section aria-labelledby="qs-plan-h">
            <h3 id="qs-plan-h" class="qs-h">In your plan, in the order to do them</h3>
            <p v-if="!rows.length" class="qs-note">No quests are in this plan. Add one below to skip some of the early levels.</p>
            <template v-else>
              <p class="qs-sum">
                {{ rows.length }} {{ rows.length === 1 ? 'quest' : 'quests' }} · <span class="stat-gain">+{{ formatNum(totalXp) }} xp</span> · {{ formatTime(totalMinutes) }}
                <template v-if="toLevel > fromLevel"> · takes you from level {{ fromLevel }} to {{ toLevel }}</template>
                <template v-if="savedHours >= 0.1"> · saves about {{ formatHours(savedHours) }} of training</template>
              </p>
              <ol class="qs-list">
                <li v-for="(r, i) in rows" :key="r.id" class="qs-row">
                  <span class="qs-n">{{ i + 1 }}</span>
                  <span class="qs-main">
                    <b>{{ r.name }}</b>
                    <small v-if="r.why">{{ r.why }}</small>
                    <small v-else-if="r.needs">needs {{ r.needs }}</small>
                  </span>
                  <span class="qs-xp stat-gain">+{{ formatNum(r.xp) }} xp</span>
                  <span class="qs-time">{{ formatTime(r.minutes) }}</span>
                  <span class="qs-actions">
                    <button type="button" class="btn-text" title="Take it out of this plan" @click="remove(r.id)">Remove</button>
                    <button type="button" class="btn-text" title="Mark this quest as finished. It is saved and skipped everywhere in the planner." @click="markDone(r)">Already done</button>
                  </span>
                </li>
              </ol>
              <p class="qs-note">Each quest comes after what it needs, and one that asks for a {{ skill }} level comes after the quests that get you there. Times are for a first run.</p>
            </template>
          </section>

          <section v-if="options.length" aria-labelledby="qs-add-h">
            <h3 id="qs-add-h" class="qs-h">Add a quest</h3>
            <ul class="qs-list">
              <li v-for="o in shownOptions" :key="o.id" class="qs-row" :class="{ locked: o.locked }">
                <span class="qs-n" aria-hidden="true">+</span>
                <span class="qs-main">
                  <b>{{ o.name }}</b>
                  <small v-if="o.locked">needs {{ o.need }} {{ skill }} first</small>
                  <small v-else-if="o.before.length">with {{ o.before.join(' and ') }} first</small>
                  <small v-else-if="o.needs">needs {{ o.needs }}</small>
                  <small v-if="!o.locked && o.levels > 0">about {{ o.levels }} {{ o.levels === 1 ? 'level' : 'levels' }} skipped</small>
                </span>
                <span class="qs-xp stat-gain">+{{ formatNum(o.xp) }} xp</span>
                <span class="qs-time">{{ formatTime(o.minutes) }}</span>
                <span class="qs-actions">
                  <button type="button" class="btn-text" :disabled="o.locked" @click="add(o.id)">Add</button>
                  <button type="button" class="btn-text" title="Mark this quest as finished. It is saved and skipped everywhere in the planner." @click="markDone(o)">Already done</button>
                </span>
              </li>
            </ul>
            <button v-if="options.length > LIMIT && !all" type="button" class="btn-text qs-more" @click="all = true">Show {{ options.length - LIMIT }} more</button>
          </section>

          <p v-if="doneList.length" class="qs-done">
            Already finished, so not counted:
            <button v-for="q in doneList" :key="q.id" class="planner-quest-undo" type="button" title="Not finished after all? Click to count it again." @click="setQuestDone(q.name, false)">{{ q.name }} ×</button>
          </p>
        </div>

        <div class="msheet-apply">
          <span class="msheet-apply-line">Changes are saved as you make them.</span>
          <button type="button" class="btn btn-primary" @click="$emit('close')">Done</button>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import { plannerAccountContext } from '@/composables/plannerAccountContext'
import { useRequirements } from '@/composables/useRequirements'
import { useDoneQuests } from '@/composables/useDoneQuests'
import { questFitsBuild } from '@/utils/builds'
import { getQuest, questChain, questsForSkill, withPrerequisites, withoutQuest, withoutUnreachable } from '@/data/quests'
import { formatHours, formatNum, levelAtXp } from '@/utils/planner'
import { track } from '@/utils/analytics'

// Every quest in a skill's plan in row form (what it gives, how long it takes, why it is where it is), with the ones that can be added. The
// parent stores the list of quest ids; the order is worked out by the planner (data/quests.js, questOrder), not set by hand.
const props = defineProps({
  skill: { type: String, required: true },
  // The plan's quests in order: [{ id, name, xp, minutes, why }] (planGoal's questList).
  planned: { type: Array, default: () => [] },
  // The ids chosen for the goal (the planned ones and whatever they need first).
  ids: { type: Array, default: () => [] },
  currentXp: { type: Number, default: 0 },
  targetXp: { type: Number, default: 0 },
  // xp an hour the route trains at, to say how much time the quests save.
  rate: { type: Number, default: 0 },
})
const emit = defineEmits(['update', 'close'])

const LIMIT = 8
const all = ref(false)
const closeBtn = ref(null)
const { setQuestDone } = useRequirements()
const doneQuestIds = useDoneQuests()
const account = inject(plannerAccountContext, null)
const done = computed(() => new Set(doneQuestIds.value))
const doneList = computed(() => questsForSkill(props.skill).filter((q) => done.value.has(q.id)))

const formatTime = (min) => (min >= 60 ? formatHours(min / 60) : `~${Math.max(Math.round(min), 1)} min`)

const rows = computed(() => props.planned.map((q) => ({ ...q, needs: getQuest(q.id)?.needs || '' })))
const totalXp = computed(() => rows.value.reduce((sum, r) => sum + r.xp, 0))
const totalMinutes = computed(() => rows.value.reduce((sum, r) => sum + r.minutes, 0))
const fromLevel = computed(() => levelAtXp(props.currentXp, true))
const toLevel = computed(() => levelAtXp(props.currentXp + Math.min(totalXp.value, Math.max(props.targetXp - props.currentXp, 0)), true))
const savedHours = computed(() => (props.rate > 0 ? Math.min(totalXp.value, Math.max(props.targetXp - props.currentXp, 0)) / props.rate - totalMinutes.value / 60 : 0))

// Quests that could still be added: their reward fits inside the goal, and what they need first is not finished.
const options = computed(() => {
  const inPlan = new Set(props.ids)
  const room = props.targetXp - props.currentXp - totalXp.value
  const startXp = props.currentXp + totalXp.value
  return questsForSkill(props.skill)
    .filter((q) => !done.value.has(q.id) && !inPlan.has(q.id) && q.rewards[props.skill] <= room)
    .filter((q) => !account?.value || questFitsBuild(q, account.value))
    .map((q) => {
      const before = questChain(q.id).slice(0, -1).filter((id) => !done.value.has(id) && !inPlan.has(id))
      const chain = [...before, q.id]
      const xp = chain.reduce((sum, id) => sum + (getQuest(id).rewards[props.skill] || 0), 0)
      const need = q.reqs[props.skill]
      return {
        id: q.id,
        name: q.name,
        needs: q.needs,
        need,
        xp,
        before: before.map((id) => getQuest(id).name),
        minutes: chain.reduce((sum, id) => sum + (getQuest(id).minutes || 0), 0),
        locked: need != null && levelAtXp(startXp + xp - (q.rewards[props.skill] || 0), true) < need,
        levels: levelAtXp(startXp + xp, true) - levelAtXp(startXp, true),
      }
    })
    .filter((o) => o.xp <= room)
    .sort((a, b) => Number(a.locked) - Number(b.locked) || b.xp - a.xp)
})
const shownOptions = computed(() => (all.value ? options.value : options.value.slice(0, LIMIT)))

const opts = () => ({ skill: props.skill, startXp: props.currentXp, done: done.value })
function add(id) {
  track('planner_quest_toggled', { quest: id, skill: props.skill, enabled: true, source: 'sheet' })
  emit('update', withPrerequisites([...props.ids, id]))
}
function remove(id) {
  track('planner_quest_toggled', { quest: id, skill: props.skill, enabled: false, source: 'sheet' })
  // Unticking one also drops a quest that only had its level because of it.
  emit('update', withoutUnreachable(withoutQuest(props.ids, id), opts()))
}
function markDone(q) {
  track('planner_quest_marked_done', { quest: q.id, skill: props.skill, source: 'sheet' })
  const next = withoutQuest(props.ids, q.id)
  if (next.length !== props.ids.length) emit('update', next)
  setQuestDone(q.name, true)
}

const onKey = (e) => e.key === 'Escape' && emit('close')
onMounted(async () => {
  document.addEventListener('keydown', onKey)
  await nextTick()
  closeBtn.value?.focus()
})
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey)
})
</script>
