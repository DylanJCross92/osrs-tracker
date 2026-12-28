<template>
  <div class="clan clans-hub cn">
    <!-- A title, the numbers for the whole site, and the two things you can do -->
    <section class="gxh-hero cn-hero">
      <div class="cn-hero-text">
        <p class="gxh-eyebrow">OSRS clans and competitions</p>
        <h1>Clans</h1>
        <p class="gxh-tag">Find a clan, see who leads this week and what is live.</p>
      </div>
      <dl v-if="totals" class="cn-stats">
        <div v-for="t in stats" :key="t.key" class="cn-stat">
          <span class="cn-stat-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path :d="t.icon" /></svg></span>
          <dt>{{ t.label }}<i v-if="t.live" class="cn-live on" aria-hidden="true" /></dt>
          <dd>{{ t.text }}</dd>
        </div>
      </dl>
      <dl v-else-if="loading" class="cn-stats dash-sk" aria-hidden="true">
        <div v-for="l in ['Clans', 'Players', 'Live competitions', 'XP this week']" :key="l" class="cn-stat"><span class="cn-stat-ico sk" /><dt>{{ l }}</dt><dd class="sk">0,000</dd></div>
      </dl>
      <div class="cn-cta">
        <button class="btn btn-primary" type="button" @click="startClan">Start a clan</button>
        <button class="btn btn-ghost" type="button" @click="toRace">{{ inRace ? 'See this week\'s race' : 'Join this week\'s race' }}</button>
      </div>
    </section>

    <PageSkeleton v-if="loading" kind="clans-hub" />

    <template v-else>
      <!-- Who is ahead: the clans gaining the most this week, and the competitions running -->
      <ClanLeaders :clans="directory" :live="explore.live" :loading="exploreLoading" @start="startClan" />

      <!-- The official TickGains race comes first: it is the one thing everybody can join -->
      <ClanWeekly v-if="weekly" :weekly="weekly" @joined="reload(true)" />

      <!-- Every clan -->
      <section class="cn-dir" aria-labelledby="cn-dir-h">
        <header class="cn-dir-head">
          <div>
            <h2 id="cn-dir-h" class="sec-title">All clans</h2>
            <p v-if="directory.length" class="cn-dir-sub">{{ directory.length }} {{ directory.length === 1 ? 'clan' : 'clans' }}, each with its own competitions</p>
          </div>
          <div v-if="directory.length" class="cn-tools">
            <input v-model.trim="query" class="clans-search" type="search" placeholder="Find a clan" aria-label="Find a clan" autocomplete="off" data-1p-ignore />
            <div class="clans-sort" role="group" aria-label="Sort clans">
              <button v-for="o in SORTS" :key="o.key" type="button" class="clans-sort-btn" :class="{ on: sort === o.key }" :aria-pressed="sort === o.key" @click="sort = o.key">{{ o.label }}</button>
            </div>
          </div>
        </header>

        <div v-if="directory.length" class="ccd-filters" role="group" aria-label="Filter clans">
          <button type="button" class="cx-chip" :class="{ on: recruiting }" :aria-pressed="recruiting" @click="recruiting = !recruiting">Taking members</button>
          <button type="button" class="cx-chip" :class="{ on: racing }" :aria-pressed="racing" @click="racing = !racing">Competition on</button>
        </div>

        <div v-if="!directory.length" class="cn-empty">
          <p><b>No player clans yet.</b> Start the first one and it shows up here for everyone, with its own competitions.</p>
          <button class="btn btn-primary" type="button" @click="startClan">Start a clan</button>
        </div>
        <p v-else-if="!shown.length" class="dash-empty">No clan matches that.</p>
        <ul v-else class="ccd-grid">
          <li v-for="c in shown" :key="c.slug"><ClanCard :clan="c" /></li>
        </ul>
      </section>

      <!-- Competitions: everything that is running, coming up or finished -->
      <ClanExplore :mine="mine" :weekly="weekly" :racer="racer ? racer.username.toLowerCase() : ''" :logged-in="loggedIn" :lists="explore" :loading="exploreLoading" @start="startClan" />

      <!-- What a clan is: three plain steps -->
      <section class="cn-how" aria-labelledby="cn-how-h">
        <h2 id="cn-how-h" class="sec-title">How clans work</h2>
        <ol>
          <li><b>Start a clan</b><span>Sign in, name it and send the invite link, or <RouterLink :to="{ name: 'clanImport' }">bring your whole clan over from Wise Old Man</RouterLink> in one go. Anyone can ask to join with their RuneScape name, and you approve each request.</span></li>
          <li><b>Run a competition</b><span>Pick a skill or overall XP and a start and end date. Everyone's gain is measured from the start, and anyone who joins late keeps the XP TickGains saw them gain since.</span></li>
          <li><b>See who wins</b><span>A live leaderboard while it runs, and a result when it ends. Connect a Discord channel to have it posted for you. At the end of the year, <RouterLink :to="{ name: 'clanWrappedLanding' }">see your clan's year in review</RouterLink>.</span></li>
        </ol>
      </section>
    </template>

    <ClanCreateModal v-if="createOpen" :import-first="importFirst" @close="createOpen = false" />
  </div>
</template>

<script setup>
import '@/assets/css/clans.css'
import '@/assets/css/clans+items.css'
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PageSkeleton from '@/components/PageSkeleton.vue'
import ClanCard from '@/components/clans/ClanCard.vue'
import ClanLeaders from '@/components/clans/ClanLeaders.vue'
import ClanExplore from '@/components/clans/ClanExplore.vue'
import ClanWeekly from '@/components/clans/ClanWeekly.vue'
import ClanCreateModal from '@/components/clans/ClanCreateModal.vue'
import { clansApi, competitionsApi } from '@/api/clans'
import { useAuth, waitForAuth } from '@/composables/useAuth'
import { askSignIn } from '@/composables/useSignInPrompt'
import { useCountUp } from '@/composables/useCountUp'
import { useTrackerPlayer } from '@/composables/useTrackerPlayer'
import { track } from '@/utils/analytics'
import { formatXp } from '@/utils/osrsSkills'
import { setPageMeta } from '@/utils/pageMeta'

setPageMeta({ title: 'Clans', description: 'OSRS clans on TickGains: XP competitions, weekly leaders and who is on top. Start a clan and invite your friends.', path: '/clans' })

const { loggedIn } = useAuth()
const route = useRoute()
const router = useRouter()
const createOpen = ref(false)
// The window opens on Import from Wise Old Man when it was asked for that way (the import page's button).
const importFirst = ref(false)
// Starting a clan needs an account: signed out, sign in first and come back to this window.
function startClan(importing = false) {
  importFirst.value = importing === true
  if (loggedIn.value) createOpen.value = true
  else {
    // Say why before asking: a clan belongs to an account.
    askSignIn({
      title: importFirst.value ? 'Log in to import your clan' : 'Log in to start a clan',
      text: importFirst.value ? 'Your clan is kept on your TickGains account, with you as its owner, so you need to be logged in to bring it over.' : 'A clan is kept on your TickGains account, with you as its owner, so you need to be logged in to start one. It is free.',
      points: ['Run competitions and bingo for your clan', 'Approve who joins and make moderators', 'Post updates to your clan\'s Discord'],
      next: importFirst.value ? '/clans?import=1' : '/clans?new=1',
    })
    track('clan_start_needs_account', { import: importFirst.value })
  }
}
const data = ref(null)
const weekly = ref(null)
const mine = ref([])
const loading = ref(true)
// Competitions across every clan, loaded once for the leaders at the top and the Competitions list further down.
const explore = ref({ live: [], upcoming: [], completed: [] })
const exploreLoading = ref(true)
const totals = computed(() => data.value?.totals || null)
// The four numbers at the top count up when they arrive.
const clansN = useCountUp(() => totals.value?.clans)
const playersN = useCountUp(() => totals.value?.members)
// Running bingos count as live competitions too.
const liveBingos = computed(() => explore.value.live.filter((c) => c.isBingo).length)
const liveTotal = computed(() => (totals.value ? (totals.value.runningCompetitions || 0) + liveBingos.value : undefined))
const liveN = useCountUp(() => liveTotal.value)
const xpN = useCountUp(() => totals.value?.weekGain, { duration: 1200 })
const ICONS = {
  clans: 'M12 3l8 3v6c0 4.5-3.2 8-8 9-4.8-1-8-4.5-8-9V6l8-3z',
  players: 'M16 19v-1a4 4 0 00-4-4H8a4 4 0 00-4 4v1M10 11a3.5 3.5 0 100-7 3.5 3.5 0 000 7M20 19v-1a3.5 3.5 0 00-2.5-3.3M15.5 4.2a3.5 3.5 0 010 6.6',
  live: 'M13 2L4 14h7l-1 8 9-12h-7l1-8z',
  xp: 'M3 17l6-6 4 4 8-8M15 7h6v6',
}
const stats = computed(() => [
  { key: 'clans', label: 'Clans', text: clansN.value.toLocaleString(), icon: ICONS.clans },
  { key: 'players', label: 'Players', text: playersN.value.toLocaleString(), icon: ICONS.players },
  { key: 'live', label: 'Live competitions', text: liveN.value.toLocaleString(), icon: ICONS.live, live: (liveTotal.value || 0) > 0 },
  { key: 'xp', label: 'XP this week', text: formatXp(xpN.value), icon: ICONS.xp },
])

// The player loaded on this page (the visitor's own, once they have said who they are) is already racing: the button then says to look, not to join.
const { player: racer } = useTrackerPlayer()
const inRace = computed(() => Boolean(racer.value && (weekly.value?.members || []).includes(racer.value.username.toLowerCase())))

// The hero's first button scrolls to the race panel (which is also where the join box is).
function toRace() {
  document.getElementById('race')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const SORTS = [
  { key: 'active', label: 'Most active' },
  { key: 'members', label: 'Biggest' },
  { key: 'new', label: 'Newest' },
]
const sort = ref('active')
const query = ref('')
const recruiting = ref(false)
const racing = ref(false)

onMounted(async () => {
  // /clans?new=1 (and the old /clans/new address) opens the Start a clan window.
  if (route.query.new || route.query.import) {
    const importing = !!route.query.import
    await waitForAuth()
    router.replace({ name: 'clans' })
    startClan(importing)
  }
  const found = competitionsApi.explore().then((f) => (explore.value = { live: f.live || [], upcoming: f.upcoming || [], completed: f.completed || [] })).catch(() => {})
  await reload()
  loading.value = false
  await found
  exploreLoading.value = false
})

// The directory, the weekly race and your own clans. Run again after joining the race, so the board and the member counts are current.
async function reload(fresh = false) {
  const [list, own, race] = await Promise.allSettled([clansApi.list(fresh), loggedIn.value ? clansApi.mine() : Promise.resolve({ clans: [] }), clansApi.weekly(fresh)])
  data.value = list.status === 'fulfilled' ? list.value : data.value
  mine.value = own.status === 'fulfilled' ? own.value.clans : mine.value
  weekly.value = race.status === 'fulfilled' ? race.value.weekly : weekly.value
}

// Every clan, with your own marked as yours.
const everyClan = computed(() => {
  const mineBySlug = new Map(mine.value.map((c) => [c.slug, c]))
  const list = (data.value?.clans || []).map((c) => (mineBySlug.has(c.slug) ? mineBySlug.get(c.slug) : c))
  const listed = new Set(list.map((c) => c.slug))
  return [...list, ...mine.value.filter((c) => !listed.has(c.slug))]
})
// The weekly race has its own place at the top, so it is not listed again here.
const directory = computed(() => everyClan.value.filter((c) => !c.official))
const shown = computed(() => {
  const q = query.value.toLowerCase()
  const list = directory.value.filter(
    (c) => (!q || c.name.toLowerCase().includes(q) || c.description.toLowerCase().includes(q)) && (!recruiting.value || c.acceptingRequests) && (!racing.value || c.competitions.some((x) => x.status === 'running')),
  )
  // The server sends them most active first; the other orders are applied here.
  if (sort.value === 'members') return [...list].sort((a, b) => b.memberCount - a.memberCount || b.weekGain - a.weekGain)
  if (sort.value === 'new') return [...list].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
  return list
})
</script>
