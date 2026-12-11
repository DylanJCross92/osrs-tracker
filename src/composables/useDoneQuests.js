import { computed } from 'vue'
import { useRequirements } from '@/composables/useRequirements'
import { doneShortcutIds } from '@/utils/questProgress'

/** Ids of the quests the player has finished, so their rewards are not counted twice. Here rather than in useRequirements because it needs the full quest data. */
export function useDoneQuests() {
  const { confirmations } = useRequirements()
  return computed(() => doneShortcutIds(confirmations.value))
}
