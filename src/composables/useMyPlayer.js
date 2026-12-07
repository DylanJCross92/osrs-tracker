import { computed } from 'vue'
import { chooseProfile, useAuth } from '@/composables/useAuth'
import { useRivals } from '@/composables/useRivals'
import { normName as norm } from '@/utils/sameName'

// "My player": the one player the whole site treats as the visitor's. Someone whose account owns profiles picks among them (the account menu and
// every Change button list them); anyone else, signed in or not, picks any player and it is remembered in this browser (and on the account, when
// there is one). Every box that asks for "your name" starts from it, so it is chosen once.

export function useMyPlayer() {
  const { profiles, selectedProfile, defaultProfileChoice, ownName } = useAuth()
  const { setMe } = useRivals()
  const hasClaims = computed(() => profiles.value.length > 0)

  /** Is this name (or player) the visitor's own? */
  const isMine = (who) => !!ownName.value && norm(who?.displayName ?? who?.username ?? who) === norm(ownName.value)

  /** Make this player the visitor's own, everywhere. With claimed profiles only those can be chosen. */
  async function choose(p) {
    if (!p) return
    if (hasClaims.value) {
      const own = profiles.value.find((x) => norm(x.username) === norm(p.username) || norm(x.displayName) === norm(p.displayName))
      if (own) await chooseProfile(own.username)
      return
    }
    setMe(p.displayName || p.username)
  }

  /** The first player a visitor looks up becomes their own, when they have not said who they are yet. Later searches just view that player. */
  function adoptFirst(p) {
    if (hasClaims.value || ownName.value) return
    const name = p?.displayName || p?.username
    if (name) setMe(name)
  }

  return { adoptFirst, ownName, hasClaims, profiles, selectedProfile, defaultProfileChoice, isMine, choose }
}
