<template>
  <div class="disc">
    <!-- The top of the page: the title, you beside it (once the site knows you; press or hover for your rank) and the site's two figures. -->
    <header class="dsc-top">
      <div class="dsc-title">
        <h1>Discover</h1>
      </div>
      <DiscoverRankCard
        v-if="cardName"
        :key="cardName"
        mine
        compact
        claimable
        :name="cardName"
        :period="period"
        :stamp="data.generatedAt || ''"
      />
      <!-- The site's two big numbers. The XP opens its breakdown for anyone; the player count opens the newest players for admins. -->
      <div class="dsc-figures">
        <component :is="isAdmin ? 'button' : 'div'" class="dsc-figure" :class="{ 'is-action': isAdmin }" :type="isAdmin ? 'button' : undefined" :aria-label="isAdmin ? 'Show the most recently tracked players' : undefined" :title="playersTip" @click="isAdmin && (recentOpen = true)">
          <b v-if="players.length || top">{{ activePlayers.count.toLocaleString('en-US') }}<em> / {{ trackedTotal.toLocaleString('en-US') }}</em><small v-if="trackedToday" class="dsc-new" aria-hidden="true">▲{{ trackedToday.toLocaleString('en-US') }}</small></b>
          <b v-else class="dsc-sk-text">0,000</b>
          <span class="sr-only">{{ playersTip }}</span>
          <!-- Who has been training, the biggest gainers first. -->
          <span v-if="activeFaces.length" class="dsc-faces" aria-hidden="true">
            <i v-for="p in activeFaces" :key="p.id"><PlayerAvatar :name="p.username" /></i>
            <em v-if="activePlayers.count > activeFaces.length">+{{ (activePlayers.count - activeFaces.length).toLocaleString('en-US') }}</em>
          </span>
        </component>
        <button type="button" class="dsc-figure is-action" aria-label="Show the XP gained on the site over the last 24 hours, 7 days and 30 days" :title="xpTip" @click="openXp">
          <b v-if="players.length || top" class="stat-gain">+{{ formatXp(totalToday || totalWeek) }}<em> XP</em></b>
          <b v-else class="dsc-sk-text">+000M</b>
          <span v-if="dailyBars.length" class="dsc-bars" aria-hidden="true">
            <i v-for="d in dailyBars" :key="d.day" :style="{ height: `${d.height}%` }" :title="d.title" />
          </span>
        </button>
      </div>
    </header>

    <!-- Everything since the start, in one quiet line; it opens the same breakdown as the XP figure. -->
    <p v-if="totals && totals.xp > 0" class="dsc-alltime">
      <button type="button" @click="openXp">
        <b>{{ formatXp(totals.xp) }} XP</b> and <b>{{ totals.levels.toLocaleString('en-US') }} {{ totals.levels === 1 ? 'level' : 'levels' }}</b> tracked since TickGains started<span v-if="startedIn"> in {{ startedIn }}</span>
      </button>
    </p>

    <Teleport to="body">
      <AdminRecentPlayersModal v-if="recentOpen" @close="recentOpen = false" />
      <SiteXpModal v-if="xpOpen" :players="players" :totals="totals" @close="xpOpen = false" />
    </Teleport>

    <DiscoverRankCard
      v-if="other"
      :key="other"
      :claimable="!ownName"
      :name="other"
      :period="period"
      :stamp="data.generatedAt || ''"
      @close="viewing = ''"
    />

    <DiscoverLive v-if="!error" :events="data.activity?.length ? data.activity : top?.activity || []" :ago="ago" @all="goTo('live-activity')" />

    <p v-if="error" class="dsc-problem" role="alert">{{ error }} <button type="button" class="btn btn-ghost" @click="retry">Try again</button></p>
    <DiscoverChampions v-else v-model:period="period" :players="players" :loading="loading" :top-gainer="data.topGainer || top?.topGainer || null" :cheers="data.championCheers || {}" :day="data.championDay || 0" />
    <DiscoverWrapped v-if="rest" :username="wrappedName" />
    <DiscoverNines v-if="!error" :list="data.recent99 || []" :loading="loading" />
    <DiscoverCampfires v-if="rest" />
    <DiscoverSkillChampions v-if="!error" :champions="data.skillChampions" :players="players" :period="period" :loading="loading" />

    <template v-if="!error">
    <div class="dsc-two">
      <!-- Live activity -->
      <PageSkeleton v-if="!feedReady" kind="discover-feed" />
      <section v-else id="live-activity" class="dsc-sec disc-feed">
        <div class="dsc-sec-head">
          <h2>Happening now</h2>
          <span class="disc-updated">updated {{ ago(data.generatedAt) }}</span>
        </div>
        <div class="range-tabs disc-chips">
          <button v-for="f in feedFilters" :key="f.key" :class="{ active: feedFilter === f.key }" @click="feedFilter = f.key">{{ f.label }}</button>
        </div>
        <!-- Left out when empty: the list fills the card's height, which would push the note below out of sight. -->
        <ul v-if="events.length" class="disc-events">
          <li v-for="(g, i) in visibleEvents" :key="g.key" :class="['disc-event', `kind-${g.kind}`, { 'is-new': g.events.some((x) => newIds.has(x.id)), 'is-group': !g.single }]" :style="{ '--i': i }">
            <RouterLink :to="profileTo(g.username)">
              <span class="disc-event-icon">
                <img v-if="g.levels[0]?.skill || g.single?.skill" :src="skillIconSrc(g.levels[0]?.skill || g.single.skill)" :alt="g.levels[0]?.skill || g.single.skill" width="24" height="24" />
                <span v-else-if="g.kind === 'gain'" class="disc-glyph">▲</span>
                <span v-else class="disc-glyph">★</span>
                <i v-if="!g.single" class="disc-event-more" :title="`${g.events.length} things in one update`">{{ g.events.length }}</i>
              </span>
              <span class="disc-event-text">
                <b>{{ g.displayName }}</b>
                <!-- One thing changed: said in full -->
                <template v-if="g.single">
                  <template v-if="g.single.kind === 'max'"> hit <em class="gold">level 99 {{ g.single.skill }}</em></template>
                  <template v-else-if="g.single.kind === 'levelup'"> reached <em>{{ g.single.skill }} level {{ g.single.to }}</em><small v-if="g.single.to - g.single.from > 1"> (+{{ g.single.to - g.single.from }} levels)</small><small v-if="g.single.days"> since the last update {{ g.single.days }} days ago</small></template>
                  <template v-else-if="g.single.kind === 'gain'"> gained <em class="stat-gain">+{{ formatXp(g.single.xp) }} XP</em><small v-if="g.single.days"> since the last update {{ g.single.days }} days ago</small></template>
                  <template v-else> unlocked <em class="gold">{{ g.single.title }}</em></template>
                </template>
                <!-- Several things in one update: one line, with the levels listed under it -->
                <template v-else>
                  <template v-if="g.levels.length">{{ g.maxes.length && g.maxes.length === g.levels.length ? ' hit ' : ' reached ' }}<em :class="{ gold: g.maxes.length }">{{ groupLevelsText(g) }}</em></template>
                  <template v-if="g.gain"><template v-if="g.levels.length"> and</template> gained <em class="stat-gain">+{{ formatXp(g.gain.xp) }} XP</em></template>
                  <template v-if="g.milestones.length"><template v-if="g.levels.length || g.gain"> and</template> unlocked <em class="gold">{{ g.milestones.length === 1 ? g.milestones[0].title : `${g.milestones.length} milestones` }}</em></template>
                  <small v-if="g.days"> since the last update {{ g.days }} days ago</small>
                  <small v-if="g.levels.length > 1" class="disc-event-list">{{ groupLevelList(g) }}</small>
                </template>
              </span>
              <CheerPill v-if="g.cheer" :player-id="g.cheer.playerId" :skill="g.cheer.skill || ''" :type="g.cheer.cheer.type" :value="g.cheer.cheer.value" :count="g.cheer.cheer.count || 0" />
              <span class="disc-event-time">{{ ago(g.at) }}</span>
            </RouterLink>
          </li>
        </ul>
        <p v-if="!events.length" class="empty-hint">Nothing in the last 7 days for this filter, check back soon.</p>
      </section>

      <section class="dsc-sec" aria-labelledby="dsc-rise-h">
        <div class="dsc-sec-head"><h2 id="dsc-rise-h">On the rise</h2></div>
        <p class="dsc-about">Most improved: the last 7 days against each player’s own usual week. Any account size can top this.</p>
        <div v-if="loading" class="dsc-rise-sk dsc-sk" aria-busy="true" aria-label="Loading who is on the rise"><div v-for="i in 5" :key="i" /></div>
        <template v-else>
        <ol v-if="improvedList.length" class="disc-rank-list">
          <li v-for="(t, i) in improvedList" :key="t.id"><RouterLink :to="profileTo(t.username)">
            <span class="disc-rank" :class="`r${i + 1}`">{{ i + 1 }}</span>
            <span class="disc-board-main"><span class="disc-board-name">{{ t.displayName }}<PlayerBadge :label="t.badge" :claimed="t.claimed" /></span><small>+{{ formatXp(t.currentWeek) }} in the last 7 days vs. {{ formatXp(t.previousAvg) }} usual</small></span>
            <span class="disc-board-xp">+{{ t.pct }}%</span>
          </RouterLink></li>
        </ol>
        <div v-if="improvedList.length < 3" class="disc-info">
          <b>How "Most improved" works</b>
          <p>
            It compares the last 7 days with each player's previous four-week weekly average, so a player needs about five weeks of tracking history.
            Right now <b>{{ insights.improvedMeta?.withHistory ?? 0 }} of {{ insights.improvedMeta?.total ?? players.length }}</b> tracked players have that much.
          </p>
          <p>To qualify: at least {{ formatXp(insights.improvedMeta?.minWeek || 250000) }} XP in the last 7 days, a usual week of {{ formatXp(insights.improvedMeta?.minUsual || 25000) }}+, and {{ insights.improvedMeta?.minPct || 25 }}% or more above it.</p>
        </div>
        </template>
      </section>
    </div>

    </template>
  </div>
</template>

<script setup>
import '@/assets/css/discover.css'
import DiscoverLive from '@/components/discover/DiscoverLive.vue'
import DiscoverRankCard from '@/components/discover/DiscoverRankCard.vue'
import DiscoverChampions from '@/components/discover/DiscoverChampions.vue'
import DiscoverNines from '@/components/discover/DiscoverNines.vue'
import DiscoverCampfires from '@/components/discover/DiscoverCampfires.vue'
import DiscoverWrapped from '@/components/discover/DiscoverWrapped.vue'
import DiscoverSkillChampions from '@/components/discover/DiscoverSkillChampions.vue'
import AdminRecentPlayersModal from '@/components/admin/AdminRecentPlayersModal.vue'
import SiteXpModal from '@/components/SiteXpModal.vue'
import { useAuth } from '@/composables/useAuth'
import PageSkeleton from '@/components/PageSkeleton.vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import { statsApi } from '@/api/stats'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useLivePoll } from '@/composables/useLivePoll'
import { groupActivity, levelsText as groupLevelsText } from '@/utils/activityGroups'
import { useRoute } from 'vue-router'
import PlayerBadge from '@/components/PlayerBadge.vue'
import { useMyPlayer } from '@/composables/useMyPlayer'
import CheerPill from '@/components/CheerPill.vue'
import { playersApi } from '@/api/players'
import { setPageMeta } from '@/utils/pageMeta'
import { skillIconSrc, formatXp } from '@/utils/osrsSkills'
import { formatRelative } from '@/utils/time'
import { track } from '@/utils/analytics'
import { findPlayer } from '@/utils/discoverBoard'
import { readTop, saveTop } from '@/utils/discoverSnapshot'

setPageMeta({
  title: 'Discover OSRS Players',
  description: 'Live OSRS activity: recent level-ups and 99s, top XP gainers today, this week and this month, and players closing in on max.',
  path: '/discover',
})

const route = useRoute()
const { ownName, isMine } = useMyPlayer()
const data = ref({ players: [], activity: [] })
// `loading` is the player list (the champions and most of what is below them); the top of the page arrives on its own, long before it.
const loading = ref(true)
const feedReady = ref(false)
// The top of the page starts as this browser last saw it, and is replaced by a request of a few KB.
const saved = readTop()
const top = ref(saved.top || null)
const error = ref('')

const players = computed(() => data.value.players || [])
const events = computed(() => {
  const list = data.value.activity || []
  const f = feedFilter.value
  if (f === 'levels') return list.filter((e) => e.kind === 'levelup' || e.kind === 'max')
  const kind = { 99: 'max', xp: 'gain', milestones: 'milestone' }[f]
  // A rarer kind can have little or nothing among the newest, so its filter looks further back too.
  return kind ? [...list, ...(data.value.olderActivity || [])].filter((e) => e.kind === kind) : list
})
const profileTo = (username) => ({ name: 'playerDetail', params: { username } })

// --- live refresh: the activity every 30 seconds, everything else every few minutes, and keep relative times ticking ---
const now = ref(Date.now())
const newIds = ref(new Set())
let seenIds = null
let tickTimer = null
const FULL_EVERY_MS = 5 * 60_000
let fullAt = 0
function noteNew(activity) {
  const ids = new Set((activity || []).map((e) => e.id))
  if (seenIds) newIds.value = new Set([...ids].filter((id) => !seenIds.has(id)))
  seenIds = ids
}
async function load(initial = false) {
  try {
    const fresh = await playersApi.discover('main')
    // The activity that came first has already set what counts as new.
    if (!(initial && seenIds)) noteNew(fresh.activity)
    data.value = fresh
    feedReady.value = true
    fullAt = Date.now()
    error.value = ''
  } catch {
    if (initial) error.value = 'Could not load discovery right now.'
  } finally {
    loading.value = false
  }
}
async function loadFeed() {
  try {
    const feed = await playersApi.discoverFeed()
    noteNew(feed.activity)
    data.value = { ...data.value, ...feed }
  } catch {
    /* the next one will do */
  }
}
// The top of the page is fetched first and alone. The player list and the sections below start once it is in, so on a slow connection they
// do not share the line with it; if it is slow to come, they stop waiting.
const TOP_HEAD_START_MS = 1500
const rest = ref(false)
let restTimer = null
// Set once the page is left, so a late answer starts nothing more.
let gone = false
function startRest() {
  if (rest.value || gone) return
  rest.value = true
  clearTimeout(restTimer)
  load(true)
}
function loadTop() {
  playersApi
    .discoverTop()
    .then((t) => {
      top.value = t
      saveTop({ top: t })
      if (!periodAutoPicked) {
        periodAutoPicked = true
        period.value = t.quietDay ? 'week' : 'day'
      }
    })
    .catch(() => {})
    .finally(startRest)
}
onMounted(() => {
  restTimer = setTimeout(startRest, TOP_HEAD_START_MS)
  loadTop()
  tickTimer = setInterval(() => (now.value = Date.now()), 30_000)
})
// While the tab is in view (and when it comes back into view): the live activity, and now and then everything.
useLivePoll(() => (Date.now() - fullAt < FULL_EVERY_MS ? loadFeed() : load()), 30_000)
onBeforeUnmount(() => {
  clearInterval(tickTimer)
  clearTimeout(restTimer)
  gone = true
})
const ago = (iso) => {
  void now.value // re-evaluate as time passes
  return iso ? formatRelative(iso) : ''
}

// --- activity feed ---
const feedFilters = [
  { key: 'all', label: 'All' },
  { key: 'levels', label: 'Level-ups' },
  { key: '99', label: '99s' },
  { key: 'xp', label: 'Big gains' },
  { key: 'milestones', label: 'Milestones' },
]
const feedFilter = ref('all')
const shownEvents = ref(12)
watch(feedFilter, () => (shownEvents.value = 12))
// One line per player per update (see utils/activityGroups.js)
const visibleEvents = computed(() => groupActivity(events.value))
const groupLevelList = (g) => {
  const shown = g.levels.slice(0, 6).map((e) => `${e.skill} ${e.to}`)
  return shown.join(' · ') + (g.levels.length > 6 ? ` · +${g.levels.length - 6} more` : '')
}

// --- champions ---
const period = ref(saved.top?.quietDay ? 'week' : 'day')
let periodAutoPicked = false
// If nobody has gained anything yet today, start on the 7-day view instead of an empty board.
watch(players, (list) => {
  if (!periodAutoPicked && list.length) {
    periodAutoPicked = true
    if (!list.some((p) => p.gains?.day?.xp > 0)) period.value = 'week'
  }
})
watch(period, () => track('discover_leaderboard', { period: period.value, skill: 'Overall' }))

// --- the header figures ---
// Admins can open the player count; anyone can open the XP total.
const { isAdmin, ready: authReady, profilesReady } = useAuth()
const recentOpen = ref(false)
const xpOpen = ref(false)
// These are for the last 24 hours (a rolling window), so they do not start over at 6 AM.
// Until the players are in, they come from the small top-of-page request.
const totalToday = computed(() => (players.value.length ? players.value.reduce((s, p) => s + Math.max(p.gains?.h24?.xp || 0, 0), 0) : top.value?.totalToday || 0))
const totalWeek = computed(() => (players.value.length ? players.value.reduce((s, p) => s + Math.max(p.gains?.week?.xp || 0, 0), 0) : top.value?.totalWeek || 0))
const trackedTotal = computed(() => data.value.trackedTotal ?? top.value?.trackedTotal ?? players.value.length)
// Players added since 6 AM, shown beside the total.
const trackedToday = computed(() => data.value.trackedToday ?? top.value?.trackedToday ?? 0)
// XP and levels tracked since the start. Left out if it cannot be read: the rest of the page does not need it.
const totals = ref(null)
const startedIn = computed(() => (totals.value?.since ? new Date(totals.value.since).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }) : ''))
onMounted(async () => {
  try {
    totals.value = await statsApi.trackedTotals()
  } catch {
    totals.value = null
  }
})

// The XP breakdown reads every player, so it opens once they are in.
function openXp() {
  if (!players.value.length) return
  xpOpen.value = true
  track('discover_xp_total_open')
}
// Players who gained XP: in the last 24 hours, or over 7 days on a quiet day (like the XP figure).
const activePlayers = computed(() => {
  if (!players.value.length) return top.value?.active || { count: 0, label: '24 hours' }
  const day = players.value.filter((p) => p.gains?.h24?.xp > 0).length
  if (day) return { count: day, label: '24 hours' }
  return { count: players.value.filter((p) => p.gains?.week?.xp > 0).length, label: '7 days' }
})
// The pictures beside the figures: the biggest gainers' faces, and the XP of each of the last 14 days (today so far, last).
const activeFaces = computed(() => {
  if (!players.value.length) return top.value?.faces || []
  const key = players.value.some((p) => p.gains?.h24?.xp > 0) ? 'h24' : 'week'
  return players.value.filter((p) => p.gains?.[key]?.xp > 0).sort((a, b) => b.gains[key].xp - a.gains[key].xp).slice(0, 5)
})
const daily = ref(saved.daily || [])
onMounted(() =>
  statsApi.dailyXp(14).then(
    (res) => {
      daily.value = res.days || []
      saveTop({ daily: daily.value })
    },
    () => {},
  ),
)
const dailyBars = computed(() => {
  const max = Math.max(0, ...daily.value.map((d) => d.xp))
  if (!max) return []
  return daily.value.map((d, i) => ({
    day: d.day,
    height: Math.max(8, Math.round((d.xp / max) * 100)),
    title: `${i === daily.value.length - 1 ? 'Today so far' : new Date(`${d.day}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}: +${formatXp(d.xp)}`,
  }))
})

// The figures carry no labels on screen; hovering says what each one is.
const playersTip = computed(() => `${activePlayers.value.count.toLocaleString('en-US')} of ${trackedTotal.value.toLocaleString('en-US')} tracked players active in the last ${activePlayers.value.label}${trackedToday.value ? ` · ${trackedToday.value.toLocaleString('en-US')} added today` : ''}`)
const xpTip = computed(() => `XP gained on TickGains in the last ${totalToday.value ? '24 hours' : '7 days'}`)

// --- whose rank is shown ---
// Yours, once the site knows you, and under the header a shared link's player (?player=).
const viewing = ref(String(route.query.player || '').slice(0, 12))
const other = computed(() => (viewing.value && !isMine(viewing.value) ? viewing.value : ''))
// A signed-in player's name is only known once their account has been read; until then, the card shown last time stays.
const accountKnown = computed(() => authReady.value && profilesReady.value)
const cardName = computed(() => (accountKnown.value ? ownName.value : saved.name || ownName.value))
watch([accountKnown, ownName], () => accountKnown.value && saveTop({ name: ownName.value }), { immediate: true })
const wrappedName = computed(() => {
  const name = ownName.value || viewing.value
  return findPlayer(players.value, name)?.username || name
})
function retry() {
  error.value = ''
  loading.value = true
  load(true)
}

// The "Just happened" line's way down to the full feed.
const goTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

// --- insights (cached server-side; see discoverInsights.service.js) ---
const insights = computed(() => data.value.insights || {})
const improvedList = computed(() => insights.value.improved || [])
</script>
