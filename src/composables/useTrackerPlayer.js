import { computed, effectScope, ref, watch } from 'vue'
import { usePlayersStore } from '@/stores/players'
import { useRivals } from '@/composables/useRivals'
import { useAuth } from '@/composables/useAuth'
import { SKILL_NAMES } from '@/utils/osrsSkills'
import { recordRecent } from '@/composables/useRecentPlayers'
import { track } from '@/utils/analytics'
import { sameName } from '@/utils/sameName'

// The player the quest and diary tracker, the quick tools, Wrapped and the clan boxes tailor themselves to: levels from their tracked stats, so it
// can say "you can start this now" and "you are 3 Mining short". Optional (the tools work without), and it is always the visitor's own player (the
// profile selected in the account menu, else the name saved as theirs). Someone else looked up here is shown only on the page it was looked up on:
// opening another page, or choosing a different player as yours, goes back to the visitor's own.
const KEY = 'tickgains-tracker-player'
// The page where someone other than the visitor was looked up (and who), so another tool on that same page does not undo it.
let viewing = { path: '', name: '' }
const here = () => (typeof window === 'undefined' ? '' : window.location.pathname)
const read = () => {
  try {
    return localStorage.getItem(KEY) || ''
  } catch {
    return ''
  }
}
const write = (v) => {
  try {
    if (v) localStorage.setItem(KEY, v)
    else localStorage.removeItem(KEY)
  } catch {
    /* storage unavailable */
  }
}

const name = ref('')
const player = ref(null)
const loading = ref(false)
const error = ref('')
let started = false
const scope = effectScope(true)

export function useTrackerPlayer() {
  const store = usePlayersStore()
  const { adoptMe } = useRivals()
  const { ownName } = useAuth()

  async function load(raw, { typed = false } = {}) {
    const wanted = String(raw || '').trim()
    if (!wanted) return
    if (!/^[A-Za-z0-9 _-]{1,12}$/.test(wanted)) {
      error.value = 'Usernames are 1 to 12 characters: letters, numbers, spaces, hyphens or underscores.'
      return
    }
    loading.value = true
    error.value = ''
    try {
      await store.loadPlayer(wanted)
      const find = () => store.players.find((p) => p.username.toLowerCase() === wanted.toLowerCase())
      // Players we do not know yet are added through the normal tracking flow (a hiscores lookup), the same as searching for them anywhere else.
      if (!find()) await store.addPlayer(wanted)
      const found = find()
      if (!found?.latest) throw new Error('No stats found for that player yet.')
      player.value = found
      name.value = found.displayName
      write(found.displayName)
      if (typed) {
        viewing = sameName(found.displayName, ownName.value) ? { path: '', name: '' } : { path: here(), name: found.displayName }
        // The box asked for "your OSRS name", so the first one typed becomes the visitor's player (the dashboard is about them).
        adoptMe(found.displayName)
        recordRecent(found)
        track('tracker_player_loaded')
      }
    } catch (err) {
      error.value = err?.message || 'Could not find that player on the OSRS Hiscores.'
    } finally {
      loading.value = false
    }
  }
  function clear() {
    player.value = null
    name.value = ''
    error.value = ''
    write('')
    viewing = { path: '', name: '' }
  }
  // Every page that uses this starts from the visitor's own player (until the account's profiles have been read, the name saved as theirs, else the
  // name last used here). Opening a page picks up a change of player made elsewhere. Someone looked up on this very page is left alone.
  const onViewedPage = () => viewing.path && viewing.path === here() && player.value && sameName(player.value.displayName, viewing.name)
  const want = ownName.value || (started ? '' : read())
  if (want && !loading.value && !onViewedPage() && player.value?.displayName?.toLowerCase() !== want.toLowerCase()) load(want)
  // The player can be chosen from any Change button or the account menu. This lives outside any page, so it keeps following after the page that first
  // used it has closed.
  if (!started) {
    started = true
    scope.run(() =>
      watch(ownName, (mine, was) => {
        if (!mine || sameName(mine, was)) return
        viewing = { path: '', name: '' }
        if (player.value?.displayName?.toLowerCase() !== mine.toLowerCase()) load(mine)
      }),
    )
  }

  const levels = computed(() => {
    const skills = player.value?.latest?.skills
    if (!skills) return null
    const out = {}
    for (const s of SKILL_NAMES) if (Number.isFinite(skills[s]?.level)) out[s] = skills[s].level
    return Object.keys(out).length ? out : null
  })
  // Their total XP in each skill, to work out the levels a reward would give.
  const xp = computed(() => {
    const skills = player.value?.latest?.skills
    if (!skills) return null
    const out = {}
    for (const s of SKILL_NAMES) if (Number.isFinite(skills[s]?.xp)) out[s] = skills[s].xp
    return Object.keys(out).length ? out : null
  })
  return { player, name, loading, error, levels, xp, load, clear }
}
