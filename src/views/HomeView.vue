<template>
  <div class="home">
    <!-- 1. Hero and username search -->
    <section class="home-hero" id="start">
      <p class="hero-eyebrow">Free OSRS XP tracker</p>
      <h1>Track your gains. <span class="home-accent">Plan your next 99.</span></h1>
      <p class="home-sub">The free OSRS XP tracker, Account Planner and live GE prices, plus clan races, bingo and a Discord bot.</p>

      <div class="suggest-wrap home-suggest-wrap">
        <form class="home-search" autocomplete="off" @submit.prevent="submitAdd">
          <svg class="home-search-ico" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></svg>
          <input
            ref="searchInput"
            v-model="newUsername"
            v-tab-complete="suggestions"
            type="search"
            placeholder="Your OSRS name"
            :disabled="adding"
            autocomplete="off"
            maxlength="12"
            name="osrs-player-lookup" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search"
            aria-label="OSRS player name"
            data-1p-ignore
            data-lpignore="true"
            @focus="searchFocused = true"
            @blur="searchFocused = false"
          />
          <button class="btn btn-primary" type="submit" :disabled="adding || !newUsername.trim()">{{ adding ? 'Adding…' : 'Track Player' }}</button>
        </form>
        <RecentPlayers v-if="searchFocused && !newUsername.trim()" class="home-suggest" @pick="openRecent" />
        <ul v-if="suggestions.length" class="search-suggest home-suggest">
          <li class="suggest-head">Already tracked</li>
          <li v-for="sg in suggestions" :key="characterKey(sg)">
            <RouterLink class="suggest-row" :to="profileLocation(sg)" @click="track('search_suggestion_selected', { source: 'home' }); visited(sg)">
              <PlayerSuggestRow :player="sg" />
            </RouterLink>
          </li>
        </ul>
      </div>


      <p class="hm-hero-links">
        <RouterLink :to="{ name: 'planner' }" @click="track('home_hero_link', { target: 'planner' })">Explore Account Planner <span aria-hidden="true">→</span></RouterLink>
        <RouterLink :to="{ name: 'items' }" @click="track('home_hero_link', { target: 'prices' })">Browse GE Prices <span aria-hidden="true">→</span></RouterLink>
        <RouterLink :to="{ name: 'clans' }" @click="track('home_hero_link', { target: 'clans' })">Clans &amp; Bingo <span aria-hidden="true">→</span></RouterLink>
        <RouterLink :to="{ name: 'quests' }" @click="track('home_hero_link', { target: 'quests' })">Track Quests &amp; Diaries <span aria-hidden="true">→</span></RouterLink>
      </p>
      <p class="home-nosignup">No sign-up needed to start. A <RouterLink :to="{ name: 'signup' }" @click="track('sign_up_click', { where: 'hero' })">free account</RouterLink> saves your plans, goals and alerts.</p>
    </section>

    <!-- Live community ticker -->
    <section v-if="liveEvents.length" class="home-live" aria-label="Live community activity">
      <div class="home-live-head">
        <span class="disc-live-dot" />
        <b>Live from the community</b>
        <span class="home-live-links">
          <RouterLink :to="{ name: 'campfires' }" class="home-live-fires" @click="track('campfire_link', { source: 'home' })"><CampFire :size="16" />See the fires →</RouterLink>
          <RouterLink to="/discover" class="home-live-more" @click="track('home_view_discover')">See all activity →</RouterLink>
        </span>
      </div>
      <div class="home-live-viewport">
        <div class="home-live-track" :style="{ '--dur': `${liveEvents.length * 14}s` }">
          <TransitionGroup name="live" tag="ul" class="home-live-list">
            <li v-for="e in liveEvents" :key="e.id" :class="['home-live-item', `kind-${e.kind}`, { 'is-new': newLive.has(e.id) }]">
              <RouterLink :to="{ name: 'playerDetail', params: { username: e.username } }">
                <span class="disc-event-icon">
                  <img v-if="e.skill" :src="skillIconSrc(e.skill)" :alt="e.skill" width="24" height="24" />
                  <span v-else-if="e.kind === 'gain'" class="disc-glyph">▲</span>
                  <span v-else class="disc-glyph">★</span>
                </span>
                <span class="disc-event-text">
                  <b>{{ e.displayName }}</b>
                  <template v-if="e.kind === 'max'"> hit <em class="gold">level 99 {{ e.skill }}</em></template>
                  <template v-else-if="e.kind === 'levelup'"> reached <em>{{ e.skill }} level {{ e.to }}</em><small v-if="e.days"> since the last update {{ e.days }} days ago</small></template>
                  <template v-else-if="e.kind === 'gain'"> gained <em class="stat-gain">+{{ formatXp(e.xp) }} XP</em><small v-if="e.days"> since the last update {{ e.days }} days ago</small></template>
                  <template v-else> unlocked <em class="gold">{{ e.title }}</em></template>
                </span>
                <CheerPill v-if="e.cheer" :player-id="e.playerId" :skill="e.skill || ''" :type="e.cheer.type" :value="e.cheer.value" :count="e.cheer.count || 0" />
                <span class="disc-event-time">{{ agoText(e.at) }}</span>
              </RouterLink>
            </li>
          </TransitionGroup>
          <!-- Second copy makes the slow scroll loop seamlessly. -->
          <ul class="home-live-list" aria-hidden="true">
            <li v-for="e in liveEvents" :key="e.id" :class="['home-live-item', `kind-${e.kind}`]">
              <RouterLink :to="{ name: 'playerDetail', params: { username: e.username } }" tabindex="-1">
                <span class="disc-event-icon">
                  <img v-if="e.skill" :src="skillIconSrc(e.skill)" alt="" width="24" height="24" />
                  <span v-else-if="e.kind === 'gain'" class="disc-glyph">▲</span>
                  <span v-else class="disc-glyph">★</span>
                </span>
                <span class="disc-event-text">
                  <b>{{ e.displayName }}</b>
                  <template v-if="e.kind === 'max'"> hit <em class="gold">level 99 {{ e.skill }}</em></template>
                  <template v-else-if="e.kind === 'levelup'"> reached <em>{{ e.skill }} level {{ e.to }}</em><small v-if="e.days"> since the last update {{ e.days }} days ago</small></template>
                  <template v-else-if="e.kind === 'gain'"> gained <em class="stat-gain">+{{ formatXp(e.xp) }} XP</em><small v-if="e.days"> since the last update {{ e.days }} days ago</small></template>
                  <template v-else> unlocked <em class="gold">{{ e.title }}</em></template>
                </span>
                <CheerPill v-if="e.cheer" inert :player-id="e.playerId" :skill="e.skill || ''" :type="e.cheer.type" :value="e.cheer.value" :count="e.cheer.count || 0" />
                <span class="disc-event-time">{{ agoText(e.at) }}</span>
              </RouterLink>
            </li>
          </ul>
        </div>
      </div>
    </section>

    <FollowingStrip />

    <!-- The three main features, as tabs with a small live preview -->
    <HomePreview :example="example" :chart-points="chartPoints" :loading="loading" />

    <!-- What is new: clans and competitions, and the Discord bot -->
    <HomeClans :competitions="competitions" />
    <HomeDiscord />
    <HomeRunelite />


    <!-- 5. The other tools, compact -->
    <section class="home-section" aria-label="More to explore">
      <h2 class="hm-h2 sec-title">And a lot more, all free</h2>
      <ul class="hm-tools">
        <li v-for="f in tools" :key="f.key">
          <RouterLink :to="f.to" @click="track('home_feature', { feature: f.key })">
            <span class="hm-tool-ico" v-html="f.icon" />
            <span><b>{{ f.title }}</b><small>{{ f.text }}</small></span>
          </RouterLink>
        </li>
      </ul>
    </section>

    <!-- 6. Community activity: what people are gaining and finishing, not how many there are -->
    <section class="home-section" aria-label="Community activity">
      <div class="home-community-head">
        <h2 class="hm-h2 sec-title">Community activity</h2>
        <span v-if="community?.xpToday || community?.xpWeek" class="hm-xp-today"><b class="stat-gain">+{{ formatXp(community.xpToday || community.xpWeek) }} XP</b> gained {{ community.xpToday ? 'today' : 'this week' }}</span>
        <RouterLink to="/discover" class="hm-more" @click="track('home_view_discover')">View Discover →</RouterLink>
      </div>
      <PageSkeleton v-if="loading" kind="home-community" />
      <p v-else-if="error" class="empty-hint">Community activity isn't available right now.</p>
      <div v-else-if="community" class="hm-community">
        <div>
          <h3 class="sec-title">Top gainers {{ community.gainersPeriod === 'day' ? 'today' : 'this week' }}</h3>
          <ol v-if="community.topGainers.length" class="hm-list">
            <li v-for="(g, i) in community.topGainers" :key="g.username">
              <RouterLink :to="{ name: 'playerDetail', params: { username: g.username } }">
                <span class="disc-rank" :class="`r${i + 1}`">{{ i + 1 }}</span>
                <span class="hm-list-name">{{ g.displayName }}<PlayerBadge :label="g.badge" :claimed="g.claimed" /><RelationMark :name="g.username" /></span>
                <span class="stat-gain">+{{ formatXp(g.xp) }}</span>
              </RouterLink>
            </li>
          </ol>
          <p v-else class="empty-hint">No XP gained yet, check back after the next update.</p>
        </div>
        <div>
          <h3 class="sec-title">Recent achievements</h3>
          <ul v-if="community.recentMilestones.length" class="hm-list">
            <li v-for="m in community.recentMilestones" :key="m.key">
              <RouterLink :to="{ name: 'playerDetail', params: { username: m.username } }">
                <img v-if="m.skill" :src="skillIconSrc(m.skill)" :alt="m.skill" width="22" height="22" />
                <span v-else class="disc-glyph">★</span>
                <span class="hm-list-name"><b>{{ m.displayName }}</b> {{ m.title }}</span>
                <small>{{ formatRelative(m.detectedAt) }}</small>
              </RouterLink>
            </li>
          </ul>
          <p v-else class="empty-hint">99s, 100M XP and other big moments appear here as they are detected.</p>
        </div>
        <div>
          <h3 class="sec-title">Active competitions</h3>
          <ul v-if="competitions.length" class="hm-list">
            <li v-for="c in competitions" :key="c.id">
              <RouterLink :to="{ name: 'competition', params: { id: c.id } }" @click="track('home_competition')">
                <img v-if="c.skill" :src="skillIconSrc(c.skill)" :alt="c.skill" width="22" height="22" />
                <span v-else class="disc-glyph">★</span>
                <span class="hm-list-name"><b>{{ c.title }}</b> <small>{{ c.clan.name }} · {{ c.entrants }} {{ c.entrants === 1 ? 'player' : 'players' }}</small></span>
                <small>{{ competitionTime(c) }}</small>
              </RouterLink>
            </li>
          </ul>
          <p v-else class="empty-hint">None running right now. <RouterLink to="/clans">Start one with your clan</RouterLink>.</p>
        </div>
      </div>
    </section>

    <!-- 7. How it works -->
    <section id="how-it-works" class="home-section" aria-label="How it works">
      <h2 class="hm-h2 sec-title">How it works</h2>
      <ol class="hm-steps">
        <li v-for="(s, i) in steps" :key="s.title">
          <span class="hm-step-n">{{ i + 1 }}</span>
          <span><b>{{ s.title }}</b><small>{{ s.text }}</small></span>
        </li>
      </ol>
    </section>

    <!-- 8. Free account benefits -->
    <section class="home-section home-account" aria-label="Free account">
      <div class="home-account-copy">
        <h2>Make it yours with a free account</h2>
        <p>Tracking a player never needs one. An account keeps what you build and tells you what to do next.</p>
        <div class="home-account-actions">
          <RouterLink class="btn btn-primary" :to="{ name: 'signup' }" @click="track('sign_up_click', { where: 'home_band' })">Create free account</RouterLink>
          <RouterLink class="btn btn-ghost" :to="{ name: 'login' }">Log in</RouterLink>
        </div>
      </div>
      <ul class="home-account-list">
        <li v-for="b in accountBenefits" :key="b.title">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          <span><b>{{ b.title }}</b> {{ b.text }}</span>
        </li>
      </ul>
    </section>

    <!-- 9. Final CTA (the footer carries the email sign-up) -->
    <section class="home-final" aria-label="Get started">
      <h2>Ready to track your next 99?</h2>
      <div class="home-final-actions">
        <button class="btn btn-primary" type="button" @click="focusSearch">Track a player</button>
        <RouterLink class="btn btn-ghost" :to="{ name: 'signup' }" @click="track('sign_up_click', { where: 'home_final' })">Create free account</RouterLink>
      </div>
    </section>
  </div>
</template>

<script setup>
import '@/assets/css/home.css'
import '@/assets/css/dashboard+home.css'
import PageSkeleton from '@/components/PageSkeleton.vue'
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue'
import { useRouter } from 'vue-router'
import { usePlayersStore } from '@/stores/players'
import { useToast } from '@/composables/useToast'
import { useLivePoll } from '@/composables/useLivePoll'
import { formatXp, skillIconSrc } from '@/utils/osrsSkills'
import { formatRelative } from '@/utils/time'
import { ApiError } from '@/api/client'
import { setPageMeta } from '@/utils/pageMeta'
import PlayerBadge from '@/components/PlayerBadge.vue'
import RelationMark from '@/components/RelationMark.vue'
import CampFire from '@/components/campfires/CampFire.vue'
import FollowingStrip from '@/components/home/FollowingStrip.vue'
import PlayerSuggestRow from '@/components/PlayerSuggestRow.vue'
import RecentPlayers from '@/components/RecentPlayers.vue'
import { recordRecent } from '@/composables/useRecentPlayers'
import { useMyPlayer } from '@/composables/useMyPlayer'
import { playersApi } from '@/api/players'
import { api } from '@/api/client'
import { track } from '@/utils/analytics'
import { characterKey, profileLocation } from '@/utils/characters'
import CheerPill from '@/components/CheerPill.vue'
import HomePreview from '@/components/home/HomePreview.vue'
import HomeClans from '@/components/home/HomeClans.vue'
import HomeDiscord from '@/components/home/HomeDiscord.vue'
import HomeRunelite from '@/components/home/HomeRunelite.vue'
import { vTabComplete } from '@/directives/tabComplete'

const router = useRouter()
const { adoptFirst } = useMyPlayer()
// Looking someone up from here also records them in the recents and, the first time, makes them your player.
const visited = (p) => {
  recordRecent(p)
  adoptFirst(p)
}
const store = usePlayersStore()
const { showToast } = useToast()

setPageMeta({
  title: 'OSRS XP Tracker & Hiscores History',
  description:
    'Free OSRS XP tracker: hourly updates, XP gains and hiscores history for any player, no sign-up. Plan your next 99 with the Account Planner.',
  path: '/',
})

const searchInput = ref(null)
const newUsername = ref('')
const adding = ref(false)

// --- community + example data (one cached request; never waits on player updates) ---
const home = ref(null)
const loading = ref(true)
const error = ref(false)
const now = ref(Date.now())
const newLive = ref(new Set())
let seenLive = null
let tickTimer = null
async function loadHome(initial = false) {
  try {
    const fresh = await api.get('/home')
    // Anything not seen on the previous poll slides in at the top with a glow.
    const ids = new Set((fresh.activity || []).map((e) => e.id))
    if (seenLive) newLive.value = new Set([...ids].filter((id) => !seenLive.has(id)))
    seenLive = ids
    home.value = fresh
    error.value = false
    if (newLive.value.size) setTimeout(() => (newLive.value = new Set()), 4000)
  } catch {
    if (initial) error.value = true
  } finally {
    loading.value = false
  }
}
onMounted(() => {
  // The search box is the point of the page, so it is ready to type in. Not on touch screens, where it would raise the keyboard
  // and cover the page before anyone has looked at it.
  if (!window.matchMedia?.('(pointer: coarse)').matches) searchInput.value?.focus({ preventScroll: true })
  loadHome(true)
  tickTimer = setInterval(() => (now.value = Date.now()), 30_000)
})
// The ticker keeps moving as people level up: refreshed every 30 seconds while the tab is in view, and when it comes back into view.
useLivePoll(() => loadHome(), 30_000)
onBeforeUnmount(() => clearInterval(tickTimer))
const liveEvents = computed(() => (home.value?.activity || []).slice(0, 10))
const agoText = (iso) => {
  void now.value
  return iso ? formatRelative(iso) : ''
}
const community = computed(() => home.value?.community || null)
const competitions = computed(() => community.value?.competitions || [])
// "ends in 3 d", "starts in 5 h": how long until a competition starts or ends.
function competitionTime(c) {
  void now.value
  const running = c.status === 'running'
  const ms = new Date(running ? c.endsAt : c.startsAt).getTime() - Date.now()
  const h = Math.max(1, Math.round(ms / 3_600_000))
  const span = h >= 48 ? `${Math.round(h / 24)} d` : `${h} h`
  return `${running ? 'ends in' : 'starts in'} ${span}`
}
const example = computed(() => home.value?.example || null)
const chartPoints = computed(() => (example.value?.series || []).map((p) => ({ x: p.t, y: p.xp })))

// --- features / steps ---
const exampleTo = (tab) =>
  example.value ? { name: 'playerDetail', params: { username: example.value.username }, query: tab ? { tab } : {} } : { path: '/discover' }
const svg = (d) => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`
// The three main features live in HomePreview; these are the rest, in a compact list.
const tools = computed(() => [
  { key: 'wrapped', title: 'OSRS Wrapped', text: 'Your year in review: XP, 99s, biggest day and player type, ready to share.', to: { name: 'wrappedLanding' }, icon: svg('<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z" />') },
  { key: 'follow', title: 'Follow and celebrate', text: 'See friends level up and send a 🎉.', to: { path: '/discover' }, icon: svg('<path d="M12 21s-7-4.4-9.3-9A5.2 5.2 0 0 1 12 6.6 5.2 5.2 0 0 1 21.3 12C19 16.6 12 21 12 21z" />') },
  { key: 'campfires', title: 'Campfires', text: 'Every skill has a fire that burns with the XP it gets.', to: { name: 'campfires' }, icon: svg('<path d="M12 3c1 3 4 4.6 4 8a4 4 0 0 1-8 0c0-1.6.8-2.4 1.6-3.4C10.4 6.6 11.6 5.4 12 3z" /><path d="M5 21h14" />') },
  { key: 'twin', title: 'Account Twin', text: 'Find whose XP curve matches yours.', to: { name: 'twin' }, icon: svg('<circle cx="9" cy="9" r="5" /><circle cx="15" cy="15" r="5" />') },
  { key: 'compare', title: 'Compare Players', text: 'Side by side, skill by skill.', to: { path: '/compare' }, icon: svg('<path d="M4 8h14M14 4l4 4-4 4M20 16H6M10 12l-4 4 4 4" />') },
  { key: 'discover', title: 'Player Discovery', text: 'Leaderboards and recent activity.', to: { path: '/discover' }, icon: svg('<circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" />') },
  { key: 'tracker', title: 'Quest & Diary Tracker', text: 'Tick off what you have done; plans skip it.', to: { name: 'quests' }, icon: svg('<path d="M9 6h11M9 12h11M9 18h11" /><path d="M3.5 6l1.2 1.2L7 4.8M3.5 12l1.2 1.2L7 10.8M3.5 18l1.2 1.2L7 16.8" />') },
  { key: 'calculators', title: 'Skill Calculators', text: 'XP, time and gp for every skill.', to: { path: '/calculators' }, icon: svg('<rect x="5" y="3" width="14" height="18" rx="2" /><path d="M8 7h8M8 11h2M12 11h2M8 15h2M12 15h2" />') },
  { key: 'methods', title: 'Training Methods', text: 'XP per hour and gp per hour for every skill.', to: { name: 'methods' }, icon: svg('<path d="M3 17l5-5 4 4 8-9" /><path d="M15 7h5v5" />') },
  { key: 'guides', title: 'Training Maps', text: 'Where to train each skill, on the real map.', to: { name: 'guides' }, icon: svg('<path d="M9 4L3 6.5v13L9 17l6 2.5 6-2.5v-13L15 6.5z" /><path d="M9 4v13M15 6.5v13" />') },
  { key: 'history', title: 'Historical XP', text: 'Imported Wise Old Man history.', to: exampleTo('history'), icon: svg('<circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" />') },
  { key: 'bingo', title: 'Bingo Maker', text: 'Build an OSRS bingo board in a minute.', to: { name: 'osrsBingo' }, icon: svg('<rect x="3" y="3" width="18" height="18" rx="2" /><path d="M9 3v18M15 3v18M3 9h18M3 15h18" />') },
])
const accountBenefits = [
  { title: 'Plans and goals that stay.', text: 'Save them once and they follow you to any device.' },
  { title: 'Follow players.', text: 'Get told when a friend hits a new 99, and see their week.' },
  { title: 'Join or start a clan.', text: 'Run races and bingo with live boards.' },
  { title: 'A dashboard for what is next.', text: 'Built from your own levels, plan and quests.' },
  { title: 'Your own profile.', text: 'Claim your RuneScape name to make it yours.' },
]
const steps = [
  { title: 'Enter your RSN', text: 'Search for your OSRS character.' },
  { title: 'Tracked automatically', text: 'Snapshots every hour (daily when inactive), plus imported history.' },
  { title: 'Explore and plan', text: 'Charts, milestones, and a plan for your next goal.' },
]

// --- tracking: a new name goes straight to its profile, where the history fills in as it arrives ---
async function submitAdd() {
  const username = newUsername.value.trim()
  if (!username) return
  adding.value = true
  track('player_search', { player: username, source: 'home', username_length: username.length })
  try {
    await store.addPlayer(username)
    // A 201 from the API means this name was not tracked on the site before.
    track('player_added', { source: 'home', is_new_player: true, player: username, player_name: username })
    showToast(`Now tracking ${username}, checking Wise Old Man for history in the background.`)
    newUsername.value = ''
    const added = store.players.find((x) => x.username.toLowerCase() === username.toLowerCase())
    visited({ username: added?.username || username, displayName: added?.displayName || username })
    router.push({ name: 'playerDetail', params: { username: added?.username || username } })
  } catch (err) {
    if (err instanceof ApiError && err.status === 409) {
      // Already tracked, the useful thing is to open their profile.
      track('player_search_result', { source: 'home', result: 'already_tracked' })
      showToast(`${username} is already being tracked, opening their profile.`)
      await store.loadPlayer(username).catch(() => {})
      const known = store.players.find((x) => x.username.toLowerCase() === username.toLowerCase())
      if (known) visited(known)
      router.push({ name: 'playerDetail', params: { username } })
    } else {
      track('player_search_result', { source: 'home', result: 'error', status: err instanceof ApiError ? err.status : 0 })
      showToast(err instanceof ApiError ? err.message : 'Could not add that player.')
    }
  } finally {
    adding.value = false
  }
}

function focusSearch() {
  track('home_final_cta')
  window.scrollTo({ top: 0, behavior: 'smooth' })
  setTimeout(() => searchInput.value?.focus({ preventScroll: true }), 350)
}

// Announce a finished Wise Old Man import once, if this page is open when it lands.
watch(
  () => store.players.map((p) => ({ id: p.id, status: p.womImportStatus, count: p.womImportedCount, name: p.displayName })),
  (current, previous) => {
    if (!previous) return
    for (const player of current) {
      const before = previous.find((p) => p.id === player.id)
      const wasImporting = before && (before.status === 'pending' || before.status === 'running')
      if (!wasImporting || player.status !== 'done') continue
      showToast(
        player.count > 0
          ? `Finished importing ${player.count.toLocaleString('en-US')} historical snapshots for ${player.name}.`
          : `${player.name} is all set, no extra history found on Wise Old Man.`,
      )
    }
  },
)

// Focusing the empty box lists the last few players you opened (see RecentPlayers).
const searchFocused = ref(false)
function openRecent(o) {
  track('search_suggestion_selected', { source: 'home_recent' })
  adoptFirst(o)
  router.push(profileLocation(o))
}

// Typeahead: partial, case-insensitive matches among already-tracked players.
const suggestions = ref([])
let suggestTimer = null
let typedTracked = false
watch(newUsername, (q) => {
  clearTimeout(suggestTimer)
  const term = (q || '').trim()
  if (term && !typedTracked) {
    typedTracked = true
    track('search_started', { source: 'home' })
  }
  if (term.length < 2) {
    suggestions.value = []
    return
  }
  suggestTimer = setTimeout(async () => {
    try {
      const rows = await playersApi.search(term, { both: true })
      if ((newUsername.value || '').trim() === term) {
        suggestions.value = rows
        if (rows.length) track('search_suggestions_shown', { source: 'home', count: rows.length })
      }
    } catch {
      suggestions.value = []
    }
  }, 250)
})

</script>
