<template>
  <div v-if="loading" class="card dash-card dash-sk" aria-busy="true" aria-label="Loading your friends">
    <h2 class="sec-title sk">Friends</h2>
    <p class="sk dfr-sk">Friend name and their weekly gain</p>
    <p class="sk dfr-sk">Friend name and their weekly gain</p>
  </div>
  <section v-else-if="data.me && !failed" class="card dash-card dfr" aria-labelledby="dash-friends-h">
    <header class="dash-card-head">
      <h2 id="dash-friends-h" class="sec-title">Friends</h2>
      <button type="button" class="dfr-dots" title="Manage friends" aria-label="Manage friends" @click="open = true">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>
      </button>
    </header>

    <button v-if="requests" type="button" class="dfr-req" @click="open = true">{{ requests === 1 ? '1 friend request' : `${requests} friend requests` }} waiting <span aria-hidden="true">→</span></button>

    <ol v-if="data.friends.length" class="dfr-list">
      <li v-for="f in shown" :key="f.username">
        <span class="dfr-av"><PlayerAvatar :name="f.username" /></span>
        <RouterLink class="dfr-name" :to="{ name: 'playerDetail', params: { username: f.username }, query: f.mode === 'hardcore' ? { mode: 'hardcore' } : {} }">{{ f.displayName }}</RouterLink>
        <span class="dfr-xp" :class="{ 'is-zero': !f.weekGain }" title="Overall XP gained in the last 7 days">{{ f.weekGain ? `+${formatXp(f.weekGain)}` : '0' }}</span>
      </li>
    </ol>
    <p v-if="data.friends.length > shown.length" class="dfr-more">and {{ data.friends.length - shown.length }} more</p>
    <p v-else-if="!data.friends.length" class="dfr-empty">No friends yet.</p>

    <div v-if="!data.friends.length || data.invited.waiting" class="dfr-invite">
      <button v-if="!data.friends.length" type="button" class="btn btn-primary" @click="open = true">Add a friend</button>
      <small v-if="data.invited.waiting">{{ data.invited.waiting === 1 ? '1 friend has' : `${data.invited.waiting} friends have` }} signed up and not claimed yet</small>
    </div>
  </section>
  <FriendsModal v-if="open" @close="open = false" />
</template>

<script setup>
import '@/assets/css/dash-friends.css'
import FriendsModal from '@/components/friends/FriendsModal.vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useFriends } from '@/composables/useFriends'
import { useAuth } from '@/composables/useAuth'
import { formatXp } from '@/utils/osrsSkills'

// Your friends on the home page: the mutual follows, ranked by this week's gains, and one button to the window where everything about friends happens
// (answer requests, add a friend, send your invite link, unfriend). Only for an account that owns a profile (the link is made from it).
const SHOWN = 5
const route = useRoute()
const router = useRouter()
const { data, loading, failed, load } = useFriends()
// Switching profile (from the account menu) shows that profile's invite link and requests.
const { selectedProfile } = useAuth()
const open = ref(false)
const requests = computed(() => data.value?.requests?.incoming?.length || 0)
const shown = computed(() => (data.value?.friends || []).slice(0, SHOWN))

// A notice or email about a friend request links to /?friends=1: open the window, then tidy the address.
function openFromLink() {
  if (!route.query.friends) return
  open.value = true
  const { friends: _gone, ...rest } = route.query
  router.replace({ query: rest })
}
watch(() => route.query.friends, openFromLink)
watch(() => selectedProfile.value?.username, (now, was) => was && now !== was && load({ quiet: true }))
onMounted(() => {
  openFromLink()
  load()
})
</script>
