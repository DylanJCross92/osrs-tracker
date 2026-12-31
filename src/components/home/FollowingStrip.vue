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

    <!-- What happened to them, a day at a time, with a 🎉 on every line. -->
    <template v-else-if="view === 'activity'">
      <p v-if="!activity.items.length" class="fol-empty">Nothing new from them this week.</p>
      <!-- The whole week, scrolled inside the card so a long list never pushes the page down. -->
      <div v-else class="fol-acts" role="region" aria-label="Recent activity" tabindex="0">
      <template v-for="group in dayGroups" :key="group.day">
        <h3 v-if="group.label" class="fol-day">{{ group.label }}</h3>
        <ul class="fol-list">
          <li v-for="item in group.items" :key="lineKey(item)" class="fol-act">
            <!-- The picture opens the profile too; the title is the link the keyboard reaches, and its press area is the whole row. -->
            <RouterLink class="tav-link fol-face" :to="{ name: 'playerDetail', params: { username: item.username } }" tabindex="-1" aria-hidden="true">
              <ThemedAvatar frame="fol-avatar" :name="item.username" />
            </RouterLink>
            <div class="fol-main">
              <RouterLink class="fol-line" :to="{ name: 'playerDetail', params: { username: item.username } }"><b>{{ item.displayName }}</b> <template v-for="(part, i) in gains(item.text)" :key="i"><span v-if="part.up" class="fol-up">{{ part.text }}</span><template v-else>{{ part.text }}</template></template></RouterLink>
              <small v-if="subline(item)" class="fol-sub"><template v-for="(part, i) in gains(subline(item))" :key="i"><span v-if="part.up" class="fol-up">{{ part.text }}</span><template v-else>{{ part.text }}</template></template></small>
            </div>
            <button type="button" class="fol-gz" :aria-pressed="item.cheered" :aria-label="cheerLabel(item)" :title="item.cheered ? 'You celebrated this' : 'Celebrate'" @click="celebrate(item)">
              <span aria-hidden="true">🎉</span><span v-if="item.cheers" class="fol-count">{{ item.cheers }}</span>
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
          <ThemedAvatar frame="fol-avatar" :name="p.username" />
          <span class="fol-main">
            <span class="fol-name"><span class="fol-who">{{ p.displayName }}</span><PlayerBadge :label="p.badge" :claimed="p.claimed" /></span>
            <small v-if="isNews(p.latest)" class="fol-event">{{ p.latest.title }} · {{ ago(p.latest.at) }}</small>
          </span>
          <span class="fol-gain" :class="{ 'is-up': p.weekGain > 0 }">{{ p.weekGain > 0 ? `+${formatXp(p.weekGain)}` : '–' }}</span>
        </RouterLink>
      </li>
    </ul>

    <footer v-if="view === 'xp' && players.length" class="fol-foot">
      <button v-if="players.length > LIMIT" class="btn-text fol-toggle" type="button" :aria-expanded="showAll" @click="showAll = !showAll">{{ showAll ? 'Show fewer' : `Show all ${players.length}` }}</button>
      <RouterLink class="fol-more" :to="{ name: 'compare' }">Compare players →</RouterLink>
    </footer>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import DashSkeleton from '@/components/dashboard/DashSkeleton.vue'
import ThemedAvatar from '@/components/ThemedAvatar.vue'
import PlayerBadge from '@/components/PlayerBadge.vue'
import { followsApi } from '@/api/follows'
import { useFollowingOutsideFriends } from '@/composables/useFriends'
import { addGameDays, formatGameDay } from '@/utils/gameDay'
import { formatXp } from '@/utils/osrsSkills'

// The players you follow (not your friends, who have their own card): what happened to them lately, or the week's XP ranking. Hidden until you follow someone.
const { names: following, waiting } = useFollowingOutsideFriends()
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

function dayLabel(day) {
  const { today } = activity.value
  if (day === today) return '' // the newest day needs no label: it is assumed to be today, and only an older first day says so
  if (day === addGameDays(today, -1)) return 'Yesterday'
  return formatGameDay(day, { weekday: 'long' })
}
const dayGroups = computed(() => {
  const groups = []
  for (const item of activity.value.items) {
    if (groups.at(-1)?.day !== item.day) groups.push({ day: item.day, label: dayLabel(item.day), items: [] })
    groups.at(-1).items.push(item)
  }
  return groups
})
// XP gained is always green with a + before it: the "+273.5K XP" in a line, or the "+150.6K" after "Mostly Farming,".
function gains(text) {
  return String(text || '').split(/(\+[\d.,]+[KMB]?(?: XP)?)/).filter(Boolean).map((t) => ({ text: t, up: t.startsWith('+') }))
}
const lineKey = (item) => `${item.username}|${item.ref.type}|${item.ref.skill}|${item.ref.value}`
// The line's own detail, or for something from today with none, how long ago.
function subline(item) {
  if (item.detail || item.day !== activity.value.today || !item.at) return item.detail
  const minutes = Math.max(Math.floor((Date.now() - new Date(item.at).getTime()) / 60_000), 0)
  if (minutes < 60) return 'Just now'
  const hours = Math.floor(minutes / 60)
  return hours === 1 ? '1 hour ago' : `${hours} hours ago`
}
const cheerLabel = (item) => `${item.cheered ? 'You celebrated with' : 'Celebrate with'} ${item.displayName}${item.cheers ? `, ${item.cheers} so far` : ''}`
const gzError = ref('')
async function celebrate(item) {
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
  // The friends are left out, so the first read waits until they are known (the skeleton shows meanwhile).
  if (waiting.value) return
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
watch(() => `${waiting.value}|${following.value.join('|')}`, () => load())

const daysSince = (iso) => Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
// A milestone is worth a line for a couple of days.
const isNews = (latest) => !!latest && daysSince(latest.at) <= 2
function ago(iso) {
  const days = daysSince(iso)
  if (days <= 0) return 'today'
  return days === 1 ? 'yesterday' : `${days} days ago`
}
</script>
