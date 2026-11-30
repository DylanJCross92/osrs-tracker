import { shallowRef } from 'vue'

// The XP boosts the player has right now (a sorted list of ids, see data/xpBoosts.js activeBoostIds), kept where the planner can read them. It is
// a reactive value, so anything that works out a plan updates when it changes. composables/useRequirements.js keeps it in step with the saved
// answers; with nothing set (a page that never loads them, the tests) there are no boosts and every rate is the catalog's own.
export const activeBoosts = shallowRef([])

/** Sets the boosts in force (only touches the value when the list actually changed, so plans are not worked out again for nothing). */
export function setActiveBoosts(ids) {
  const next = [...(ids || [])].sort()
  if (next.join('|') !== activeBoosts.value.join('|')) activeBoosts.value = next
}
