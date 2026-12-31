import { computed, ref } from 'vue'
import { friendsApi } from '@/api/friends'
import { useAuth } from '@/composables/useAuth'
import { useFollowing } from '@/composables/useFollowing'
import { ApiError } from '@/api/client'
import { useToast } from '@/composables/useToast'

// The signed-in account's friends (see server friends.service.js), shared by the Friends card on the home page and the Friends window it opens, so
// adding, accepting or unfriending in the window shows in the card at once. Kept for the browser session and started again for a different account.
const empty = () => ({ me: null, requests: { incoming: [], outgoing: [] }, invited: { total: 0, waiting: 0, joined: [] }, friends: [] })
const data = ref(empty())
const loading = ref(true)
const failed = ref(false)
let loaded = false
let loadedFor = null
// Pages other than the home page also mark friends (a profile, search results): they start one read of the list, once, and never retry a failed one.
let attempted = false
// The profile being used (an account can own several): the app's selected one, so the invite link and requests are for the name shown across the site.
let currentAs = () => ''

/** Reads the list. `quiet` keeps what is already shown (no skeleton) while it refreshes, once there is something to show. */
export async function loadFriends({ quiet = false } = {}) {
  if (!(quiet && loaded)) loading.value = true
  failed.value = false
  try {
    data.value = await friendsApi.list(currentAs())
    loaded = true
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}

export function resetFriends() {
  data.value = empty()
  loading.value = true
  failed.value = false
  loaded = false
  loadedFor = null
  attempted = false
}

export function useFriends() {
  const { user, selectedProfile } = useAuth()
  currentAs = () => selectedProfile?.value?.username || ''
  const id = user?.value?.id ?? null
  if (loadedFor !== null && id !== loadedFor) resetFriends()
  loadedFor = id
  return { data, loading, failed, load: loadFriends, as: () => currentAs() }
}

/**
 * The players you follow who are not your friends. Friends have their own card on the home page, so the Following strip leaves them out and means
 * "players I watch". While the friends are still being read (only an account with a claimed profile has any) `names` is the whole list, so the
 * strip and its skeleton do not flicker in and out; `waiting` tells the strip to hold its first load until the friends are known.
 */
export function useFollowingOutsideFriends() {
  const { following } = useFollowing()
  const { profiles } = useAuth()
  const waiting = computed(() => !!profiles?.value?.length && loading.value)
  const names = computed(() => {
    if (waiting.value) return following.value
    const friends = new Set(data.value.friends.map((f) => String(f.username).toLowerCase()))
    return following.value.filter((n) => !friends.has(String(n).trim().toLowerCase()))
  })
  return { names, waiting }
}

/**
 * Whether a player is one of your friends, for the small "Friend" marks on profiles and in search results. The list is read once, the first time anything
 * asks, and only for an account that owns a profile (nobody else has friends), so a signed-out visitor costs nothing.
 */
export function useIsFriend() {
  const { profiles } = useAuth()
  useFriends()
  if (!attempted && !loaded && profiles?.value?.length) {
    attempted = true
    loadFriends({ quiet: true })
  }
  const names = computed(() => new Set(data.value.friends.map((f) => String(f.username).toLowerCase())))
  return (name) => !!name && names.value.has(String(name).trim().toLowerCase())
}

/**
 * Asking a claimed player to be friends from their profile: `pending(name)` says whether this account already has a request waiting for that player, and
 * `send(name)` sends one as the profile being used and shows what happened (a failure says why). Answers the server's status, or null when it failed.
 */
export function useFriendRequest() {
  const { showToast } = useToast()
  useFriends()
  const pending = (name) => !!name && data.value.requests.outgoing.some((r) => String(r.username).toLowerCase() === String(name).trim().toLowerCase())
  async function send(name) {
    try {
      const res = await friendsApi.request(name, currentAs())
      if (res.list) data.value = res.list
      const who = res.name || name
      const said = {
        sent: `Friend request sent to ${who}.`,
        accepted: `You and ${who} are now friends.`,
        friends: `You and ${who} are already friends.`,
        already_sent: `You already asked ${who}.`,
        unclaimed: `${who} has not claimed a profile yet.`,
      }
      showToast(said[res.status] || 'Done.')
      return res.status
    } catch (err) {
      showToast(err instanceof ApiError ? err.message : 'Could not send that right now.')
      return null
    }
  }
  return { pending, send }
}
