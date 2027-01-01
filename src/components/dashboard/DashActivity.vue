<template>
  <div v-if="loading" class="card dash-card dash-sk" aria-busy="true" aria-label="Loading the activity of your friends and the players you follow">
    <h2 class="sec-title sk">Activity</h2>
    <p class="sk dfr-sk">Someone gained some XP today</p>
    <p class="sk dfr-sk">Someone gained some XP today</p>
  </div>
  <section v-else class="card dash-card dac" aria-labelledby="dash-activity-h">
    <header class="dash-card-head">
      <h2 id="dash-activity-h" class="sec-title">Activity</h2>
    </header>
    <p v-if="!everyone.length" class="fol-empty">Add friends or follow players, and what they get up to shows here.</p>
    <p v-else-if="feedLoading && !activity.items.length" class="sk dfr-sk" aria-busy="true">Someone gained some XP today</p>
    <p v-else-if="!activity.items.length" class="fol-empty">Nothing new from your friends or the players you follow this week.</p>
    <FollowActivityList v-else :activity="activity" :friends="friendSet" />
  </section>
</template>

<script setup>
import '@/assets/css/dash-friends.css'
import '@/assets/css/dash-people.css'
import FollowActivityList from '@/components/home/FollowActivityList.vue'
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { followsApi } from '@/api/follows'
import { useFriends, usePeople } from '@/composables/useFriends'

// What happened lately to your friends and the players you follow, together, as its own card (components/home/FollowActivityList.vue draws the list). Friends
// carry a small "Friend" mark. Read once the friends are known, since they are part of who it covers, and again every minute while the page is open.
const { loading, load } = useFriends()
const { friendSet, everyone } = usePeople()
const activity = ref({ today: '', items: [] })
const feedLoading = ref(true)

let stamp = 0
// quiet: a refresh of what is already shown, so no loading state.
async function loadFeed({ quiet = false } = {}) {
  const names = everyone.value.slice(-200)
  if (!names.length) {
    activity.value = { today: '', items: [] }
    feedLoading.value = false
    return
  }
  const id = ++stamp
  if (!quiet) feedLoading.value = true
  try {
    const res = await followsApi.activity(names)
    if (id === stamp && res?.items) activity.value = res
  } catch {
    // What is shown stays as it was.
  }
  if (id === stamp) feedLoading.value = false
}

const REFRESH_MS = 60_000
let timer = null
const refreshIfVisible = () => {
  if (document.visibilityState === 'visible' && everyone.value.length) loadFeed({ quiet: true })
}
onMounted(() => {
  load({ quiet: true })
  timer = setInterval(refreshIfVisible, REFRESH_MS)
  document.addEventListener('visibilitychange', refreshIfVisible)
})
onBeforeUnmount(() => {
  clearInterval(timer)
  document.removeEventListener('visibilitychange', refreshIfVisible)
})
watch(() => `${loading.value}|${everyone.value.join('|').toLowerCase()}`, () => !loading.value && loadFeed(), { immediate: true })
</script>
