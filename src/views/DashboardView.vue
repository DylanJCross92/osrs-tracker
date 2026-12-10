<template>
  <div class="dash">
    <!-- Until the page knows whose it is: the same layout as skeletons, so nothing jumps when it fills in -->
    <template v-if="booting">
      <DashSkeleton kind="head" />
      <div class="dash-grid">
        <div class="dash-main">
          <DashSkeleton kind="week" />
          <DashSkeleton kind="clans" />
          <DashSkeleton kind="plans" />
          <DashSkeleton kind="next" />
        </div>
        <aside class="dash-side">
          <DashSkeleton kind="following" />
          <DashSkeleton kind="milestones" />
          <DashSkeleton kind="goals" />
        </aside>
      </div>
    </template>

    <!-- Signed up but no profile yet: a page that points at the one thing to do -->
    <DashWelcome v-else-if="!current" />

    <template v-else>
      <DashHead :current="current" :player="player" :has-profiles="!!profiles.length" :me="!!me" :refreshing="refreshing" :synced="synced" @refresh="refresh">
        <!-- December and January: the year in review, beside the overall numbers -->
        <template #after-stats>
          <DashWrapped v-if="profiles.length && current" :username="current.username" :display-name="current.displayName" />
        </template>
      </DashHead>

      <!-- Claims still waiting for their code, with the code and a ping -->
      <DashOpenClaims />

      <!-- Just claimed: the first recap and three things that make the site work for you (goal, alerts, Discord) -->
      <DashGetStarted v-if="profiles.length && current && player" :username="current.username" :display-name="current.displayName" :recap="recap" :has-goal="!!(shownGoals.length || goalPlan || plans.length)" />

      <!-- A player nobody owns yet: what claiming gives, and the way to do it -->
      <ClaimTeaser v-if="!profiles.length && current" :username="current.username" :display-name="current.displayName" variant="card" />

      <div class="dash-grid">
        <div class="dash-main">
          <!-- Your week -->
          <template v-if="current">
            <DashSince v-if="player && sinceAt" :since="sinceAt" :tracked="tracked" :latest="player.latest" :records="records" :timeline="profileData?.timeline || []" />
            <p v-if="!player" class="card dash-note">{{ current.displayName }} is not being tracked yet. Open the profile to start tracking.</p>
            <OverviewWeek v-else-if="weekDays.length" :days="weekDays" :streak-info="streak" :month-gain="monthGain" :usual="usual" hide-challenge @day="(d) => (recapDay = d)">
              <template #facts><CampfireFact :username="current.username" :today-xp="weekDays[weekDays.length - 1].xp" /></template>
              <template #foot><DashPace :tracked="tracked" :latest="player.latest" /></template>
            </OverviewWeek>
            <DashSkeleton v-else-if="firstLoad" kind="week" />
            <DashWeekEmpty v-else :refreshing="refreshing" @refresh="refresh" />

          </template>


          <!-- Your clans -->
          <DashClans />

          <!-- Plans -->
          <section class="card dash-card is-compact" aria-labelledby="dash-plans-h">
            <header class="dash-card-head">
              <h2 id="dash-plans-h" class="sec-title">Your plans</h2>
              <div class="dash-head-end">
                <PlansPlayerFilter v-model="planFilter" :players="planPlayerList" :viewer="current?.displayName || ''" />
                <RouterLink class="dash-more" :to="{ name: 'planner' }">{{ shownPlans.length > planRows.length ? `All ${shownPlans.length} plans →` : 'All plans →' }}</RouterLink>
              </div>
            </header>
            <div v-if="!planRows.length" class="dash-empty dash-empty-row">
              <span>{{ allPlanRows.length ? 'No plans in progress.' : plans.length && current ? `No saved plans for ${current.displayName} yet.` : 'No saved plans yet.' }}</span>
              <RouterLink class="dash-more" :to="{ name: 'planner' }">New plan →</RouterLink>
              <RouterLink class="dash-more" :to="{ name: 'planGuides' }">Plan guides →</RouterLink>
            </div>
            <ul v-else class="dash-plans">
              <li v-for="r in planRows" :key="r.plan.id" class="dash-plan">
                <div class="dash-plan-top">
                  <RouterLink class="dash-plan-name" :to="{ name: 'planner', query: { plan: r.plan.id } }">{{ r.plan.name }}</RouterLink>
                  <span class="dash-plan-right">
                    <span v-if="r.badge" class="dash-badge" :class="`is-${r.badge.kind}`">{{ r.badge.text }}</span>
                    <span v-else-if="r.status.tracked && r.status.progress.complete" class="dash-badge is-ahead">Complete</span>
                    <b v-if="r.status.tracked" class="dash-plan-pct">{{ r.pctText }}</b>
                  </span>
                </div>
                <template v-if="r.status.tracked">
                  <div class="dash-bar is-thin" role="progressbar" :aria-valuenow="r.pct" aria-valuemin="0" aria-valuemax="100" :aria-label="`${r.plan.name} progress`"><i :style="{ width: r.pct + '%' }" /></div>
                  <p class="dash-plan-meta is-muted">
                    <span>{{ r.status.progress.completedGoals }} of {{ r.status.progress.goalCount }} goal{{ r.status.progress.goalCount === 1 ? '' : 's' }}</span>
                    <span v-if="r.status.next" class="dash-now"><img :src="skillIconSrc(r.status.next.skill)" alt="" width="14" height="14" />{{ r.status.next.skill }} {{ r.status.next.liveLevel }} to {{ r.status.next.targetLevel }}</span>
                    <span v-if="!r.status.progress.complete">about {{ formatHours(r.status.hoursLeft) }} to go</span>
                    <span v-if="r.finish">finish {{ r.finish }}</span>
                  </p>
                </template>
                <p v-else class="dash-plan-meta is-muted">
                  <span>{{ r.plan.goals.length }} goal{{ r.plan.goals.length === 1 ? '' : 's' }}</span>
                  <span>{{ formatHours(r.status.summary.totalHours) }}</span>
                  <span v-if="!r.looking">{{ r.plan.player?.rsn ? `${r.plan.player.rsn} is not tracked yet` : 'Open it and enter a username to start tracking' }}</span>
                </p>
              </li>
            </ul>
          </section>

          <template v-if="current">
            <DashSkeleton v-if="firstLoad" kind="next" />
            <DashNext v-else :items="nextItems" />
          </template>

          <!-- The quest tracker and what to do next in it: in the wide column, so the sidebar stays short -->
          <TrackerLink place="dashboard" :pick="questPick" />
        </div>

        <aside class="dash-side">
          <FollowingStrip v-if="following.length" />
          <section v-else class="card dash-card">
            <h2 class="sec-title">Following</h2>
            <p class="dash-empty">Follow players to see their gains and milestones here. Open any profile and press Follow<template v-if="!loggedIn"> (it needs a free account: <RouterLink :to="{ name: 'signup', query: { next: '/' } }">create one</RouterLink> or <RouterLink :to="{ name: 'login', query: { next: '/' } }">log in</RouterLink>)</template>.</p>
            <RouterLink class="btn btn-ghost" :to="{ name: 'discover' }">Find players</RouterLink>
          </section>
          <DashWatchlist />
          <DashSkeleton v-if="current && firstLoad" kind="milestones" />
          <DashMilestones v-else-if="current" :events="milestones" @share="(e) => (shareMoment = e)" :to="{ name: 'playerDetail', params: { username: current.username }, query: { tab: 'achievements' } }" />
          <!-- Goals -->
          <DashSkeleton v-if="current && firstLoad" kind="goals" />
          <!-- Goals come from a plan shown on a claimed profile: for anyone else the card is there, locked, saying what unlocks it -->
          <section v-else-if="current && profiles.length" class="card dash-card" aria-labelledby="dash-goals-h">
            <header class="dash-card-head">
              <h2 id="dash-goals-h" class="sec-title">Goals</h2>
              <RouterLink v-if="shownGoals.length" class="dash-more" :to="{ name: 'playerDetail', params: { username: current.username }, query: { tab: 'goals' } }">All goals →</RouterLink>
              <RouterLink v-else class="dash-more" :to="{ name: 'planner', query: { u: current.username } }">Plan a goal →</RouterLink>
            </header>
            <p v-if="goalPlan" class="dash-goal-plan"><b>{{ goalPlan.name }}</b> · {{ goalPlan.percent }}% · {{ goalPlan.reached }} of {{ goalPlan.count }} reached</p>
            <p v-if="!shownGoals.length" class="dash-empty">No goal yet. In the planner, open your plan's Plan settings and turn on Show this plan on my profile, and its progress shows up here.</p>
            <ul v-else class="dash-goals">
              <li v-for="g in shownGoals" :key="g.id" class="dash-goal" :class="{ 'is-done': g.reached }">
                <img :src="skillIconSrc(g.skill)" alt="" width="26" height="26" />
                <div class="dash-goal-main">
                  <div class="dash-goal-top">
                    <b>{{ g.title }}</b>
                    <span v-if="g.pinned" class="dash-pin" title="Pinned goal">Pinned</span>
                    <span class="dash-goal-pct">{{ g.reached ? 'Done' : `${g.percent}%` }}</span>
                  </div>
                  <div class="dash-bar" role="progressbar" :aria-valuenow="g.percent" aria-valuemin="0" aria-valuemax="100" :aria-label="`${g.title} progress`"><i :style="{ width: Math.min(g.percent, 100) + '%' }" /></div>
                  <small v-if="!g.reached">{{ formatXp(g.remainingXp) }} XP to go</small>
                  <small v-else>Reached{{ g.reachedAt ? ` ${formatRelative(g.reachedAt)}` : '' }}</small>
                </div>
              </li>
            </ul>
          </section>
          <ClaimTeaser v-else-if="current" class="card dash-card" :username="current.username" :display-name="current.displayName" variant="goals" />
        </aside>
      </div>
    </template>

    <MilestoneShareModal v-if="shareMoment && current" :username="current.username" :display-name="current.displayName" :items="[{ type: shareMoment.type, skill: shareMoment.skill, value: shareMoment.value, occurredAt: shareMoment.at }]" mine @close="shareMoment = null" />

    <!-- The same day recap as on the profile. -->
    <DayRecapModal v-if="recapDay && current" :day="recapDay" :days="weekDays" :username="current.username" :display-name="current.displayName" @close="recapDay = null" @records="goRecords" />
  </div>
</template>

<script setup>
import '@/assets/css/shared-dashboard+planner+2more.css'
import '@/assets/css/shared-dashboard+planner+4more.css'
import '@/assets/css/dashboard+player-detail.css'
import '@/assets/css/dashboard+home.css'
import '@/assets/css/dashboard.css'
import '@/assets/css/dashboard+planner.css'
import '@/assets/css/dashboard+items+wrapped-landing.css'
import '@/assets/css/admin-claims+dashboard+player-detail.css'
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import CampfireFact from '@/components/campfires/CampfireFact.vue'
import DashClans from '@/components/dashboard/DashClans.vue'
import DashGetStarted from '@/components/dashboard/DashGetStarted.vue'
import DashOpenClaims from '@/components/dashboard/DashOpenClaims.vue'
import FollowingStrip from '@/components/home/FollowingStrip.vue'
import TrackerLink from '@/components/planner/TrackerLink.vue'
import ClaimTeaser from '@/components/dashboard/ClaimTeaser.vue'
import DashHead from '@/components/dashboard/DashHead.vue'
import DashWatchlist from '@/components/dashboard/DashWatchlist.vue'
import DashWelcome from '@/components/dashboard/DashWelcome.vue'
import DashWeekEmpty from '@/components/dashboard/DashWeekEmpty.vue'
import DashMilestones from '@/components/dashboard/DashMilestones.vue'
import MilestoneShareModal from '@/components/profile/MilestoneShareModal.vue'
import PlansPlayerFilter from '@/components/planner/PlansPlayerFilter.vue'
import { planPlayers, plansFor } from '@/utils/planScope'
import DashSkeleton from '@/components/dashboard/DashSkeleton.vue'
import DashPace from '@/components/dashboard/DashPace.vue'
import DashSince from '@/components/dashboard/DashSince.vue'
import DashNext from '@/components/dashboard/DashNext.vue'
import DayRecapModal from '@/components/profile/DayRecapModal.vue'
import OverviewWeek from '@/components/profile/OverviewWeek.vue'
import { goalsApi } from '@/api/goals'
import { playersApi } from '@/api/players'
import { recordsApi } from '@/api/records'
import { useAuth } from '@/composables/useAuth'
import { useFollowing } from '@/composables/useFollowing'
import { useToast } from '@/composables/useToast'
import { useRequirements } from '@/composables/useRequirements'
import { useAccountType } from '@/composables/useAccountType'
import { useRivals } from '@/composables/useRivals'
import { usePlayersStore } from '@/stores/players'
import { SYNCED_EVENT } from '@/utils/accountData'
import { dailyXp, trackedSnapshots } from '@/utils/compare'
import { dashboardGoals, finishDays, finishedLongAgo, planBadge, planPctText, planStatus, recentMilestones, whatsNext } from '@/utils/dashboard'
import { formatXp, skillIconSrc } from '@/utils/osrsSkills'
import { setPageMeta } from '@/utils/pageMeta'
import { formatHours } from '@/utils/planner'
import { listSavedPlans } from '@/utils/plannerTools'
import { firstRecap } from '@/utils/firstRecap'
import { trackerPick } from '@/utils/trackerPick'
import { formatRelative } from '@/utils/time'
import DashWrapped from '@/components/dashboard/DashWrapped.vue'
import { paceRates, paceSpanDays, weekDaysFrom } from '@/utils/weekDays'
import { usualByNow } from '@/utils/usualPace'
import { noteVisit } from '@/utils/sinceVisit'
import { useHourNow } from '@/composables/useHourNow'

setPageMeta({ title: 'Your dashboard', description: 'Your week, goals and plans on TickGains.', path: '/' })

const router = useRouter()
const store = usePlayersStore()
const { profiles, profilesReady, loggedIn } = useAuth()
const { me, clearMe } = useRivals()
const { following } = useFollowing()
const { confirmations, respect, setCharacter } = useRequirements()
const { members, build } = useAccountType()

const sameName = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase()
// Only the players this page shows are read, not the whole list: the account's profiles (or the name saved as "me") and the players of the plans.
const tracks = (name) => store.players.some((p) => sameName(p.username, name))
const tried = ref(new Set())
async function need(name) {
  const key = String(name || '').toLowerCase()
  if (!key || tried.value.has(key)) return
  if (!tracks(name)) await store.loadPlayer(name).catch(() => {})
  tried.value = new Set(tried.value).add(key)
}
const mineNames = computed(() => (profiles.value.length ? profiles.value.map((p) => p.username) : me.value ? [me.value] : []))
watch([profilesReady, mineNames], () => profilesReady.value && mineNames.value.forEach(need), { immediate: true })
// Ready once each of those names has been looked for (found or not), so the welcome page never flashes up while they are on their way.
const booting = computed(() => !profilesReady.value || mineNames.value.some((n) => !tracks(n) && !tried.value.has(n.toLowerCase())))

// The profile this page is about: one the account owns, or failing that the name saved as "me".
const choices = computed(() => {
  if (profiles.value.length) return profiles.value
  const mine = store.players.find((p) => sameName(p.username, me.value))
  return mine ? [{ username: mine.username, displayName: mine.displayName }] : []
})
// The profile in view is the one selected in the account menu, which stays selected on every page.
const current = computed(() => choices.value.find((c) => sameName(c.username, me.value)) || choices.value[0] || null)
const player = computed(() => (current.value ? store.players.find((p) => sameName(p.username, current.value.username)) || null : null))
// The quests and gear counted are the dashboard player's own: each character keeps a list of their own.
watch(() => player.value?.displayName, (n) => n && setCharacter(n), { immediate: true })

// When the visit this one is compared with began, for "Since you were last here". Noted once per player per page load.
const sinceAt = ref(null)
const noted = new Set()
watch(
  () => current.value?.username,
  (name) => {
    if (!name || noted.has(name.toLowerCase())) return
    noted.add(name.toLowerCase())
    sinceAt.value = noteVisit(name)
  },
  { immediate: true },
)

// This profile's history, streak and goals.
const snaps = ref([])
const streak = ref(null)
const goals = ref([])
// The plan shown on the profile as its goal, if any ({ name, percent, reached, count }).
const goalPlan = ref(null)
// The achievements, timeline and congratulations from the profile, and its records.
const profileData = ref(null)
const records = ref([])
const loadingMine = ref(false)
// True only until the first load for this profile finishes; later refreshes keep showing what is already there.
const firstLoad = computed(() => loadingMine.value && !snaps.value.length && !profileData.value)
let stamp = 0
async function loadMine() {
  const p = player.value
  const id = ++stamp
  if (!p) {
    snaps.value = []
    streak.value = null
    goals.value = []
    goalPlan.value = null
    profileData.value = null
    records.value = []
    return
  }
  loadingMine.value = true
  const [s, pr, g, rec] = await Promise.allSettled([playersApi.snapshots(p.id), playersApi.profile(p.id), goalsApi.list(p.username), recordsApi.get(p.username)])
  if (id !== stamp) return
  snaps.value = s.status === 'fulfilled' ? s.value : []
  profileData.value = pr.status === 'fulfilled' ? pr.value : null
  streak.value = profileData.value?.streak || null
  goals.value = g.status === 'fulfilled' ? g.value.goals : []
  goalPlan.value = g.status === 'fulfilled' ? g.value.plan : null
  records.value = rec.status === 'fulfilled' ? rec.value.records : []
  loadingMine.value = false
}
watch(() => [player.value?.id, player.value?.latest?.capturedAt], loadMine, { immediate: true })

const tracked = computed(() => trackedSnapshots(player.value, snaps.value))
const weekDays = computed(() => weekDaysFrom(tracked.value))
const hourNow = useHourNow()
const usual = computed(() => usualByNow(tracked.value, hourNow.value))
const monthGain = computed(() => dailyXp(tracked.value, 30).reduce((sum, d) => sum + d.xp, 0))
const shownGoals = computed(() => dashboardGoals(goals.value, 4))
const recap = computed(() => firstRecap({ latest: player.value?.latest, days: weekDays.value }))
const nextItems = computed(() => whatsNext({ latest: player.value?.latest, achievements: profileData.value?.achievements || [], days: weekDays.value, spanDays: paceSpanDays(tracked.value) ?? undefined, pace: paceRates(tracked.value) }))
const shareMoment = ref(null)
const milestones = computed(() => recentMilestones({ timeline: profileData.value?.timeline || [], celebrations: profileData.value?.celebrations || [], days: weekDays.value, records: records.value }))

// Pulls this profile's latest hiscores, then reloads the week and goals built from them.
const { showToast } = useToast()
const refreshing = ref(false)
const synced = ref(false)
let syncedTimer = 0
async function refresh() {
  const p = player.value
  if (!p || refreshing.value) return
  refreshing.value = true
  synced.value = false
  try {
    await store.refreshPlayer(p.id)
    await loadMine()
    synced.value = true
    clearTimeout(syncedTimer)
    syncedTimer = setTimeout(() => (synced.value = false), 2500)
  } catch {
    showToast('Could not refresh right now. Try again in a moment.')
  } finally {
    refreshing.value = false
  }
}
onBeforeUnmount(() => clearTimeout(syncedTimer))

// A day tapped in the week chart opens its recap; "See records" in the recap goes on to the profile's Records tab.
const recapDay = ref(null)
function goRecords() {
  recapDay.value = null
  if (current.value) router.push({ name: 'playerDetail', params: { username: current.value.username }, query: { tab: 'records' } })
}

// Saved plans (kept in this browser and in the account), each measured against the player's own stats.
const plans = ref(listSavedPlans())
const refreshPlans = () => (plans.value = listSavedPlans())
onMounted(() => window.addEventListener(SYNCED_EVENT, refreshPlans))
onBeforeUnmount(() => window.removeEventListener(SYNCED_EVENT, refreshPlans))

// Plans belong to the player they were made for: with a profile in view only its plans are listed (and counted), the same as in the planner, plus
// plans made for no player at all. With plans for several players a dropdown picks whose are listed.
const planFilter = ref('')
watch(() => current.value?.username, () => (planFilter.value = ''))
const planPlayerList = computed(() => planPlayers(plans.value, current.value?.displayName || ''))
const shownPlans = computed(() => plansFor(plans.value, planFilter.value, current.value?.displayName || ''))

const planNames = computed(() => [...new Set(plans.value.map((p) => p.player?.rsn).filter(Boolean))].slice(0, 20))
watch(planNames, (names) => names.forEach(need), { immediate: true })

const histories = reactive({})
const owner = (plan) => store.players.find((p) => sameName(p.username, plan.player?.rsn)) || null
watch(
  [shownPlans, () => store.players, snaps],
  () => {
    if (player.value && snaps.value.length) histories[player.value.id] = snaps.value
    // Pace needs each plan's player history; fetch it once per player (the first few) so plans can be ordered by finish.
    let fetched = 0
    for (const plan of shownPlans.value) {
      const p = owner(plan)
      if (!p || histories[p.id] || fetched >= 6) continue
      fetched++
      histories[p.id] = []
      playersApi.snapshots(p.id).then((rows) => (histories[p.id] = rows)).catch(() => {})
    }
  },
  { immediate: true },
)

const finishText = (projection) => {
  if (!projection || projection.status === 'none' || !projection.projected) return ''
  return projection.daysLeft > 365 * 5 ? 'more than 5 years away' : projection.projected.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}
// Every plan measured, then the three that finish soonest (finished plans last).
const allPlanRows = computed(() =>
  shownPlans.value.map((plan) => {
    const p = owner(plan)
    const status = planStatus(plan, { latest: p?.latest || null, history: p ? histories[p.id] : null, confirmations: confirmations.value, respect: respect.value })
    return {
      plan,
      status,
      badge: planBadge(status),
      pct: status.tracked ? (status.progress.complete ? 100 : Math.floor(status.progress.timePct * 100)) : 0,
      pctText: status.tracked ? (status.progress.complete ? '100%' : planPctText(status.progress.timePct)) : '',
      finish: status.tracked ? finishText(status.projection) : '',
      soon: finishDays(plan, status),
      latest: p?.latest || null,
      // Its player is still being read, so nothing is said yet about whether they are tracked.
      looking: !p && Boolean(plan.player?.rsn) && !tried.value.has(plan.player.rsn.toLowerCase()),
    }
  }),
)
// A plan finished more than two days ago stops being listed here (it stays on the planner page).
const planRows = computed(() => [...allPlanRows.value].filter((r) => !finishedLongAgo(r.status)).sort((a, b) => a.soon - b.soon).slice(0, 3))
// The next quest: one that helps the plan being worked on (the one finishing soonest), or else the best thing to do next.
const questPick = computed(() => trackerPick({ rows: [...allPlanRows.value].sort((a, b) => a.soon - b.soon), latest: player.value?.latest || null, confirmations: confirmations.value, respect: respect.value, members: members.value, build: build.value }))
</script>
