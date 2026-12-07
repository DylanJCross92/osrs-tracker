import { computed } from 'vue'
import { useQuestRows } from '@/composables/useQuestRows'
import { useQuestPath } from '@/composables/useQuestPath'
import { buildQuestPath } from '@/utils/questPath'

// The route being worked on, worked out from the quests done, the loaded player's levels and the levels ticked by hand. Null without one.
// Shared by the route itself and by "Do these next", which leads with its next step.
export function useQuestPathState() {
  const { rows, levels } = useQuestRows()
  const { target, ticked } = useQuestPath()
  const done = computed(() => new Set(rows.value.filter((r) => r.done).map((r) => r.slug)))
  const path = computed(() => (target.value ? buildQuestPath(target.value, { done: done.value, levels: levels.value, ticked: ticked.value }) : null))
  return { path }
}
