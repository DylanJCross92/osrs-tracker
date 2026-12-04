import { computed, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { campfiresApi } from '@/api/campfires'
import { useAuth } from '@/composables/useAuth'
import { useRivals } from '@/composables/useRivals'
import { usePlayersStore } from '@/stores/players'
import { nextLevelLine } from '@/utils/xpLine'

// The dashboard remembers which of an account's profiles was picked under this key.
const PICKED_KEY = 'tickgains-dashboard-profile'
// Today's gains are read again at most this often.
const AGAIN_MS = 5 * 60_000
// The page itself comes first.
const WAIT_MS = 900

const lower = (v) => String(v || '').toLowerCase()
const pickedProfile = () => {
  try {
    return localStorage.getItem(PICKED_KEY) || ''
  } catch {
    return ''
  }
}

/** Who the viewer is: the account's profile (the one picked on the dashboard), else the name saved in this browser, else ''. A ref. */
export function useViewerName() {
  const { profiles, profilesReady } = useAuth()
  const { me } = useRivals()
  const route = useRoute()

  const name = ref('')
  function choose() {
    if (!profilesReady.value) return
    const picked = pickedProfile()
    const own = profiles.value.find((p) => lower(p.username) === lower(picked)) || profiles.value[0]
    name.value = own?.username || me.value || ''
  }
  // Moving between pages also picks up a change of profile on the dashboard.
  watch([profilesReady, profiles, me, () => route?.name], choose, { immediate: true })
  return name
}

/**
 * The viewer's own player (the account's profile, or the name saved in this browser) and how far they are toward a next level:
 * { name: ref(''), line: computed(null | { username, displayName, skill, next, pct, toGo }) }.
 */
export function useViewerLine() {
  const name = useViewerName()
  const store = usePlayersStore()
  const route = useRoute()

  const today = ref(null)
  let readAt = 0
  let readFor = ''
  async function read(who) {
    if (!who) return
    const key = lower(who)
    if (key === readFor && Date.now() - readAt < AGAIN_MS) return
    if (key !== readFor) today.value = null
    readFor = key
    readAt = Date.now()
    if (!store.players.some((p) => lower(p.username) === key)) await store.loadPlayer(who).catch(() => {})
    try {
      const res = await campfiresApi.peek(who)
      if (readFor === key) today.value = res?.mine || null
    } catch {
      /* the line then shows the closest level instead */
    }
  }
  let timer = 0
  watch([name, () => route?.name], ([who]) => {
    clearTimeout(timer)
    if (who) timer = setTimeout(() => read(who), WAIT_MS)
  }, { immediate: true })

  const line = computed(() => {
    const player = name.value ? store.players.find((p) => lower(p.username) === lower(name.value)) : null
    const next = player ? nextLevelLine(player.latest?.skills, today.value) : null
    return next ? { ...next, username: player.username, displayName: player.displayName } : null
  })

  return { name, line }
}
