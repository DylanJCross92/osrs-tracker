import { profileRenamed } from '@/composables/useAuth'
import { renameRecent } from '@/composables/useRecentPlayers'
import { useRequirements } from '@/composables/useRequirements'
import { useRivals } from '@/composables/useRivals'
import { moveProfileEntry } from '@/utils/profilePrefs'
import { RENAMED_EVENT } from '@/stores/players'

// A player changed their name in game. Everything this browser saved under the old name (who "you" are, the rivals, recent searches, the profile's
// settings, and its finished quests and diaries) follows to the new one, so nothing starts over. Safe to call again for the same rename: a name that
// is already moved is left alone.
let watching = false
/** Starts listening (once, from App.vue) for lookups that found a saved name has been renamed. */
export function watchRenames() {
  if (watching || typeof window === 'undefined') return
  watching = true
  const { applyRename } = useRenamedNames()
  window.addEventListener(RENAMED_EVENT, (e) => applyRename(e.detail?.from, e.detail?.to))
}

export function useRenamedNames() {
  const { renameName } = useRivals()
  const { renameCharacter } = useRequirements()

  /** Moves what is saved under `from` to `to`. */
  function applyRename(from, to) {
    if (!from || !to || String(from).toLowerCase() === String(to).toLowerCase()) return
    renameName(from, to)
    renameRecent(from, to)
    moveProfileEntry(from, to)
    renameCharacter(from, to)
  }

  /** The owner just renamed one of their own profiles: as above, and the account's profile list is read again. */
  async function renamedMine(from, to) {
    applyRename(from, to)
    await profileRenamed(from, to)
  }

  return { applyRename, renamedMine }
}
