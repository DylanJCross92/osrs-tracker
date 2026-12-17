import { computed, ref } from 'vue'

// What has been picked on the planner's start page but not turned into a plan yet: skills and quests (which become one training plan), and the items added
// on this visit (those are item goals straight away, and are listed so the pick can be seen and undone). Kept while the page is open, not saved.
const skills = ref([])
const quests = ref([])
const items = ref([])
// The picked skills that go all the way to 99; the rest go to their next milestone.
const maxed = ref([])

const toggleIn = (list, value) => (list.value = list.value.includes(value) ? list.value.filter((v) => v !== value) : [...list.value, value])
const clearPlan = () => {
  skills.value = []
  quests.value = []
  maxed.value = []
}
const unmax = (s) => (maxed.value = maxed.value.filter((v) => v !== s))
function toggleSkill(s) {
  unmax(s)
  toggleIn(skills, s)
}
function toggleMax(s) {
  if (maxed.value.includes(s)) return toggleSkill(s)
  if (!skills.value.includes(s)) skills.value = [...skills.value, s]
  maxed.value = [...maxed.value, s]
}

export function usePlanTray() {
  return {
    skills,
    quests,
    items,
    count: computed(() => skills.value.length + quests.value.length + items.value.length),
    maxed,
    toggleSkill,
    toggleMax,
    unmax,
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
