<template>
  <div class="disc">
    <!--
      The top of the page. Once the site knows who you are, the search (for everyone else) sits top right and the site's figures drop down beside
      your rank. Until then the figures are top right and the search runs the full width. (Changing who you are is the bar under the header, or the
      account menu.)
    -->
    <header class="dsc-top" :class="{ 'is-known': ownName }">
      <div class="dsc-title">
        <h1>Discover</h1>
        <p class="dsc-updated"><span class="disc-live-dot" /> Live<template v-if="data.generatedAt || hero?.generatedAt"> · updated {{ ago(data.generatedAt || hero.generatedAt) }}</template></p>
      </div>
      <DiscoverSearch ref="search" :players="players" :other="!!ownName" @pick="onPick" />
      <DiscoverRankCard
        v-if="ownName"
        :key="ownName"
        mine
        claimable
        :name="ownName"
        :players="players"
        :ready="!loading && !error"
        :period="period"
        :added="sameName(addedName, ownName)"
        :stamp="data.generatedAt || ''"
        @period="period = $event"
      />
      <!-- The site's two big numbers. The XP opens its breakdown for anyone; the player count opens the newest players for admins. -->
      <div class="dsc-figures">
        <component :is="isAdmin ? 'button' : 'div'" class="dsc-figure" :class="{ 'is-action': isAdmin }" :type="isAdmin ? 'button' : undefined" :aria-label="isAdmin ? 'Show the most recently tracked players' : undefined" @click="isAdmin && (recentOpen = true)">
          <b v-if="players.length || hero">{{ activePlayers.count.toLocaleString('en-US') }}<em> / {{ trackedTotal.toLocaleString('en-US') }}</em></b>
          <b v-else class="dsc-sk-text">0,000</b>
          <small>tracked players <span>active · {{ activePlayers.label }}</span></small>
        </component>
        <button type="button" class="dsc-figure is-action" aria-label="Show the XP gained on the site over the last 24 hours, 7 days and 30 days" @click="openXp">
          <b v-if="players.length || hero" class="stat-gain">+{{ formatXp(totalToday || totalWeek) }}</b>
          <b v-else class="dsc-sk-text">+000M</b>
          <small>XP gained <span><i>· </i>{{ totalToday ? '24 hours' : '7 days' }}</span></small>
        </button>
      </div>
    </header>

    <Teleport to="body">
      <AdminRecentPlayersModal v-if="recentOpen" @close="recentOpen = false" />
      <SiteXpModal v-if="xpOpen" :players="players" @close="xpOpen = false" />
    </Teleport>

    <DiscoverRankCard
      v-if="other"
      :key="other"
      :claimable="!ownName"
      :name="other"
      :players="players"
      :ready="!loading && !error"
      :period="period"
      :added="sameName(addedName, other)"
      :stamp="data.generatedAt || ''"
      @close="viewing = ''"
      @period="period = $event"
    />

    <nav ref="jump" class="dsc-jump" aria-label="Sections">
      <button v-for="s in SECTIONS" :key="s.id" type="button" :aria-current="onScreen === s.id ? 'true' : undefined" @click="goTo(s.id)">{{ s.label }}</button>
    </nav>

    <p v-if="error" class="dsc-problem" role="alert">{{ error }} <button type="button" class="btn btn-ghost" @click="retry">Try again</button></p>
    <DiscoverChampions v-else v-model:period="period" :players="players" :loading="loading" :top-gainer="data.topGainer || hero?.topGainer || null" :cheers="data.championCheers || {}" :day="data.championDay || 0" :me="ownName" @spot="search?.focus()" />
    <DiscoverNines v-if="!error" :list="data.recent99 || []" :loading="loading" />
    <DiscoverCampfires />
    <DiscoverWrapped :username="wrappedName" />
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

    <template v-if="!loading">
    <div class="dsc-two dsc-extra">
      <section class="card">
        <div class="disc-head"><h2 class="sec-title">Trending players</h2><span class="disc-updated">updated {{ ago(insights.computedAt) }}</span></div>
        <ol v-if="trendingList.length" class="disc-rank-list">
          <li v-for="(t, i) in trendingList" :key="t.id"><RouterLink :to="profileTo(t.username)">
            <span class="disc-rank" :class="`r${i + 1}`">{{ i + 1 }}</span>
            <span class="disc-board-main"><span class="disc-board-name">{{ t.displayName }}<PlayerBadge :label="t.badge" :claimed="t.claimed" /></span><small>{{ t.reason }}</small></span>
          </RouterLink></li>
        </ol>
        <p v-else class="empty-hint">Nothing is trending yet, players show up here with fresh gains or milestones.</p>
      </section>

      <section class="card disc-near">
        <div class="disc-head">
          <h2 class="sec-title">Closing in on a milestone</h2>
          <button v-if="nearAll.length > 5" class="btn-text" @click="nearOpen = !nearOpen">{{ nearOpen ? 'Show less' : `View all (${nearAll.length})` }}</button>
        </div>
        <ul v-if="nearList.length" class="disc-near-list">
          <li v-for="n in nearList" :key="n.id + n.milestone + n.skill">
            <RouterLink :to="profileTo(n.username)">
              <span class="disc-near-avatar" aria-hidden="true"><PlayerAvatar :name="n.username" /></span>
              <span class="disc-near-main">
                <span class="disc-near-top"><b>{{ n.displayName }}</b><span>{{ n.milestone }}<template v-if="n.skill"> · {{ n.skill }}</template></span></span>
                <span class="disc-bar gold"><span :style="{ width: `${n.progress}%` }" /></span>
                <small>{{ n.progress }}% · {{ n.remainingXp != null ? `${formatXp(n.remainingXp)} XP to go` : `${n.remainingLevels} levels to go` }}</small>
              </span>
            </RouterLink>
          </li>
        </ul>
        <p v-else class="empty-hint">Nobody is within reach of a milestone yet, as players level up, the closest ones show here.</p>
      </section>
    </div>

    <section class="card disc-spotlight-card">
        <div class="disc-head">
          <h2 class="sec-title">Player spotlight</h2>
          <span class="disc-updated">today and this week</span>
        </div>
        <div class="disc-spotlights">
          <RouterLink v-for="sp in spotlights" :key="sp.period" :to="profileTo(sp.p.username)" class="disc-spotlight">
            <span class="disc-spotlight-reason">{{ sp.label }}</span>
            <span class="disc-spotlight-name"><span class="cb-wrap"><span class="disc-spotlight-avatar" aria-hidden="true"><PlayerAvatar :name="sp.p.username" /></span><CombatBadge :level="sp.p.combatLevel || 0" size="sm" /></span>{{ sp.p.displayName }}<PlayerBadge :label="sp.p.badge" :claimed="sp.p.claimed" /></span>
            <span class="disc-spotlight-headline">
              +{{ sp.xp.toLocaleString('en-US') }} XP {{ sp.period === 'day' ? 'today' : 'this week' }}
            </span>
            <span class="disc-spotlight-stats">
              <span v-if="sp.topSkill"><small>Top skill</small><b>{{ sp.topSkill }} (+{{ formatXp(sp.topSkillXp) }})</b></span>
              <span><small>Overall</small><b>{{ sp.p.overallLevel?.toLocaleString('en-US') ?? '-' }}</b></span>
            </span>
          </RouterLink>
          <p v-if="!spotlights.length" class="empty-hint">Spotlights appear once someone has gained XP.</p>
        </div>
      </section>


    <!-- Explore by skill -->
    <section class="card disc-explore">
      <div class="disc-head"><h2 class="sec-title">Explore by skill</h2></div>
      <div class="disc-explore-controls">
        <label class="period-select"><span class="period-select-label">Skill</span>
          <select v-model="exSkill"><option v-for="s in SKILL_NAMES" :key="s" :value="s">{{ s }}</option></select>
        </label>
        <div class="range-tabs">
          <button v-for="p in periods" :key="p.key" :class="{ active: exPeriod === p.key }" @click="exPeriod = p.key">{{ p.label }}</button>
        </div>
        <label class="period-select"><span class="period-select-label">Sort</span>
          <select v-model="exSort">
            <option value="gained">XP gained</option>
            <option value="total">Total XP</option>
            <option value="milestone">Closest milestone</option>
            <option value="n99">Closest to 99</option>
          </select>
        </label>
      </div>
      <p v-if="!skillReady(exSkill)" class="empty-hint">Loading {{ exSkill }}…</p>
      <ol v-else-if="exRows.length" class="disc-board-list">
        <li v-for="(r, i) in exRows" :key="r.p.id + exSkill" :style="{ '--i': i }">
          <RouterLink :to="profileTo(r.p.username)">
            <span class="disc-rank" :class="`r${i + 1}`">{{ i + 1 }}</span>
            <span class="disc-board-main">
              <span class="disc-board-name"><span class="disc-board-avatar" aria-hidden="true"><PlayerAvatar :name="r.p.username" /></span>{{ r.p.displayName }}<PlayerBadge :label="r.p.badge" :claimed="r.p.claimed" /></span>
              <span class="disc-bar gold"><span :style="{ width: `${r.progress}%` }" /></span>
              <small class="disc-explore-meta">Level {{ r.level }} · {{ formatXp(r.xp) }} XP · next: {{ r.nextLabel }} ({{ r.progress }}%)</small>
            </span>
            <span class="disc-board-xp" :class="{ dim: !r.gained }">{{ r.gained ? `+${formatXp(r.gained)}` : '-' }}</span>
          </RouterLink>
        </li>
      </ol>
      <p v-else class="empty-hint">No tracked players have {{ exSkill }} data yet.</p>
      <div v-if="skillAchievements.length" class="disc-skill-ach">
        <h3 class="sec-title">Recent {{ exSkill }} achievements</h3>
        <ul class="disc-ach-list compact">
          <li v-for="a in skillAchievements" :key="a.key"><RouterLink :to="profileTo(a.username)"><b>{{ a.displayName }}</b> {{ a.title }} <small>{{ achievedWhen(a) }}</small></RouterLink></li>
        </ul>
      </div>
    </section>

    <!-- Recent achievements -->
    <section class="card disc-achievements">
      <div class="disc-head">
        <h2 class="sec-title">Recent achievements</h2>
        <span class="disc-updated">as detected by TickGains</span>
      </div>
      <ul v-if="achievements.length" class="disc-ach-list">
        <li v-for="a in achievements.slice(0, achShown)" :key="a.key">
          <RouterLink :to="profileTo(a.username)">
            <span class="disc-event-icon"><img v-if="a.skill" :src="skillIconSrc(a.skill)" :alt="a.skill" width="24" height="24" /><span v-else class="disc-glyph">★</span></span>
            <span class="disc-event-text"><b>{{ a.displayName }}</b> <em class="gold">{{ a.title }}</em><small>{{ a.description }}</small></span>
            <span class="disc-event-time">{{ achievedWhen(a) }}</span>
          </RouterLink>
        </li>
      </ul>
      <p v-else class="empty-hint">No major achievements detected yet, 99s, 100M+ XP and big total-level milestones land here.</p>
      <div v-if="achievements.length > ACH_STEP" class="disc-more">
        <button v-if="achievements.length > achShown" class="disc-more-btn" type="button" @click="achShown += ACH_STEP">
          Show {{ Math.min(ACH_STEP, achievements.length - achShown) }} more
          <small>{{ achievements.length - achShown }} left</small>
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
        </button>
        <button v-else class="disc-more-btn" type="button" @click="achShown = ACH_STEP">
          Show fewer
          <svg class="up" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
        </button>
      </div>
      <p class="profile-note">"Detected" is when TickGains first saw the achievement in a saved snapshot. Only achievements TickGains saw happen are listed, not ones already there when a player was first tracked.</p>
    </section>

    <!-- Curated rails -->
    <section v-for="rail in rails" v-show="data[rail.key]?.length" :key="rail.key" class="disc-rail-section">
      <h2 class="sec-title">{{ rail.title }}</h2>
      <div v-auto-scroll class="disc-rail">
        <div class="disc-rail-track">
          <div class="disc-rail-list">
        <RouterLink v-for="p in data[rail.key]" :key="`a${p.id}`" :to="profileTo(p.username)" class="card discover-card">
          <span class="discover-card-name">{{ p.displayName }}<PlayerBadge :label="p.badge" :claimed="p.claimed" /></span>
          <span class="discover-card-stats">
            <span><OverallLevel :level="p.overallLevel" /></span>
            <span>{{ formatXp(p.overallXp) }} XP</span>
            <span v-if="p.overallRank > 0">Rank {{ p.overallRank.toLocaleString('en-US') }}</span>
          </span>
          <span v-if="p.featured" :class="['discover-card-featured', p.featured.kind === 'gain' ? '' : 'neutral']">
            <img v-if="p.featured.skill" :src="skillIconSrc(p.featured.skill)" :alt="p.featured.skill" width="16" height="16" />
            {{ p.featured.text }}
          </span>
          <span v-if="p.trackedAt" class="discover-card-tracked">{{ trackedLabel(p.trackedAt) }}</span>
        </RouterLink>
          </div>
          <!-- Second copy makes the slow scroll loop seamlessly. -->
          <div class="disc-rail-list" aria-hidden="true">
        <RouterLink v-for="p in data[rail.key]" :key="`b${p.id}`" :to="profileTo(p.username)" class="card discover-card" tabindex="-1">
          <span class="discover-card-name">{{ p.displayName }}<PlayerBadge :label="p.badge" :claimed="p.claimed" /></span>
          <span class="discover-card-stats">
            <span><OverallLevel :level="p.overallLevel" /></span>
            <span>{{ formatXp(p.overallXp) }} XP</span>
            <span v-if="p.overallRank > 0">Rank {{ p.overallRank.toLocaleString('en-US') }}</span>
          </span>
          <span v-if="p.featured" :class="['discover-card-featured', p.featured.kind === 'gain' ? '' : 'neutral']">
            <img v-if="p.featured.skill" :src="skillIconSrc(p.featured.skill)" :alt="p.featured.skill" width="16" height="16" />
            {{ p.featured.text }}
          </span>
          <span v-if="p.trackedAt" class="discover-card-tracked">{{ trackedLabel(p.trackedAt) }}</span>
        </RouterLink>
          </div>
        </div>
      </div>
    </section>
    </template>
    </template>

    <section class="dsc-end">
      <div>
        <h2>Your next achievement belongs here</h2>
        <p>{{ ownName ? 'Train as normal and watch your rank climb.' : 'Look yourself up and train as normal. Tracking is free, with no sign-up.' }}</p>
      </div>
      <RouterLink v-if="ownName" class="btn btn-primary" :to="profileTo(wrappedName)">View my profile</RouterLink>
      <button v-else type="button" class="btn btn-primary" @click="search?.focus()">Find my RuneScape profile</button>
    </section>
  </div>
</template>

<script setup>
import '@/assets/css/discover.css'
import DiscoverSearch from '@/components/discover/DiscoverSearch.vue'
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
import CombatBadge from '@/components/CombatBadge.vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import OverallLevel from '@/components/OverallLevel.vue'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useLivePoll } from '@/composables/useLivePoll'
import { useDiscoverSkills } from '@/composables/useDiscoverSkills'
import { groupActivity } from '@/utils/activityGroups'
import { useRoute } from 'vue-router'
import PlayerBadge from '@/components/PlayerBadge.vue'
import { useMyPlayer } from '@/composables/useMyPlayer'
import CheerPill from '@/components/CheerPill.vue'
import { playersApi } from '@/api/players'
import { setPageMeta } from '@/utils/pageMeta'
import { skillIconSrc, formatXp, SKILL_NAMES } from '@/utils/osrsSkills'
import { xpAtLevel } from '@/utils/planner'
import { formatRelative } from '@/utils/time'
import { track } from '@/utils/analytics'
import { BOARD_PERIODS, findPlayer } from '@/utils/discoverBoard'
import { sameName } from '@/utils/sameName'

setPageMeta({
  title: 'Discover OSRS Players',
  description: 'Live OSRS activity: recent level-ups and 99s, top XP gainers today, this week and this month, and players closing in on max.',
  path: '/discover',
})

const route = useRoute()
const { adoptFirst, ownName, isMine } = useMyPlayer()
const data = ref({ players: [], activity: [] })
// `loading` is the player list (the champions and most of what is below them); the top numbers and the activity arrive on their own, usually sooner.
const loading = ref(true)
const feedReady = ref(false)
const hero = ref(null)
const error = ref('')

// Per-skill figures are fetched for the skills on screen (see useDiscoverSkills).
const { players, ready: skillReady, need: needSkill, refresh: refreshSkills, seed: seedSkill } = useDiscoverSkills(data)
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
    // The first time it also brings the skill "Explore by skill" starts on.
    const fresh = await playersApi.discover('main', { withTop: initial })
    // The activity that came first has already set what counts as new.
    if (!(initial && seenIds)) noteNew(fresh.activity)
    seedSkill(fresh.topSkill)
    data.value = fresh
    feedReady.value = true
    fullAt = Date.now()
    error.value = ''
    if (!initial) refreshSkills([exSkill.value])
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
    // A skill that could not be fetched is tried again.
    needSkill(exSkill.value)
  } catch {
    /* the next one will do */
  }
}
// The first look asks for the top numbers, the activity and the players at once, and each shows when it arrives.
function loadEarly() {
  playersApi.discoverHero().then((h) => (hero.value ||= h), () => {})
  playersApi.discoverFeed().then(
    (feed) => {
      if (!loading.value) return
      noteNew(feed.activity)
      data.value = { ...data.value, ...feed }
      feedReady.value = true
    },
    () => {},
  )
}
onMounted(() => {
  loadEarly()
  load(true)
  tickTimer = setInterval(() => (now.value = Date.now()), 30_000)
})
// While the tab is in view (and when it comes back into view): the live activity, and now and then everything.
useLivePoll(() => (Date.now() - fullAt < FULL_EVERY_MS ? loadFeed() : load()), 30_000)
onBeforeUnmount(() => clearInterval(tickTimer))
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
// The words for the levels in a grouped line: "Magic level 45" for one, "5 new levels" for several, "level 99 Magic" for a single 99.
const groupLevelsText = (g) => {
  if (g.levels.length === 1) return g.maxes.length ? `level 99 ${g.levels[0].skill}` : `${g.levels[0].skill} level ${g.levels[0].to}`
  if (g.maxes.length === g.levels.length) return `level 99 in ${g.maxes.length} skills`
  const plural = `${g.totalLevels} new levels in ${g.levels.length} skills`
  // A 99 among the others is worth saying
  return g.maxes.length ? `${plural}, including level 99 ${g.maxes[0].skill}${g.maxes.length > 1 ? ` and ${g.maxes.length - 1} more` : ''}` : plural
}
const groupLevelList = (g) => {
  const shown = g.levels.slice(0, 6).map((e) => `${e.skill} ${e.to}`)
  return shown.join(' · ') + (g.levels.length > 6 ? ` · +${g.levels.length - 6} more` : '')
}

// --- champions ---
const periods = BOARD_PERIODS
const period = ref('day')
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
const { isAdmin } = useAuth()
const recentOpen = ref(false)
const xpOpen = ref(false)
// These are for the last 24 hours (a rolling window), so they do not start over at 6 AM.
// Until the players are in, they come from the small top-of-page request.
const totalToday = computed(() => (players.value.length ? players.value.reduce((s, p) => s + Math.max(p.gains?.h24?.xp || 0, 0), 0) : hero.value?.totalToday || 0))
const totalWeek = computed(() => (players.value.length ? players.value.reduce((s, p) => s + Math.max(p.gains?.week?.xp || 0, 0), 0) : hero.value?.totalWeek || 0))
const trackedTotal = computed(() => data.value.trackedTotal ?? hero.value?.trackedTotal ?? players.value.length)
// The XP breakdown reads every player, so it opens once they are in.
function openXp() {
  if (!players.value.length) return
  xpOpen.value = true
  track('discover_xp_total_open')
}
// Players who gained XP: in the last 24 hours, or over 7 days on a quiet day (like the XP figure).
const activePlayers = computed(() => {
  if (!players.value.length) return hero.value?.active || { count: 0, label: '24 hours' }
  const day = players.value.filter((p) => p.gains?.h24?.xp > 0).length
  if (day) return { count: day, label: '24 hours' }
  return { count: players.value.filter((p) => p.gains?.week?.xp > 0).length, label: '7 days' }
})
// Two spotlights: highest XP gain today and highest XP gain this week.
const spotlights = computed(() =>
  [
    { period: 'day', label: 'Highest daily XP gain' },
    { period: 'week', label: 'Highest weekly XP gain' },
  ]
    .map(({ period, label }) => {
      const top = [...players.value].filter((p) => p.gains?.[period]?.xp > 0).sort((a, b) => b.gains[period].xp - a.gains[period].xp)[0]
      return top ? { period, label, p: top, xp: top.gains[period].xp, topSkill: top.gains[period].topSkill, topSkillXp: top.gains[period].topSkillXp } : null
    })
    .filter(Boolean),
)

// --- whose rank is shown ---
// Yours, once the site knows you, and under the search anyone else: a shared link's player (?player=) or whoever is looked up.
const search = ref(null)
const viewing = ref(String(route.query.player || '').slice(0, 12))
const addedName = ref('')
const other = computed(() => (viewing.value && !isMine(viewing.value) ? viewing.value : ''))
const wrappedName = computed(() => {
  const name = ownName.value || viewing.value
  return findPlayer(players.value, name)?.username || name
})
function onPick(player, { added = false } = {}) {
  // The first name looked up is taken to be the visitor's own.
  adoptFirst(player)
  const name = player.displayName || player.username
  viewing.value = name
  addedName.value = added ? name : ''
  track('discover_rank_lookup', { added })
  if (added) load()
}
function retry() {
  error.value = ''
  loading.value = true
  load(true)
}

// --- section links ---
const SECTIONS = [
  { id: 'champions', label: 'Champions' },
  { id: 'fresh-99s', label: 'Fresh 99s' },
  { id: 'campfires', label: 'Campfires' },
  { id: 'wrapped', label: 'Wrapped' },
  { id: 'skill-champions', label: 'Skill champions' },
  { id: 'live-activity', label: 'Activity' },
]
const onScreen = ref(SECTIONS[0].id)
const goTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
// The link of the section being read is marked.
function markSection() {
  let current = SECTIONS[0].id
  for (const s of SECTIONS) {
    const el = document.getElementById(s.id)
    if (el && el.getBoundingClientRect().top < 170) current = s.id
  }
  onScreen.value = current
}
// On a phone the links run off the side, so the row slides along to keep the marked one in sight.
const jump = ref(null)
watch(
  onScreen,
  () => {
    const row = jump.value
    const link = row?.querySelector('[aria-current]')
    if (link) row.scrollLeft = link.offsetLeft - (row.clientWidth - link.offsetWidth) / 2
  },
  { flush: 'post' },
)
onMounted(() => window.addEventListener('scroll', markSection, { passive: true }))
onBeforeUnmount(() => window.removeEventListener('scroll', markSection))

// --- insights (cached server-side; see discoverInsights.service.js) ---
const insights = computed(() => data.value.insights || {})
const shortDate = (d) => new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
const fullDate = (d) => new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
const achievedWhen = (a) => `detected ${fullDate(a.detectedAt)}`
const achievements = computed(() => insights.value.achievements || [])
const ACH_STEP = 6
const achShown = ref(ACH_STEP)

// Don't repeat the weekly spotlight player in neighbouring sections when there are alternatives.
const spotId = computed(() => insights.value.spotlight?.id)
const without = (list, min) => {
  const filtered = list.filter((x) => x.id !== spotId.value)
  return filtered.length >= min ? filtered : list
}
const nearAll = computed(() => without(insights.value.nearMilestones || [], 5))
const nearOpen = ref(false)
const nearList = computed(() => (nearOpen.value ? nearAll.value : nearAll.value.slice(0, 5)))
const trendingList = computed(() => without(insights.value.trending || [], 3))
const improvedList = computed(() => insights.value.improved || [])

// --- explore by skill ---
const exSkill = ref('Agility')
const exPeriod = ref('week')
const exSort = ref('gained')
let exAutoPicked = false
watch(players, (list) => {
  if (exAutoPicked || !list.length) return
  exAutoPicked = true
  // Start on whichever skill saw the most XP this week.
  if (data.value.topSkillWeek) exSkill.value = data.value.topSkillWeek
  needSkill(exSkill.value)
})
watch(exSkill, (s) => needSkill(s))
const SKILL_XP_STEPS = [10_000_000, 50_000_000, 100_000_000, 200_000_000]
const XP99 = xpAtLevel(99)
const XP90 = xpAtLevel(90)
function nextMilestone(level, xp) {
  const steps = [
    { label: 'Level 90', xp: XP90 },
    { label: 'Level 99', xp: XP99 },
    ...SKILL_XP_STEPS.map((x) => ({ label: `${formatXp(x)} XP`, xp: x })),
  ].filter((s) => xp < s.xp)
  const next = steps[0]
  return next ? { label: next.label, progress: Math.min(Math.round((xp / next.xp) * 1000) / 10, 99.9) } : { label: 'Maxed', progress: 100 }
}
const exRows = computed(() => {
  const rows = players.value
    .map((p) => {
      const sk = p.skillLevels?.[exSkill.value]
      if (!sk) return null
      const next = nextMilestone(sk.level, sk.xp)
      const to99 = sk.level >= 99 ? 100 : Math.round((sk.xp / XP99) * 1000) / 10
      return { p, level: sk.level, xp: sk.xp, gained: p.skillGains?.[exPeriod.value]?.[exSkill.value] || 0, nextLabel: next.label, progress: exSort.value === 'n99' ? to99 : next.progress, to99 }
    })
    .filter(Boolean)
  if (exSort.value === 'gained') rows.sort((a, b) => b.gained - a.gained || b.xp - a.xp)
  else if (exSort.value === 'total') rows.sort((a, b) => b.xp - a.xp)
  else if (exSort.value === 'n99') return rows.filter((r) => r.level < 99).sort((a, b) => b.to99 - a.to99).slice(0, 10).map((r) => ({ ...r, nextLabel: 'Level 99' }))
  else rows.sort((a, b) => b.progress - a.progress)
  return rows.slice(0, 10)
})
const skillAchievements = computed(() => achievements.value.filter((a) => a.skill === exSkill.value).slice(0, 3))
watch([exSkill, exPeriod, exSort], () => track('discover_explore', { skill: exSkill.value, period: exPeriod.value, sort: exSort.value }))

// "Tracked 6d ago" for the first week, then "Tracked since January 5th".
const trackedLabel = (iso) => {
  const rel = formatRelative(iso)
  if (rel === 'Just now') return 'Started tracking just now'
  return /^\d+[mhd]$/.test(rel) ? `Started tracking ${rel} ago` : `Tracked since ${rel}`
}
const rails = [{ key: 'recentlyTracked', title: 'Recently tracked' }]

// Slow auto-scroll that still scrolls by hand: a rAF loop nudges scrollLeft,
// pauses while the pointer is over the rail or for a few seconds after any
// manual scroll/touch, and wraps at the halfway point (the content is doubled).
const vAutoScroll = {
  mounted(el) {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const SPEED = 18 // px per second
    let pos = el.scrollLeft
    let last = 0
    let pausedUntil = 0
    let hovering = false
    let raf = 0
    const pause = (ms = 3000) => (pausedUntil = performance.now() + ms)
    const half = () => el.scrollWidth / 2
    const tick = (t) => {
      const dt = last ? Math.min(t - last, 250) : 0
      last = t
      // The user moved it (wheel, drag, trackpad, touch): adopt their position.
      if (Math.abs(el.scrollLeft - pos) > 1.5) {
        pos = el.scrollLeft
        pause()
      }
      if (!hovering && t > pausedUntil && !document.hidden) {
        pos += (SPEED * dt) / 1000
        if (pos >= half()) pos -= half()
        el.scrollLeft = pos
      }
      raf = requestAnimationFrame(tick)
    }
    // Scrolling back past the start jumps to the matching spot in the second copy.
    el.addEventListener('scroll', () => {
      if (el.scrollLeft <= 0 && half() > 0 && pausedUntil > performance.now()) {
        el.scrollLeft = half() - 1
        pos = el.scrollLeft
      }
    })
    el.addEventListener('mouseenter', () => (hovering = true))
    el.addEventListener('mouseleave', () => {
      hovering = false
      pause(1500)
    })
    el.addEventListener('touchstart', () => pause(5000), { passive: true })
    el.addEventListener('wheel', () => pause(), { passive: true })
    el._stopAutoScroll = () => cancelAnimationFrame(raf)
    raf = requestAnimationFrame(tick)
  },
  unmounted(el) {
    el._stopAutoScroll?.()
  },
}
</script>
