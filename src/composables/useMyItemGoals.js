import { computed, onMounted, ref, watch } from 'vue'
import { ITEM_GOALS } from '@/data/itemGoals'
import { shareItemGoals, useItemGoals } from '@/composables/useItemGoals'
import { useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import { usePlayerActivities } from '@/composables/usePlayerActivities'
import { geApi } from '@/api/ge'
import { itemGoalRows } from '@/utils/itemGoals'

/** Your item goals, each with its odds from the chosen player's kill count and today's price, and that player's levels (to say what using an item takes). */
export function useMyItemGoals() {
  const { goals, remove, setGot, setKills, setPace, setHidden } = useItemGoals()
  const { loggedIn, selectedProfile } = useAuth()
  const { showToast } = useToast()

  // Arriving here sends the list to your profile too, which catches up anything that did not get there before. (An empty list goes only when you empty it, so a
  // browser that has not got the account's copy yet cannot clear the profile.)
  const profile = computed(() => (loggedIn.value ? selectedProfile.value?.username || '' : ''))
  watch(profile, (name) => name && goals.value.length && shareItemGoals().catch(() => {}), { immediate: true })

  const isHidden = (id) => !!goals.value.find((g) => g.id === id)?.hidden
  async function toggleHidden(id) {
    const hide = !isHidden(id)
    setHidden(id, hide)
    try {
      await shareItemGoals()
      showToast(hide ? 'Hidden from your profile.' : 'Shown on your profile.')
    } catch {
      showToast('Could not update your profile. It is sent again next time you open My plan.', 4000)
    }
  }
  const { tracker, activities } = usePlayerActivities()

  const levels = computed(() => {
    const skills = tracker.player.value?.latest?.skills
    return skills ? Object.fromEntries(Object.entries(skills).map(([k, v]) => [k, v.level])) : null
  })

  const prices = ref({})
  onMounted(async () => {
    try {
      const res = await geApi.prices(ITEM_GOALS.map((i) => i.name))
      prices.value = res?.prices || {}
    } catch {
      /* prices are an extra */
    }
  })

  const rows = computed(() => itemGoalRows(goals.value, { activities: activities.value, prices: prices.value, hasPlayer: !!tracker.player.value }))
  return { rows, levels, profile, goals, tracker, activities, prices, remove, setGot, setKills, setPace, toggleHidden }
}
