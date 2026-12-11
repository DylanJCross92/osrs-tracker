<template>
  <div v-if="options.length || doneList.length" class="planner-quests">
    <div class="planner-quests-head">
      <b>★ Quest shortcuts</b>
      <span>Free {{ skill }} XP, no gp and no grind. Great for ironmen. Tick the quests you plan to do. Quests you have already finished are skipped automatically.</span>
    </div>
    <label v-for="o in shown" :key="o.quest.id" class="planner-quest" :class="{ locked: o.locked }">
      <input type="checkbox" :value="o.quest.id" :checked="modelValue.includes(o.quest.id)" :disabled="o.locked && !modelValue.includes(o.quest.id)" @change="toggle(o.quest.id)" />
      <span class="planner-quest-name">
        {{ o.quest.name }}<NewTag :id="o.quest.id" /><i v-if="o.quest.suggest" class="planner-quest-tag">Short</i>
        <small v-if="o.locked">needs {{ o.lockText }}</small>
        <small v-else-if="o.quest.needs">needs {{ o.quest.needs }}</small>
        <i v-if="stepOf.has(o.quest.id)" class="planner-quest-tag planner-quest-step" :title="stepOf.get(o.quest.id).why">Do {{ ordinal(stepOf.get(o.quest.id).n) }}</i>
        <small v-if="o.minutes">takes about {{ o.minutes }} min<template v-if="o.chainNames.length"> with {{ o.chainNames.join(' and ') }}</template></small>
      </span>
      <span class="planner-quest-xp stat-gain">+{{ formatNum(o.xp) }} xp<small v-if="o.levelsSkipped > 0"> · ~{{ o.levelsSkipped }} level{{ o.levelsSkipped === 1 ? '' : 's' }} skipped</small></span>
      <span class="planner-quest-hours">{{ !o.locked && o.hoursSaved > 0.05 ? `saves ~${formatHours(o.hoursSaved)}` : '' }}</span>
      <button class="planner-quest-done" type="button" title="Mark this quest as finished. It is saved and skipped everywhere in the planner." @click.prevent="markDone(o.quest)">Already done</button>
    </label>
    <button v-if="options.length > shown.length" type="button" class="btn-text planner-quests-more" @click="showAll = true">Show {{ options.length - shown.length }} more {{ skill }} {{ options.length - shown.length === 1 ? 'quest' : 'quests' }}</button>
    <p v-if="order.length > 1" class="planner-quests-order">
      <b>Do them in this order:</b> {{ order.map((x) => x.name).join(' → ') }}. Each one comes after what it needs, so the levels it asks for are already reached.
    </p>
    <p v-if="doneList.length" class="planner-quests-done">
      <span aria-hidden="true">✓</span> Already finished, so not counted:
      <button v-for="q in doneList" :key="q.id" class="planner-quest-undo" type="button" title="Not finished after all? Click to count it again." @click="setQuestDone(q.name, false)">{{ q.name }} ×</button>
    </p>
    <small class="planner-quests-note">
      Rewards are the fixed XP listed on the OSRS Wiki, so check each quest's full requirements first.
      <RouterLink :to="{ name: 'quests' }">Open your quest and diary tracker</RouterLink>
      <template v-if="!loggedIn"> <RouterLink :to="{ name: 'signup', query: { next: '/quests' } }">Create a free account</RouterLink> to keep them on every device.</template>
    </small>
  </div>
</template>

<script setup>
import { track } from '@/utils/analytics'
import { computed, inject, ref } from 'vue'
import { plannerAccountContext } from '@/composables/plannerAccountContext'
import { questFitsBuild } from '@/utils/builds'
import NewTag from '@/components/NewTag.vue'
import { useAuth } from '@/composables/useAuth'
import { useRequirements } from '@/composables/useRequirements'
import { useDoneQuests } from '@/composables/useDoneQuests'
import { getQuest, questChain, questOrder, questsForSkill, withPrerequisites, withoutQuest, withoutUnreachable } from '@/data/quests'
import { AUTO_FAST, planGoal, levelAtXp, formatNum, formatHours } from '@/utils/planner'

const props = defineProps({
  skill: { type: String, required: true },
  currentXp: { type: Number, default: 0 },
  targetXp: { type: Number, default: 0 },
  modelValue: { type: Array, default: () => [] },
  methodId: { type: String, default: AUTO_FAST },
  gpValue: { type: Number, default: undefined },
})
const emit = defineEmits(['update:modelValue'])
const { loggedIn } = useAuth()
const { setQuestDone } = useRequirements()
const doneQuestIds = useDoneQuests()
// Quests that would break the account's build (a fight for a skiller, Defence experience for a pure) are not offered.
const account = inject(plannerAccountContext, null)

// Finished quests are not offered (they cannot give their reward again); they are listed so they can be undone.
const doneList = computed(() => questsForSkill(props.skill).filter((q) => doneQuestIds.value.includes(q.id)))

// The ticked quests in the order to do them (what a quest needs first, then each one's level requirement met by the ones before it).
const order = computed(() => questOrder(props.modelValue, { skill: props.skill, startXp: props.currentXp, done: new Set(doneQuestIds.value) }).filter((x) => getQuest(x.id).rewards[props.skill]))
const stepOf = computed(() => new Map(order.value.map((x, i) => [x.id, { n: i + 1, why: x.why }])))
const ordinal = (n) => `${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10 < 4 ? n % 10 : 0]}`

const candidates = computed(() => {
  const remaining = props.targetXp - props.currentXp
  if (remaining <= 0) return []
  const level = levelAtXp(props.currentXp, true)
  const base = planGoal({ skill: props.skill, currentXp: props.currentXp, targetXp: props.targetXp, methodId: props.methodId, gpValuePerHour: props.gpValue, quests: [] })
  const done = new Set(doneQuestIds.value)
  return questsForSkill(props.skill)
    .filter((quest) => !done.has(quest.id))
    .filter((quest) => !account?.value || questFitsBuild(quest, account.value))
    .filter((quest) => quest.rewards[props.skill] <= remaining || props.modelValue.includes(quest.id))
    // Every quest that gives xp in this skill is here: the ones you can do and that save the most come first, and the rest are behind "Show more".
    .map((quest) => {
      const xp = quest.rewards[props.skill]
      const need = quest.reqs[props.skill]
      // What has to be done first (and is not finished yet), its xp, and its time, so the saving is for the whole set.
      const before = questChain(quest.id).slice(0, -1).filter((id) => !done.has(id))
      const chain = [...before, quest.id]
      const beforeXp = before.reduce((sum, id) => sum + (getQuest(id).rewards[props.skill] || 0), 0)
      const withQuest = planGoal({ skill: props.skill, currentXp: props.currentXp, targetXp: props.targetXp, methodId: props.methodId, gpValuePerHour: props.gpValue, quests: chain })
      return {
        quest,
        xp,
        // A level the quest asks for can come from the quests ticked before it, not only from what it needs first.
        locked: need != null && levelAtXp(props.currentXp + beforeXp + tickedXp(quest, before), true) < need,
        lockText: `${need} ${props.skill}`,
        levelsSkipped: levelAtXp(props.currentXp + xp + beforeXp, true) - level,
        hoursSaved: (base.hours || 0) - (withQuest.hours || 0) + (withQuest.questHours || 0),
        minutes: chain.reduce((sum, id) => sum + (getQuest(id).minutes || 0), 0),
        chainNames: before.map((id) => getQuest(id).name),
      }
    })
})

// Where each quest sits in the list. It is worked out the first time a quest shows (the ones you can do and that save the most first) and then
// kept, so ticking a quest, which changes the start xp and what the others save, never moves the list under your finger. It is worked out again
// when the goal itself changes (another skill, target, method, or a quest marked finished).
const ranks = new Map()
let rankKey = ''
const byValue = (a, b) => Number(a.locked) - Number(b.locked) || b.hoursSaved - a.hoursSaved
const options = computed(() => {
  const list = candidates.value
  const key = [props.skill, props.methodId, props.targetXp, doneQuestIds.value.length].join('|')
  if (key !== rankKey) {
    ranks.clear()
    rankKey = key
  }
  for (const o of [...list].sort(byValue)) if (!ranks.has(o.quest.id)) ranks.set(o.quest.id, ranks.size)
  const ordered = [...list].sort((a, b) => ranks.get(a.quest.id) - ranks.get(b.quest.id))
  return ordered
})
// The first six, and any quest you have ticked that is not among them, each where it belongs; "Show more" opens the rest.
const LIMIT = 6
const showAll = ref(false)
const shown = computed(() => {
  if (showAll.value) return options.value
  const top = new Set(options.value.slice(0, LIMIT).map((o) => o.quest.id))
  return options.value.filter((o) => top.has(o.quest.id) || props.modelValue.includes(o.quest.id))
})

// The XP of the quests already ticked that come before this one (lower level requirement, not part of its own chain), which count towards its level.
function tickedXp(quest, before) {
  const need = quest.reqs[props.skill] ?? 0
  return props.modelValue
    .filter((id) => id !== quest.id && !before.includes(id))
    .map((id) => getQuest(id))
    .filter((x) => x && (x.reqs[props.skill] ?? 0) < need)
    .reduce((sum, x) => sum + (x.rewards[props.skill] || 0), 0)
}

function markDone(quest) {
  track('planner_quest_marked_done', { quest: quest.id, skill: props.skill })
  // No longer something to do, so drop it from this goal's chosen shortcuts too.
  if (props.modelValue.includes(quest.id)) emit('update:modelValue', props.modelValue.filter((x) => x !== quest.id))
  setQuestDone(quest.name, true)
}

// Ticking a quest ticks what it needs first; unticking one unticks whatever needs it.
function toggle(id) {
  const on = !props.modelValue.includes(id)
  track('planner_quest_toggled', { quest: id, skill: props.skill, enabled: on })
  // Unticking one also drops a quest that only had its level because of it.
  emit('update:modelValue', on ? withPrerequisites([...props.modelValue, id]) : withoutUnreachable(withoutQuest(props.modelValue, id), { skill: props.skill, startXp: props.currentXp, done: new Set(doneQuestIds.value) }))
}
</script>
