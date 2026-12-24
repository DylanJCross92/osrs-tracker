<template>
  <div class="clan clans-hub cn">
    <!-- A title, one line, the numbers for the whole site, and the two things you can do -->
    <section class="gxh-hero cn-hero">
      <div class="cn-hero-text">
        <p class="gxh-eyebrow">OSRS clans and competitions</p>
        <h1>Clans</h1>
        <p class="gxh-tag">Find a clan, see who leads this week and what is live.</p>
      </div>
      <div class="cn-hero-side">
      <dl v-if="totals" class="cld-totals">
        <div><dt>Clans</dt><dd>{{ totals.clans }}</dd></div>
        <div><dt>Players</dt><dd>{{ totals.members }}</dd></div>
        <div><dt>Live competitions</dt><dd>{{ totals.runningCompetitions }}</dd></div>
        <div><dt>XP this week</dt><dd>{{ formatXp(totals.weekGain) }}</dd></div>
      </dl>
      <div class="cn-cta">
        <button class="btn btn-primary" type="button" @click="startClan">Start a clan</button>
        <button class="btn btn-ghost" type="button" @click="toRace">{{ inRace ? 'See this week\'s race' : 'Join this week\'s race' }}</button>
      </div>
      </div>
    </section>

    <div v-if="loading" class="cn-loading" aria-busy="true" aria-label="Loading the clans">
      <ul class="ccd-grid"><li v-for="n in 6" :key="n" class="ccd ccd-sk"><span class="sk sk-w200">Clan name</span><span class="sk sk-w140">Stats</span></li></ul>
    </div>

    <template v-else>
      <!-- Who is ahead: the clans gaining the most this week, and the competitions running -->
      <ClanLeaders :clans="directory" :live="explore.live" :loading="exploreLoading" @start="startClan" />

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

      <!-- Competitions: the site's weekly race, then everything else that is running, coming up or finished -->
      <ClanWeekly v-if="weekly" :weekly="weekly" @joined="reload(true)" />
      <ClanExplore :mine="mine" :weekly="weekly" :racer="racer ? racer.username.toLowerCase() : ''" :logged-in="loggedIn" :lists="explore" :loading="exploreLoading" @start="startClan" />

      <!-- What a clan is: three plain steps -->
      <section class="cn-how" aria-labelledby="cn-how-h">
        <h2 id="cn-how-h" class="sec-title">How clans work</h2>
        <ol>
          <li><b>Start a clan</b><span>Sign in, name it and send the invite link, or bring your whole clan over from Wise Old Man in one go. Anyone can ask to join with their RuneScape name, and you approve each request.</span></li>
          <li><b>Run a competition</b><span>Pick a skill or overall XP and a start and end date. Everyone's gain is measured from the start, and anyone who joins late keeps the XP TickGains saw them gain since.</span></li>
          <li><b>See who wins</b><span>A live leaderboard while it runs, and a result when it ends. Connect a Discord channel to have it posted for you.</span></li>
        </ol>
      </section>
    </template>

    <ClanCreateModal v-if="createOpen" @close="createOpen = false" />
  </div>
</template>

<script setup>
import '@/assets/css/clans.css'
import '@/assets/css/clans+items.css'
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ClanCard from '@/components/clans/ClanCard.vue'
import ClanLeaders from '@/components/clans/ClanLeaders.vue'
import ClanExplore from '@/components/clans/ClanExplore.vue'
import ClanWeekly from '@/components/clans/ClanWeekly.vue'
import ClanCreateModal from '@/components/clans/ClanCreateModal.vue'
import { clansApi, competitionsApi } from '@/api/clans'
import { useAuth, waitForAuth } from '@/composables/useAuth'
import { useTrackerPlayer } from '@/composables/useTrackerPlayer'
import { formatXp } from '@/utils/osrsSkills'
import { setPageMeta } from '@/utils/pageMeta'

setPageMeta({ title: 'Clans', description: 'OSRS clans on TickGains: XP competitions, weekly leaders and who is on top. Start a clan and invite your friends.', path: '/clans' })

const { loggedIn } = useAuth()
const route = useRoute()
const router = useRouter()
const createOpen = ref(false)
// Starting a clan needs an account: signed out, sign in first and come back to this window.
function startClan() {
  if (loggedIn.value) createOpen.value = true
  else router.push({ name: 'login', query: { next: '/clans?new=1' } })
}
const data = ref(null)
const weekly = ref(null)
const mine = ref([])
const loading = ref(true)
// Competitions across every clan, loaded once for the leaders at the top and the Competitions list further down.
const explore = ref({ live: [], upcoming: [], completed: [] })
const exploreLoading = ref(true)
const totals = computed(() => data.value?.totals || null)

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
  if (route.query.new) {
    await waitForAuth()
    router.replace({ name: 'clans' })
    startClan()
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
