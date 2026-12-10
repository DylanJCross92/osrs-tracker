<template>
  <DashSkeleton v-if="shown && loading && !players.length" kind="following" />
  <section v-else-if="shown" class="card fol" aria-label="Players you follow">
    <header class="fol-head">
      <h2 class="sec-title">Following</h2>
      <span v-if="players.length" class="fol-period">XP this week</span>
    </header>

    <!-- A returning visitor (signed in or not): what changed for these players since they last looked -->
    <div v-if="since && !gotIt" class="fol-since">
      <div class="fol-since-head">
        <div class="fol-since-title">
          <b>Since you were last here</b>
          <small>{{ awayText(since.since) }}</small>
        </div>
        <button class="fol-since-x" type="button" aria-label="Dismiss" title="Dismiss" @click="gotIt = true">×</button>
      </div>
      <ul>
        <li v-for="r in since.rows.slice(0, 4)" :key="r.username">
          <RouterLink :to="{ name: 'playerDetail', params: { username: r.username } }">{{ r.displayName }}</RouterLink>
          <span v-if="r.gain" class="fol-since-gain">+{{ formatXp(r.gain) }} XP</span>
          <em v-for="m in r.milestones" :key="m">{{ m }}</em>
        </li>
      </ul>
    </div>

    <p v-if="!players.length" class="fol-empty">None of the players you follow have data yet.</p>

    <!-- One line each, ranked by the week's XP. A second line only for something that has just happened. -->
    <ul v-else class="fol-list">
      <li v-for="p in shownPlayers" :key="p.username">
        <RouterLink class="fol-card" :to="{ name: 'playerDetail', params: { username: p.username } }">
          <span class="fol-avatar" aria-hidden="true"><PlayerAvatar :name="p.username" /></span>
          <span class="fol-main">
            <span class="fol-name"><span class="fol-who">{{ p.displayName }}</span><PlayerBadge :label="p.badge" :claimed="p.claimed" /></span>
            <small v-if="isNews(p.latest)" class="fol-event">{{ p.latest.title }} · {{ ago(p.latest.at) }}</small>
          </span>
          <span class="fol-gain" :class="{ 'is-up': p.weekGain > 0 }">{{ p.weekGain > 0 ? `+${formatXp(p.weekGain)}` : '–' }}</span>
        </RouterLink>
      </li>
    </ul>

    <footer class="fol-foot">
      <button v-if="players.length > LIMIT" class="btn-text fol-toggle" type="button" :aria-expanded="showAll" @click="showAll = !showAll">{{ showAll ? 'Show fewer' : `Show all ${players.length}` }}</button>
      <RouterLink class="fol-more" :to="{ name: 'compare' }">Compare players →</RouterLink>
    </footer>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import DashSkeleton from '@/components/dashboard/DashSkeleton.vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import PlayerBadge from '@/components/PlayerBadge.vue'
import { followsApi } from '@/api/follows'
import { useFollowing } from '@/composables/useFollowing'
import { formatXp } from '@/utils/osrsSkills'
import { awayText, readVisit, sinceLastVisit, writeVisit, xpMap } from '@/utils/lastVisit'

// The players you follow, ranked by the XP they gained this week, with a milestone while it is fresh. Hidden until you follow someone.
const { following } = useFollowing()
const players = ref([])
const events = ref([])
// Starts loading when there is anyone to load, so the skeleton shows from the first paint.
const loading = ref(following.value.length > 0)
const shown = computed(() => following.value.length > 0)
// Many follows would make a very long list, so only the first few show until you ask for all.
const LIMIT = 5
const showAll = ref(false)
const ranked = computed(() => [...players.value].sort((a, b) => b.weekGain - a.weekGain || b.dayGain - a.dayGain))
const shownPlayers = computed(() => (showAll.value ? ranked.value : ranked.value.slice(0, LIMIT)))

// What the visitor saw last time, read once when the page opens (before this visit overwrites it), so "since you were last here" is measured from then.
// The same baseline holds for the whole visit, even if the page is reloaded in it (the stored time moves on with every look).
const BASE_KEY = 'tickgains-visit-baseline'
function baseline() {
  try {
    const kept = JSON.parse(sessionStorage.getItem(BASE_KEY) || 'null')
    if (kept) return kept
    const fresh = readVisit()
    if (fresh) sessionStorage.setItem(BASE_KEY, JSON.stringify(fresh))
    return fresh
  } catch {
    return readVisit()
  }
}
const earlier = baseline()
const remember = (list) => {
  writeVisit({ at: Date.now(), xp: xpMap(list) })
}
const gotIt = ref(false)
const since = computed(() => sinceLastVisit(earlier, players.value, events.value))

let stamp = 0
// quiet: a refresh of what is already shown, so no loading state.
async function load({ quiet = false } = {}) {
  const names = following.value.slice(-200)
  if (!names.length) {
    players.value = []
    return
  }
  const id = ++stamp
  if (!quiet) loading.value = true
  try {
    const res = await followsApi.feed(names)
    if (id === stamp) {
      players.value = res.players
      events.value = res.events || []
      remember(res.players)
    }
  } catch {
    // The strip simply stays as it was.
  } finally {
    if (id === stamp) loading.value = false
  }
}
// The strip stays right while the page is open: the gains are read again every minute (and when the tab is shown again), so it never lags behind the
// figures on the rest of the site, which are read fresh each time.
const REFRESH_MS = 60_000
let refreshTimer = null
const refreshIfVisible = () => {
  if (document.visibilityState === 'visible' && following.value.length) load({ quiet: true })
}
onMounted(() => {
  load()
  refreshTimer = setInterval(refreshIfVisible, REFRESH_MS)
  document.addEventListener('visibilitychange', refreshIfVisible)
})
onBeforeUnmount(() => {
  clearInterval(refreshTimer)
  document.removeEventListener('visibilitychange', refreshIfVisible)
})
watch(() => following.value.join('|'), () => load())

const daysSince = (iso) => Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
// A milestone is worth a line for a couple of days.
const isNews = (latest) => !!latest && daysSince(latest.at) <= 2
function ago(iso) {
  const days = daysSince(iso)
  if (days <= 0) return 'today'
  return days === 1 ? 'yesterday' : `${days} days ago`
}
</script>
