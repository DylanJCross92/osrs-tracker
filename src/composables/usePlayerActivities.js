import { ref, watch } from 'vue'
import { playersApi } from '@/api/players'
import { useTrackerPlayer } from '@/composables/useTrackerPlayer'

/** The chosen player's boss, raid and minigame scores from the hiscores (empty until they arrive, or with no player). */
export function usePlayerActivities() {
  const tracker = useTrackerPlayer()
  const activities = ref([])
  watch(
    () => tracker.player.value?.id,
    async (id) => {
      activities.value = []
      if (!id) return
      try {
        const res = await playersApi.activities(id)
        if (tracker.player.value?.id === id) activities.value = res?.items || []
      } catch {
        /* goals still work, without kill counts */
      }
    },
    { immediate: true },
  )
  return { tracker, activities }
}
