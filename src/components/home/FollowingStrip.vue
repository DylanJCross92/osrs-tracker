<template>
  <DashSkeleton v-if="shown && loading && !players.length" kind="following" />
  <section v-else-if="shown" class="card fol" aria-label="Players you follow">
    <header class="fol-head">
      <h2 class="sec-title">Following</h2>
      <div v-if="players.length" class="range-tabs fol-tabs" role="group" aria-label="What to show">
        <button type="button" :class="{ active: view === 'activity' }" :aria-pressed="view === 'activity'" @click="pick('activity')">Activity</button>
        <button type="button" :class="{ active: view === 'xp' }" :aria-pressed="view === 'xp'" @click="pick('xp')">XP this week</button>
      </div>
    </header>

    <p v-if="!players.length" class="fol-empty">None of the players you follow have data yet.</p>

    <!-- What happened to them, a day at a time, with a Gz on every line. -->
    <template v-else-if="view === 'activity'">
      <p v-if="!activity.items.length" class="fol-empty">Nothing new from them this week.</p>
      <!-- One column in the sidebar; across a wide page the days flow into more. -->
      <div class="fol-acts">
      <template v-for="group in dayGroups" :key="group.day">
        <h3 class="fol-day">{{ group.label }}</h3>
        <ul class="fol-list">
          <li v-for="item in group.items" :key="lineKey(item)" class="fol-act">
            <RouterLink class="fol-card" :to="{ name: 'playerDetail', params: { username: item.username } }">
              <span class="fol-avatar" aria-hidden="true"><PlayerAvatar :name="item.username" /></span>
              <span class="fol-main">
                <span class="fol-line"><b>{{ item.displayName }}</b> {{ item.text }}</span>
                <small v-if="subline(item)" class="fol-sub">{{ subline(item) }}</small>
              </span>
            </RouterLink>
            <button type="button" class="fol-gz" :aria-pressed="item.cheered" :aria-label="gzLabel(item)" @click="sayGz(item)">
              {{ gzText(item) }}
            </button>
          </li>
        </ul>
      </template>
      </div>
      <p v-if="gzError" class="fol-error" role="alert">{{ gzError }}</p>
    </template>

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

    <!-- Comparing belongs with the ranking, so the activity view ends at its last line unless there is more to show. -->
    <footer v-if="view === 'xp' || hasMore" class="fol-foot">
      <button v-if="hasMore" class="btn-text fol-toggle" type="button" :aria-expanded="showAll" @click="showAll = !showAll">{{ showAll ? 'Show fewer' : view === 'activity' ? 'Show more' : `Show all ${players.length}` }}</button>
      <RouterLink v-if="view === 'xp'" class="fol-more" :to="{ name: 'compare' }">Compare players →</RouterLink>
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
import { addGameDays, formatGameDay } from '@/utils/gameDay'
import { formatXp } from '@/utils/osrsSkills'

// The players you follow: what happened to them lately, or the week's XP ranking. Hidden until you follow someone.
const { following } = useFollowing()
const players = ref([])
// Starts loading when there is anyone to load, so the skeleton shows from the first paint.
const loading = ref(following.value.length > 0)
const shown = computed(() => following.value.length > 0)
// Many follows would make a very long list, so only the first few show until you ask for all.
const LIMIT = 5
const showAll = ref(false)
const ranked = computed(() => [...players.value].sort((a, b) => b.weekGain - a.weekGain || b.dayGain - a.dayGain))
const shownPlayers = computed(() => (showAll.value ? ranked.value : ranked.value.slice(0, LIMIT)))

const activity = ref({ today: '', items: [] })
// Opens on the activity when something happened today or yesterday, and on the ranking otherwise; a click picks one for the visit.
const picked = ref(null)
const hasNews = computed(() => !!activity.value.today && activity.value.items.some((i) => i.day >= addGameDays(activity.value.today, -1)))
const view = computed(() => picked.value || (hasNews.value ? 'activity' : 'xp'))
function pick(next) {
  picked.value = next
  showAll.value = false
}
const hasMore = computed(() => (view.value === 'activity' ? activity.value.items.length : players.value.length) > LIMIT)

function dayLabel(day) {
  const { today } = activity.value
  if (day === today) return 'Today'
  if (day === addGameDays(today, -1)) return 'Yesterday'
  return formatGameDay(day, { weekday: 'long' })
}
const dayGroups = computed(() => {
  const groups = []
  for (const item of showAll.value ? activity.value.items : activity.value.items.slice(0, LIMIT)) {
    if (groups.at(-1)?.day !== item.day) groups.push({ day: item.day, label: dayLabel(item.day), items: [] })
    groups.at(-1).items.push(item)
  }
  return groups
})
const lineKey = (item) => `${item.username}|${item.ref.type}|${item.ref.skill}|${item.ref.value}`
// The line's own detail, or for something from today with none, how long ago.
function subline(item) {
  if (item.detail || item.day !== activity.value.today || !item.at) return item.detail
  const minutes = Math.max(Math.floor((Date.now() - new Date(item.at).getTime()) / 60_000), 0)
  if (minutes < 60) return 'Just now'
  const hours = Math.floor(minutes / 60)
  return hours === 1 ? '1 hour ago' : `${hours} hours ago`
}
const gzLabel = (item) => `${item.cheered ? 'You said gz to' : 'Say gz to'} ${item.displayName}${item.cheers ? `, ${item.cheers} so far` : ''}`
const gzText = (item) => `${item.cheered ? 'Gz’d' : 'Gz'}${item.cheers ? ` ${item.cheers}` : ''}`
const gzError = ref('')
async function sayGz(item) {
  if (item.cheered) return
  const before = item.cheers
  Object.assign(item, { cheered: true, cheers: before + 1 })
  gzError.value = ''
  try {
    const res = await followsApi.gz({ username: item.username, ...item.ref })
    item.cheers = res.cheers
  } catch (err) {
    Object.assign(item, { cheered: false, cheers: before })
    gzError.value = err.message || 'That did not go through. Try again.'
  }
}

let stamp = 0
// quiet: a refresh of what is already shown, so no loading state.
async function load({ quiet = false } = {}) {
  const names = following.value.slice(-200)
  if (!names.length) {
    players.value = []
    activity.value = { today: '', items: [] }
    return
  }
  const id = ++stamp
  if (!quiet) loading.value = true
  // Together, so the card does not switch views as the second one lands. Whatever fails stays as it was.
  const [feed, happened] = await Promise.allSettled([followsApi.feed(names), followsApi.activity(names)])
  if (id !== stamp) return
  if (feed.status === 'fulfilled') players.value = feed.value.players
  if (happened.status === 'fulfilled' && happened.value?.items) activity.value = happened.value
  loading.value = false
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
