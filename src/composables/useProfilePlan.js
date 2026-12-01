import { computed, ref, watch } from 'vue'
import { goalsApi } from '@/api/goals'
import { ApiError } from '@/api/client'
import { useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import { profilePlanPayload } from '@/utils/plannerTools'

const same = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase()
const ownedBy = (profiles, name) => profiles.find((p) => same(p.username, name) || same(p.displayName, name))?.username || ''

/**
 * Showing a plan on your profile (a profile can show several). `username` is a ref to the player the plan is for, `planId` a ref to the plan's id. Only works
 * when you are signed in and own that profile. The first plan shown is also the profile's goal.
 * { available, ready, isPublic, other, hasAny, busy, publish(plan), unpublish() }
 */
export function useProfilePlan(username, planId) {
  const { loggedIn, profiles } = useAuth()
  const owned = computed(() => (loggedIn.value ? ownedBy(profiles.value, username.value) : ''))
  const available = computed(() => !!owned.value)
  // The plans the profile shows right now: [{ planId, name, ... }].
  const shown = ref([])
  const busy = ref(false)
  // True once the profile's plans have been read.
  const ready = ref(false)

  watch(
    owned,
    async (name) => {
      shown.value = []
      ready.value = false
      if (!name) return
      try {
        shown.value = (await goalsApi.list(name)).plans || []
        ready.value = true
      } catch {
        shown.value = []
      }
    },
    { immediate: true },
  )

  const isPublic = computed(() => !!planId.value && shown.value.some((p) => p.planId === planId.value))
  // Showing this plan never replaces another one now, so there is nothing to warn about.
  const other = computed(() => '')
  // Whether the profile shows any plan yet (a new plan goes on the profile by itself only when it shows none).
  const hasAny = computed(() => shown.value.length > 0)

  /** Shows this plan ({ planId, name, goals, plan, summary }) on the profile, or refreshes it. Throws a readable Error on failure. */
  async function publish(payload) {
    if (!available.value) return
    busy.value = true
    try {
      shown.value = (await goalsApi.setPlan(owned.value, payload)).plans || []
    } catch (err) {
      throw new Error(err instanceof ApiError ? err.message : 'Could not update your profile. Please try again.')
    } finally {
      busy.value = false
    }
  }
  async function unpublish() {
    if (!available.value || !planId.value) return
    busy.value = true
    try {
      shown.value = (await goalsApi.removePlan(owned.value, planId.value)).plans || []
    } catch (err) {
      throw new Error(err instanceof ApiError ? err.message : 'Could not update your profile. Please try again.')
    } finally {
      busy.value = false
    }
  }

  return { available, ready, isPublic, other, hasAny, busy, publish, unpublish }
}

/** A saved plan was deleted: if it was the one on its player's profile, take it off the profile too. Never throws. */
export async function dropProfilePlan(planId, rsn) {
  try {
    const { loggedIn, profiles } = useAuth()
    const name = loggedIn.value ? ownedBy(profiles.value, rsn) : ''
    if (!name) return
    const { plans } = await goalsApi.list(name)
    if ((plans || []).some((p) => p.planId === planId)) await goalsApi.removePlan(name, planId)
  } catch {
    // The profile just keeps showing it until the next change.
  }
}

/**
 * For the list of saved plans: which one is on its player's profile, and a way to show or remove one from there. `plans` is a ref
 * to the saved plans. A plan is only offered when you are signed in and own the profile it is for.
 * { available(id), isOn(id), busy, toggle(id) }
 */
export function useProfilePlansFor(plans) {
  const { loggedIn, profiles } = useAuth()
  const { showToast } = useToast()
  // The plans each owned profile shows right now, by lower-case profile name: [{ planId, name }].
  const shown = ref({})
  const busy = ref(false)
  const find = (id) => plans.value.find((p) => p.id === id) || null
  const ownerOf = (plan) => (plan && loggedIn.value ? ownedBy(profiles.value, plan.player?.rsn) : '')
  const key = (name) => String(name).toLowerCase()

  async function load() {
    const names = new Set(plans.value.map(ownerOf).filter(Boolean))
    for (const name of names) {
      if (key(name) in shown.value) continue
      shown.value = { ...shown.value, [key(name)]: [] }
      try {
        shown.value = { ...shown.value, [key(name)]: (await goalsApi.list(name)).plans || [] }
      } catch {
        // Not shown as on until it can be read.
      }
    }
  }
  watch([plans, profiles, loggedIn], load, { immediate: true })

  const available = (id) => !!ownerOf(find(id))
  const isOn = (id) => {
    const owner = ownerOf(find(id))
    return !!owner && (shown.value[key(owner)] || []).some((p) => p.planId === id)
  }

  /** Shows the plan on its profile (alongside any others), or takes it off if it already is. */
  async function toggle(id) {
    const plan = find(id)
    const owner = ownerOf(plan)
    if (!owner || busy.value) return
    busy.value = true
    try {
      if (isOn(id)) {
        shown.value = { ...shown.value, [key(owner)]: (await goalsApi.removePlan(owner, id)).plans || [] }
        showToast('Removed from your profile.')
      } else {
        const payload = profilePlanPayload(plan)
        shown.value = { ...shown.value, [key(owner)]: (await goalsApi.setPlan(owner, payload)).plans || [] }
        showToast(`"${plan.name}" is now shown on your profile.`)
      }
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Could not update your profile. Please try again.', 4000)
    } finally {
      busy.value = false
    }
  }

  return { available, isOn, busy, toggle }
}
