<template>
  <div v-if="loading" class="card dash-card dash-sk" aria-busy="true" aria-label="Loading your friends and the players you follow">
    <h2 class="sec-title sk">Social</h2>
    <p class="sk dfr-sk">Friend name and their weekly gain</p>
    <p class="sk dfr-sk">Friend name and their weekly gain</p>
  </div>
  <section v-else class="card dash-card dfr dpl" aria-labelledby="dash-people-h">
    <header class="dash-card-head">
      <h2 id="dash-people-h" class="sec-title">Social</h2>
      <button v-if="data.me" type="button" class="dfr-dots" title="Manage friends" aria-label="Manage friends" @click="open = true">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>
      </button>
    </header>

    <div class="range-tabs fol-tabs dpl-tabs" role="group" aria-label="What to show">
      <button v-for="t in TABS" :key="t.key" type="button" :class="{ active: view === t.key }" :aria-pressed="view === t.key" :data-tab="t.key" @click="picked = t.key">{{ t.label }}</button>
    </div>

    <button v-if="requests" type="button" class="dfr-req" @click="open = true">{{ requests === 1 ? '1 friend request' : `${requests} friend requests` }} waiting <span aria-hidden="true">→</span></button>

    <!-- Friends: confirmed both ways, so you can compare skills with them. -->
    <template v-if="view === 'friends'">
      <p v-if="failed" class="dfr-empty">Could not load your friends right now. <button type="button" class="btn-text" @click="load()">Try again</button></p>
      <template v-else>
        <ul v-if="data.friends.length" class="fol-list">
          <li v-for="f in shownFriends" :key="f.username">
            <RouterLink class="fol-card" :to="{ name: 'playerDetail', params: { username: f.username }, query: f.mode === 'hardcore' ? { mode: 'hardcore' } : {} }">
              <ThemedAvatar frame="fol-avatar" :name="f.username" />
              <span class="fol-main"><span class="fol-name"><span class="fol-who">{{ f.displayName }}</span></span></span>
              <span class="fol-gain" :class="{ 'is-up': f.weekGain > 0 }" :title="f.weekGain > 0 ? 'Overall XP gained in the last 7 days' : 'No XP gained in the last 7 days'">{{ f.weekGain > 0 ? `+${formatXp(f.weekGain)}` : '–' }}</span>
            </RouterLink>
          </li>
        </ul>
        <p v-if="data.friends.length > shownFriends.length" class="dfr-more">and {{ data.friends.length - shownFriends.length }} more</p>
        <p v-else-if="!data.friends.length" class="dfr-empty">No friends yet. A friend is someone you and they both agreed on, so you can compare skills.</p>
        <div v-if="!data.friends.length || data.invited.waiting" class="dfr-invite">
          <button v-if="!data.friends.length" type="button" class="btn btn-primary" @click="open = true">Add a friend</button>
          <small v-if="data.invited.waiting">{{ data.invited.waiting === 1 ? '1 friend has' : `${data.invited.waiting} friends have` }} signed up and not claimed yet</small>
        </div>
      </template>
    </template>

    <!-- Following: players you watch, who do not have to know. -->
    <template v-else>
      <p v-if="!watched.length" class="dfr-empty">You are not following anyone yet. Following is one way: you see their gains and they do not have to agree. Open a player and press Follow.</p>
      <p v-else-if="feedLoading && !players.length" class="sk dfr-sk" aria-busy="true">Player name and their weekly gain</p>
      <ul v-else class="fol-list">
        <li v-for="p in shownWatched" :key="p.username">
          <RouterLink class="fol-card" :to="{ name: 'playerDetail', params: { username: p.username } }">
            <ThemedAvatar frame="fol-avatar" :name="p.username" />
            <span class="fol-main"><span class="fol-name"><span class="fol-who">{{ p.displayName }}</span><PlayerBadge :label="p.badge" :claimed="p.claimed" /></span></span>
            <span class="fol-gain" :class="{ 'is-up': p.weekGain > 0 }">{{ p.weekGain > 0 ? `+${formatXp(p.weekGain)}` : '–' }}</span>
          </RouterLink>
        </li>
      </ul>
      <button v-if="players.length > LIMIT" class="btn-text fol-toggle" type="button" :aria-expanded="showAll" @click="showAll = !showAll">{{ showAll ? 'Show fewer' : `Show all ${players.length}` }}</button>
      <RouterLink v-if="!watched.length" class="dpl-link" :to="{ name: 'discover' }">Find players <span aria-hidden="true">→</span></RouterLink>
      <RouterLink v-else class="dpl-link" :to="{ name: 'compare' }">Compare players <span aria-hidden="true">→</span></RouterLink>
    </template>
  </section>
  <FriendsModal v-if="open" @close="open = false" />
</template>

<script setup>
import '@/assets/css/dash-friends.css'
import '@/assets/css/dash-people.css'
import FriendsModal from '@/components/friends/FriendsModal.vue'
import PlayerBadge from '@/components/PlayerBadge.vue'
import ThemedAvatar from '@/components/ThemedAvatar.vue'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { followsApi } from '@/api/follows'
import { useAuth } from '@/composables/useAuth'
import { useFriends, usePeople } from '@/composables/useFriends'
import { formatXp } from '@/utils/osrsSkills'

// Friends and the players you follow are different things, so they are told apart but kept in one card: a friend is agreed both ways (you can compare
// skills, they can ask you back), a follow is one way and the other player need not know. Friends ranks your friends by this week and opens the window
// where everything about friends happens; Following lists the rest. What happened to them lately is the Activity card (DashActivity.vue).
const TABS = [
  { key: 'friends', label: 'Friends' },
  { key: 'following', label: 'Following' },
]
const SHOWN = 5
const LIMIT = 5
const route = useRoute()
const router = useRouter()
const { data, loading, failed, load } = useFriends()
const { watched } = usePeople()
// Switching profile (from the account menu) shows that profile's invite link and requests.
const { selectedProfile } = useAuth()
const open = ref(false)
const requests = computed(() => data.value?.requests?.incoming?.length || 0)
const shownFriends = computed(() => (data.value?.friends || []).slice(0, SHOWN))

const players = ref([])
const feedLoading = ref(true)
const showAll = ref(false)
const ranked = computed(() => [...players.value].sort((a, b) => b.weekGain - a.weekGain || b.dayGain - a.dayGain))
const shownWatched = computed(() => (showAll.value ? ranked.value : ranked.value.slice(0, LIMIT)))

// Opens on Friends, or on Following when there are none yet but you follow someone; a click picks one for the visit.
const picked = ref(null)
const view = computed(() => picked.value || (data.value?.friends?.length || !watched.value.length ? 'friends' : 'following'))
watch(picked, () => (showAll.value = false))

let stamp = 0
// quiet: a refresh of what is already shown, so no loading state.
async function loadFollowing({ quiet = false } = {}) {
  const names = watched.value.slice(-200)
  if (!names.length) {
    players.value = []
    feedLoading.value = false
    return
  }
  const id = ++stamp
  if (!quiet) feedLoading.value = true
  try {
    const res = await followsApi.feed(names)
    if (id === stamp) players.value = res.players || []
  } catch {
    // What is shown stays as it was.
  }
  if (id === stamp) feedLoading.value = false
}

// A notice or email about a friend request links to /?friends=1: open the window, then tidy the address.
function openFromLink() {
  if (!route.query.friends) return
  open.value = true
  const { friends: _gone, ...rest } = route.query
  router.replace({ query: rest })
}
watch(() => route.query.friends, openFromLink)
watch(() => selectedProfile.value?.username, (now, was) => was && now !== was && load({ quiet: true }))

// The list stays right while the page is open: read again every minute, and when the tab is shown again.
const REFRESH_MS = 60_000
let timer = null
const refreshIfVisible = () => {
  if (document.visibilityState === 'visible' && watched.value.length) loadFollowing({ quiet: true })
}
onMounted(() => {
  openFromLink()
  load({ quiet: true })
  timer = setInterval(refreshIfVisible, REFRESH_MS)
  document.addEventListener('visibilitychange', refreshIfVisible)
})
onBeforeUnmount(() => {
  clearInterval(timer)
  document.removeEventListener('visibilitychange', refreshIfVisible)
})
// Read once the friends are known (a friend is left out of the follows), and again whenever that group changes.
watch(() => `${loading.value}|${watched.value.join('|').toLowerCase()}`, () => !loading.value && loadFollowing(), { immediate: true })
</script>
