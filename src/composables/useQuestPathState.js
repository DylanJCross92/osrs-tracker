import { computed } from 'vue'
import { useQuestRows } from '@/composables/useQuestRows'
import { useQuestPath } from '@/composables/useQuestPath'
import { buildQuestPath } from '@/utils/questPath'

// The routes being worked on, worked out from the quests done, the loaded player's levels and the levels ticked by hand.
//   pathFor(slug)  the route to one quest (any quest, a goal or not), or null for an address with no quest
//   paths          the route of every goal, in the order added
//   path           the first goal that is not finished: its next step leads "Do these next". Null with none.
export function useQuestPathState() {
  const { rows, levels } = useQuestRows()
  const { goals, tickedFor } = useQuestPath()
  const done = computed(() => new Set(rows.value.filter((r) => r.done).map((r) => r.slug)))
  const pathFor = (slug) => (slug ? buildQuestPath(slug, { done: done.value, levels: levels.value, ticked: tickedFor(slug) }) : null)
  const paths = computed(() => goals.value.map((g) => pathFor(g.target)).filter(Boolean))
  const path = computed(() => paths.value.find((p) => !p.complete) || null)
  return { path, paths, pathFor }
}
