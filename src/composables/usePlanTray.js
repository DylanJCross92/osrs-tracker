import { computed, ref } from 'vue'

// What has been picked on the planner's start page but not turned into a plan yet: skills and quests (which become one training plan), and the items added
// on this visit (those are item goals straight away, and are listed so the pick can be seen and undone). Kept while the page is open, not saved.
const skills = ref([])
const quests = ref([])
const items = ref([])
// Picked skills that have a goal of their own, { skill: { level } | { xp } }; the rest go to their next milestone.
const targets = ref({})
// Picked skills that are to be trained a particular way, { skill: methodId }; the rest follow the plan's own strategy.
const methods = ref({})

const toggleIn = (list, value) => (list.value = list.value.includes(value) ? list.value.filter((v) => v !== value) : [...list.value, value])
const clearPlan = () => {
  skills.value = []
  quests.value = []
  targets.value = {}
  methods.value = {}
}
const clearTarget = (s) => (targets.value = Object.fromEntries(Object.entries(targets.value).filter(([k]) => k !== s)))
const without = (map, key) => Object.fromEntries(Object.entries(map).filter(([k]) => k !== key))
function toggleSkill(s) {
  clearTarget(s)
  methods.value = without(methods.value, s)
  toggleIn(skills, s)
}
/** Picks a skill to be trained this way; picking the same way again takes the skill off. */
function toggleMethod(s, id) {
  if (methods.value[s] === id && skills.value.includes(s)) return toggleSkill(s)
  if (!skills.value.includes(s)) skills.value = [...skills.value, s]
  methods.value = { ...methods.value, [s]: id }
}
function setTarget(s, { level, xp }) {
  if (!skills.value.includes(s)) skills.value = [...skills.value, s]
  targets.value = { ...targets.value, [s]: xp ? { xp } : { level } }
}

export function usePlanTray() {
  return {
    skills,
    quests,
    items,
    count: computed(() => skills.value.length + quests.value.length + items.value.length),
    targets,
    methods,
    toggleMethod,
    toggleSkill,
    setTarget,
    clearTarget,
    toggleQuest: (slug) => toggleIn(quests, slug),
    addItem: (id) => !items.value.includes(id) && (items.value = [...items.value, id]),
    dropItem: (id) => (items.value = items.value.filter((v) => v !== id)),
    clearPlan,
  }
}

/** For tests: nothing picked. */
export const resetPlanTray = () => {
  clearPlan()
  items.value = []
}
