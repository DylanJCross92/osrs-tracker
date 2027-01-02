<template>
  <div class="clan cmt cr">
    <PageSkeleton v-if="loading" kind="competition" />

    <section v-else-if="notFound" class="card clan-empty">
      <h1>Competition not found</h1>
      <p>That competition does not exist, or the link is wrong.</p>
      <RouterLink class="btn btn-primary" :to="{ name: 'clans' }">See clans</RouterLink>
    </section>

    <template v-else-if="data">
      <!-- The poster: what the race is, how long is left, and how far through it is -->
      <header class="cr-hero" :class="`is-${c.status}`">
        <div class="cr-hero-top">
          <RouterLink class="cr-clan" :to="{ name: 'clan', params: { slug: c.clan.slug } }">{{ c.clan.name }}</RouterLink>
          <span class="cr-status" :class="`is-${c.status}`"><i aria-hidden="true" />{{ statusLabel }}</span>
          <span class="cr-hero-actions">
            <!-- Only managers see this, and it stays out of the way: cancelling is rarely what anyone came to do -->
            <span v-if="data.viewer.canManage && isOpen" class="cr-more" @focusout="onMoreOut">
              <button class="btn btn-ghost cr-more-btn" type="button" aria-label="More actions" aria-haspopup="menu" :aria-expanded="moreOpen" @click="moreOpen = !moreOpen" @keydown.esc="closeMore">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" /></svg>
              </button>
              <span v-if="moreOpen" class="cr-more-menu" role="menu">
                <button class="cr-more-item" type="button" role="menuitem" :disabled="busy" @click="cancel" @keydown.esc="closeMore">{{ confirming ? 'Press again to cancel it' : 'Cancel competition' }}</button>
              </span>
            </span>
            <button v-if="c.status !== 'cancelled'" class="btn btn-ghost cr-share" type="button" @click="shareOpen = true"><ShareIcon name="share" :size="16" />Share</button>
          </span>
        </div>

        <div class="cr-hero-main">
          <span class="cr-icon" aria-hidden="true"><img :src="metricIcon(c, 44)" alt="" width="44" height="44" /></span>
          <div class="cr-title">
            <h1>{{ c.title }}</h1>
            <p v-if="goal" class="cr-goal">{{ goal }}</p>
            <p class="cr-tags">
              <span class="cr-tag">{{ metricLabel }}</span>
              <span class="cr-tag">{{ data.entrants }} {{ data.entrants === 1 ? 'player' : 'players' }}</span>
              <span class="cr-tag">{{ lengthLabel }}</span>
            </p>
          </div>
          <div class="cr-clock" :class="{ 'is-live': c.status === 'running' && !pastEnd, 'is-soon': countdown && countdown.soon }">
            <template v-if="countdown">
              <span class="cr-clock-blocks" role="timer" :aria-label="`${countdown.label.toLowerCase()} ${countdown.spoken}`">
                <span v-for="u in countdown.parts" :key="u.unit" class="cr-clock-block" aria-hidden="true"><b>{{ String(u.value).padStart(2, '0') }}</b><small>{{ u.unit }}</small></span>
              </span>
              <!-- The exact moment it ends (or starts) -->
              <span class="cr-clock-at">{{ countdown.at }} {{ countdown.day }} at {{ countdown.time }}</span>
            </template>
            <span v-else class="cr-clock-text">{{ clock }}</span>
          </div>
        </div>
      </header>

      <!-- The whole picture in one panel, the way Discover groups its champions: you and the group on top, the leaders and what happened beneath -->
      <div v-if="fresh || standing || idleMe || groupGain || podium.length || feedAll.length" class="cr-panel">
        <!-- The top: how you are doing, beside how the whole group is doing -->
        <div v-if="!fresh && (standing || idleMe || groupGain)" class="cr-top" :class="{ 'is-alone': !(standing || idleMe) }">
          <!-- How the visitor is doing: their rank, what they have gained, what stands between them and the next place, and the two beside them -->
          <section v-if="standing" class="cr-sec cr-you" aria-labelledby="cr-you-h">
            <h2 id="cr-you-h" class="cr-h">Your standing</h2>
            <!-- The player just ahead, you, and the player just behind, in order: a rail with a stop for each -->
            <div class="cr-ys" aria-label="Your place between the players next to you">
              <div v-if="standing.above" class="cr-nb is-above">
                <svg class="cr-nb-arrow" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 15 6-6 6 6" /></svg>
                <span class="cr-you-rank">#{{ standing.above.rank }}</span>
                <RouterLink class="cr-you-name" :to="profileRoute(standing.above)">{{ standing.above.displayName }}</RouterLink>
                <span class="cr-nb-gap">{{ standing.aboveGap }} ahead</span>
                <b class="cr-you-gain">{{ gainLabel(standing.above) }}</b>
              </div>
              <dl class="cr-you-stats">
                <div><dt>Your rank</dt><dd class="is-rank">#{{ standing.me.rank }}</dd><small>of {{ standing.total }} {{ standing.total === 1 ? 'entrant' : 'entrants' }}</small></div>
                <div><dt>{{ activityRace ? 'Gained' : 'XP gained' }}</dt><dd class="is-gain">{{ standing.gain }}</dd><small v-if="standing.top">Top {{ standing.top }}% of entrants</small></div>
                <div v-if="standing.next"><dt>{{ standing.next.label }}</dt><dd>{{ standing.next.value }}</dd><small>{{ standing.next.note }}</small></div>
              </dl>
              <div v-if="standing.below" class="cr-nb is-below">
                <svg class="cr-nb-arrow" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
                <span class="cr-you-rank">#{{ standing.below.rank }}</span>
                <RouterLink class="cr-you-name" :to="profileRoute(standing.below)">{{ standing.below.displayName }}</RouterLink>
                <span class="cr-nb-gap">{{ standing.belowGap }} behind</span>
                <b class="cr-you-gain">{{ gainLabel(standing.below) }}</b>
              </div>
            </div>
          </section>

          <!-- In the race but nothing gained yet: say so, instead of the visitor wondering where they are -->
          <section v-else-if="idleMe && !fresh" class="cr-sec cr-you is-idle" aria-labelledby="cr-you-h">
            <h2 id="cr-you-h" class="cr-h">Your standing</h2>
            <p class="cr-you-idle"><b>You're in, but you haven't gained any {{ metricLabel }} yet.</b><span>Your gains count from when the race started and update about once an hour. Until then you are listed under "Not active" further down.</span></p>
          </section>
          <div v-if="groupGain" class="cr-now-col cr-top-total">
            <h2 id="cr-total-h" class="cr-h">{{ c.status === 'finished' ? 'Gained together' : 'Gained together so far' }}</h2>
            <div class="cr-total-wrap">
            <p class="cr-total"><b>{{ groupGain.value }}</b><span>{{ groupGain.note }}</span></p>
            <!-- Only for an overall race: a one-skill race has just the one skill, so there is nothing to rank -->
            <ol v-if="topSkills3.length" class="cr-topskills" aria-label="The skills gained in most">
              <li v-for="k in topSkills3" :key="k.skill"><img :src="skillIconSrc(k.skill)" alt="" width="22" height="22" /><span>{{ k.skill }}</span><b>+{{ formatXp(k.total) }}</b></li>
            </ol>
            </div>
          </div>
        </div>

        <!-- The very start: nobody has gained anything yet, so there is nothing to rank. One calm block says what happens next instead of empty charts -->
        <section v-if="fresh" class="cr-sec cr-fresh" aria-labelledby="cr-fresh-h">
          <h2 id="cr-fresh-h" class="cr-h">The race is on</h2>
          <p class="cr-fresh-big">Everyone starts from zero.</p>
          <p class="cr-fresh-sub">The first {{ activityRace ? 'gains' : `${metricLabel}` }} will show up here after the next hiscores check, about once an hour.<template v-if="mineFresh"> You are in, <b>{{ mineFresh.displayName }}</b>.</template></p>
          <p class="cr-fresh-live"><i aria-hidden="true" />Waiting for the first {{ activityRace ? 'gain' : 'XP' }}</p>
        </section>

        <!-- The race now: the leaders on a ladder, and what happened along the way -->
        <section v-if="!fresh && (podium.length || feedAll.length)" class="cr-sec cr-now" :class="{ 'is-one': !(podium.length && feedAll.length) }">
          <div v-if="podium.length" class="cr-now-col">
            <h2 id="cr-now-h" class="cr-h">{{ c.status === 'finished' ? (winners.length > 1 ? 'Tied for first' : 'The winner') : 'In front right now' }}</h2>
            <CompetitionLadder :rows="podium" :gain-label="gainLabel" :lead="c.status === 'finished' ? 'Winner' : 'Leading'" :label="c.status === 'finished' ? 'The winner and those closest' : 'Who is in front right now'" />
          </div>
          <!-- What happened along the way: the lead changing hands and the group passing round numbers, as a short timeline -->
          <div v-if="feedAll.length" class="cr-now-col">
            <h2 id="cr-feed-h" class="cr-h">What happened</h2>
            <ol class="cr-feed">
              <li v-for="(e, i) in feed" :key="i" :class="`is-${e.kind}`">
                <span class="cr-feed-dot" aria-hidden="true"><ShareIcon :name="FEED_ICON[e.kind] || 'spark'" :size="15" /></span>
                <span class="cr-feed-text"><b>{{ e.title }}</b><small v-if="e.detail">{{ e.detail }}</small></span>
                <time class="cr-feed-at" :datetime="e.at" :title="feedFull(e.at)">{{ feedTime(e.at) }}</time>
              </li>
            </ol>
            <button v-if="feedAll.length > FEED_SHOWN" class="btn-text cr-feed-more" type="button" @click="allFeed = !allFeed">{{ allFeed ? 'Show fewer' : `Show ${feedAll.length - FEED_SHOWN} more` }}</button>
          </div>
        </section>
        <p v-if="c.status === 'finished' && !fresh && !podium.length && !groupGain" class="cr-none">{{ nobodyText(c) }} in this competition, so there is no winner.</p>
        <p v-else-if="c.status === 'cancelled' && !podium.length && !groupGain" class="cr-none">This competition was cancelled.</p>
      </div>

      <!-- Who was in front, and when -->
      <section v-if="trace && !fresh" class="cr-sec" aria-labelledby="cr-trace-h">
        <header class="cr-sec-head">
          <h2 id="cr-trace-h" class="cr-h">The race, hour by hour</h2>
          <span class="cr-hint">{{ gainedLead }} since the start. Tap a name to hide or show a line.</span>
        </header>
        <CompetitionTrace :trace="trace" :format-value="formatXp" :mine="standing?.me?.username || ''" />
      </section>

      <!-- Everyone -->
      <section v-if="!fresh" class="cr-sec" aria-labelledby="cmt-board-h">
        <header class="cr-sec-head">
          <h2 id="cmt-board-h" class="cr-h">{{ c.status === 'finished' ? 'Final standings' : 'Leaderboard' }}</h2>
          <span v-if="c.status === 'running'" class="cr-hint">{{ gainedLead }} since {{ startText }}</span>
          <span v-else-if="c.status === 'finished'" class="cr-hint">{{ gainedLead }} from {{ startText }} to {{ endText }}</span>
        </header>

        <p v-if="!rows.length" class="dash-empty">Nobody is taking part.</p>
        <ol v-else-if="listed.length" class="cr-board">
          <li v-for="r in listed" :key="r.username" class="cr-row" :class="{ 'is-top': r.rank === 1 && r.gain > 0 && !r.pending }">
            <!-- Someone still waiting for their starting numbers is not placed yet, so they have no rank to show -->
            <span class="cr-rank" :class="r.pending ? 'is-pending' : `is-${Math.min(r.rank, 4)}`" :aria-label="r.pending ? 'Not ranked yet' : null">{{ r.pending ? '–' : r.rank }}</span>
            <RouterLink class="tav-link" :to="profileRoute(r)" :aria-label="`Open ${r.displayName}'s profile`"><ThemedAvatar frame="clan-avatar" :name="r.username" /></RouterLink>
            <div class="cr-who">
              <span class="cr-name">
<RouterLink :to="profileRoute(r)">{{ r.displayName }}</RouterLink>
                <OffHiscoresTag :name="r.username" />
                <span v-if="r.joinedLate" class="clan-chip" tabindex="0" :title="joinedTitle(r)" :aria-label="joinedTitle(r)">Joined late</span>
              </span>
              <!-- Where their XP came from: the skills they gained most in -->
              <span v-if="topSkills(r).length" class="cr-skills">
                <span v-for="s in topSkills(r)" :key="s.skill" class="cr-gain" :title="`${s.skill}: +${s.gain.toLocaleString('en-US')} XP`">
                  <img :src="skillIconSrc(s.skill)" alt="" width="16" height="16" />{{ s.skill }} <b>+{{ formatXp(s.gain) }}</b>
                </span>
                <span v-if="moreSkills(r) > 0" class="cr-more">and {{ moreSkills(r) }} more</span>
              </span>
            </div>
            <CompetitionSpark v-if="sparkOf(r)" class="cr-spark-cell" :values="sparkOf(r)" />
            <div class="cr-score">
              <template v-if="r.pending"><small>{{ c.status === 'scheduled' ? 'Starting soon' : 'Waiting for a start' }}</small></template>
              <template v-else>
                <b :class="{ 'stat-gain': r.gain > 0 }">{{ r.gain > 0 ? gainLabel(r) : '0' }}</b>
                <small v-if="r.gap > 0">{{ formatXp(r.gap) }} behind</small>
                <small v-else-if="r.gap === 0 && r.gain > 0">tied</small>
              </template>
            </div>
          </li>
        </ol>
        <p class="cr-note">{{ note }}</p>
      </section>

      <!-- Everyone who has gained nothing, kept apart so it is plain they are not in the race: no rank, no bar, greyed out -->
      <section v-if="quiet.length" class="cr-sec cr-quiet" :class="{ 'is-fresh': fresh }" aria-labelledby="cr-quiet-h">
        <header class="cr-sec-head">
          <h2 id="cr-quiet-h" class="cr-h cr-h-quiet" :class="{ 'is-fresh': fresh }"><template v-if="fresh">At the starting line</template><template v-else><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>Not active</template> <span class="cr-count">{{ quiet.length }}</span></h2>
          <span class="cr-hint">{{ fresh ? 'Everyone is at zero' : `${activityRace ? `Nothing gained in ${gainedLead}` : 'No XP gained'} ${c.status === 'finished' ? 'in this competition' : 'since the start'}` }}</span>
        </header>
        <ul class="cr-quiet-list">
          <li v-for="r in shownQuiet" :key="r.username">
            <RouterLink class="cr-quiet-chip" :to="profileRoute(r)" :title="`${r.displayName} has not gained any ${activityRace ? '' : 'XP '}yet`"><ThemedAvatar frame="cr-quiet-avatar" :name="r.username" />{{ r.displayName }}<OffHiscoresTag :name="r.username" /></RouterLink>
          </li>
        </ul>
        <button v-if="quiet.length > QUIET_SHOWN" class="btn-text cr-quiet-more" type="button" @click="allQuiet = !allQuiet">{{ allQuiet ? 'Show fewer' : `Show all ${quiet.length}` }}</button>
      </section>

      <!-- Taking part: joining in, and bringing others -->
      <section v-if="showJoin" class="cr-sec cmt-join" aria-labelledby="cmt-join-h">
        <h2 id="cmt-join-h" class="cr-h">{{ openJoin ? (isOpen ? 'Join the race' : 'Join the next race') : 'Take part' }}</h2>
        <template v-if="isOpen && openJoin">
          <p class="cmt-join-text">Add your RuneScape name and you are in. {{ activityRace ? 'What you scored' : 'XP you gained' }} since it started counts if TickGains was already tracking you, otherwise it counts from when you join. Everyone is welcome.</p>
          <ClanAskToJoin :slug="c.clan.slug" instant from="competition" :members="memberNames" @joined="load" />
        </template>
        <p v-else-if="openJoin" class="cmt-join-text">A new race starts every Monday, open to every player.</p>
        <template v-else-if="data.viewer.inviteToken">
          <p class="cmt-join-text">Share the clan's invite link. People ask to join with their RuneScape name, and are in this competition once they are let in.</p>
        </template>
        <template v-else>
          <p class="cmt-join-text">Ask to join {{ c.clan.name }} and you are in this competition once the owner or a moderator lets you in.</p>
          <ClanAskToJoin :slug="c.clan.slug" from="competition" :members="memberNames" />
        </template>
        <div class="cmt-join-actions">
          <RouterLink v-if="openJoin && !isOpen" class="btn btn-primary" :to="{ name: 'clans', hash: '#race' }">See the race</RouterLink>
          <button v-if="data.viewer.inviteToken && !openJoin" class="btn btn-primary" type="button" @click="inviteOpen = true"><ShareIcon name="link" :size="16" />Invite players</button>
          <button v-if="isOpen" class="btn btn-ghost" type="button" @click="shareOpen = true"><ShareIcon name="share" :size="16" />Send this race to friends</button>
        </div>
      </section>

      <!-- Who won before -->
      <section v-if="history.length" class="cr-sec" aria-labelledby="cmt-past-h">
        <header class="cr-sec-head">
          <h2 id="cmt-past-h" class="cr-h">Past winners</h2>
          <RouterLink class="dash-more" :to="{ name: 'clan', params: { slug: c.clan.slug } }">All competitions →</RouterLink>
        </header>
        <ol class="cmt-past">
          <li v-for="h in history" :key="h.id">
            <RouterLink class="cmt-past-link" :to="{ name: 'competition', params: { id: h.id } }">
              <span class="cmt-past-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path v-for="d in RECORD_ICONS.trophy" :key="d" :d="d" /></svg></span>
              <span class="cmt-past-body">
                <b v-if="h.winners.length">{{ h.winners.map((w) => w.displayName).join(' and ') }}</b>
                <b v-else class="is-none">No winner</b>
                <small>{{ h.title }}</small>
              </span>
              <span v-if="h.winners.length" class="cmt-past-gain stat-gain">{{ h.metric === 'activity' ? gainText(h, h.winners[0].gain) : `+${formatXp(h.winners[0].gain)}` }}</span>
            </RouterLink>
          </li>
        </ol>
      </section>
    </template>

    <CompetitionShareModal v-if="shareOpen && data" :competition="c" :winners="winners" :open-join="openJoin" @close="shareOpen = false" />
    <ClanInviteModal v-if="inviteOpen && data?.viewer.inviteToken" :clan="{ name: c.clan.name, slug: c.clan.slug }" :token="data.viewer.inviteToken" @close="inviteOpen = false" />
  </div>
</template>

<script setup>
import '@/assets/css/competition.css'
import '@/assets/css/competition-race.css'
import PageSkeleton from '@/components/PageSkeleton.vue'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ThemedAvatar from '@/components/ThemedAvatar.vue'
import ClanAskToJoin from '@/components/clans/ClanAskToJoin.vue'
import OffHiscoresTag from '@/components/OffHiscoresTag.vue'
import CompetitionLadder from '@/components/competition/CompetitionLadder.vue'
import { useMyPlayer } from '@/composables/useMyPlayer'
import CompetitionSpark from '@/components/competition/CompetitionSpark.vue'
import CompetitionTrace from '@/components/competition/CompetitionTrace.vue'
import ClanInviteModal from '@/components/clans/ClanInviteModal.vue'
import CompetitionShareModal from '@/components/clans/CompetitionShareModal.vue'
import ShareIcon from '@/components/ShareIcon.vue'
import { ApiError } from '@/api/client'
import { competitionsApi } from '@/api/clans'
import { useToast } from '@/composables/useToast'
import { clockText, fullDateTime, lengthText } from '@/utils/competitionForm'
import { formatXp, skillIconSrc } from '@/utils/osrsSkills'
import { gainText, isActivityRace, metricIcon, metricLabel as metricText, nobodyText } from '@/utils/competitionMetric'
import { setPageMeta } from '@/utils/pageMeta'
import { RECORD_ICONS } from '@/utils/recordText'
import { busiestDay, feedEvents, leadChanges } from '@/utils/competitionRace'

const route = useRoute()
const router = useRouter()
const { showToast } = useToast()

const data = ref(null)
const loading = ref(true)
const notFound = ref(false)
const busy = ref(false)
const confirming = ref(false)
const shareOpen = ref(false)
const inviteOpen = ref(false)
const now = ref(Date.now())

// How each player's gain grew (the race trace). It comes after the standings and the page works without it.
const trace = ref(null)
async function loadTrace(status) {
  if (status !== 'running' && status !== 'finished') {
    trace.value = null
    return
  }
  try {
    const t = await competitionsApi.trace(route.params.id)
    trace.value = t.series?.length && t.times?.length > 1 ? t : null
  } catch {
    /* no chart this time */
  }
}
async function load() {
  try {
    data.value = await competitionsApi.get(route.params.id)
    notFound.value = false
    loadTrace(data.value.competition.status)
    setPageMeta({ title: data.value.competition.title, description: `${data.value.competition.title}, a ${metricLabel.value} competition in ${data.value.competition.clan.name} on TickGains.`, path: `/competitions/${route.params.id}`, noindex: true })
  } catch (err) {
    data.value = null
    notFound.value = err instanceof ApiError && err.status === 404
  } finally {
    loading.value = false
  }
}

// While it is on, the page keeps itself fresh: standings every minute, the clock every few seconds.
let poll = null
let tick = null
onMounted(() => {
  load()
  poll = setInterval(() => {
    if (data.value && ['scheduled', 'running'].includes(data.value.competition.status)) load()
  }, 60_000)
  // Every second, so the countdown is a real one.
  tick = setInterval(() => (now.value = Date.now()), 1000)
})
onBeforeUnmount(() => {
  clearInterval(poll)
  clearInterval(tick)
})

const c = computed(() => data.value.competition)
const isOpen = computed(() => ['scheduled', 'running'].includes(c.value.status))
const pastEnd = computed(() => now.value >= new Date(c.value.endsAt).getTime())
const clock = computed(() => clockText(c.value, now.value))
const statusLabel = computed(() => ({ scheduled: 'Upcoming', running: pastEnd.value ? 'Finishing up' : 'Running', finished: 'Finished', cancelled: 'Cancelled' })[c.value.status])
const metricLabel = computed(() => metricText(c.value))
const activityRace = computed(() => isActivityRace(c.value))
// "XP gained", or what an activity race counts ("Zulrah kills").
const gainedLead = computed(() => (activityRace.value ? metricText(c.value) : 'XP gained'))
const startText = computed(() => fullDateTime(c.value.startsAt))
const endText = computed(() => fullDateTime(c.value.endsAt))
const dayText = (d) => new Date(d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', ...(new Date(d).getFullYear() !== new Date().getFullYear() ? { year: 'numeric' } : {}) })
const timeText = (d) => new Date(d).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
// How far through it is, 0 to 100.
const progress = computed(() => {
  if (c.value.status === 'finished') return 100
  const start = new Date(c.value.startsAt).getTime()
  const end = new Date(c.value.endsAt).getTime()
  if (c.value.status !== 'running' || now.value <= start) return 0
  return Math.min(Math.max(((now.value - start) / (end - start)) * 100, 0), 100)
})
// The time left to the start (before it) or to the end (while it runs), as days, hours and minutes. Null otherwise.
const countdown = computed(() => {
  const start = new Date(c.value.startsAt).getTime()
  const end = new Date(c.value.endsAt).getTime()
  let label
  let ms
  if (c.value.status === 'scheduled' || (c.value.status === 'running' && now.value < start)) [label, ms] = ['Starts in', start - now.value]
  else if (c.value.status === 'running' && now.value < end) [label, ms] = ['Ends in', end - now.value]
  else return null
  const total = Math.max(Math.floor(ms / 1000), 0)
  const days = Math.floor(total / 86_400)
  const hours = Math.floor((total % 86_400) / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = total % 60
  // Days only while there are some; always hours, minutes and ticking seconds.
  const parts = [
    ...(days ? [{ unit: 'days', value: days }] : []),
    { unit: 'hrs', value: hours },
    { unit: 'min', value: minutes },
    { unit: 'sec', value: seconds },
  ]
  const target = label === 'Starts in' ? c.value.startsAt : c.value.endsAt
  return { label, parts, at: label === 'Starts in' ? 'Starts' : 'Ends', day: dayText(target), time: timeText(target), soon: total < 3600, spoken: `${days ? `${days} ${days === 1 ? 'day' : 'days'}, ` : ''}${hours} ${hours === 1 ? 'hour' : 'hours'}, ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}` }
})
const lengthLabel = computed(() => lengthText(new Date(c.value.endsAt) - new Date(c.value.startsAt)))
// What the "Joined late" badge says on hover: when they joined (standings that were saved before this was kept have no time).
const joinedTitle = (r) => (r.joinedAt ? `Joined ${fullDateTime(r.joinedAt)}, after the start; counted from when TickGains first saw their XP after the start` : 'Joined after the start; counted from when TickGains first saw their XP after the start')
const profileRoute = (m) => ({ name: 'playerDetail', params: { username: m.username } })

// Each row with the gap to the player above it (finished results are stored without it).
const rows = computed(() =>
  (data.value?.standings || []).map((r, i, all) => ({ ...r, gap: r.gapToAbove !== undefined ? r.gapToAbove : i === 0 ? null : all[i - 1].gain - r.gain })),
)
const winners = computed(() => rows.value.filter((r) => r.rank === 1 && r.gain > 0 && !r.pending))
// Joining in and inviting: a clan that lets everyone in (the weekly race) has a box to join from here; for any other clan its members pass the invite
// link on and everyone else asks to join. A cancelled competition has none of it.
const openJoin = computed(() => Boolean(c.value.clan.openJoin))
const memberNames = computed(() => rows.value.map((r) => r.username.toLowerCase()))
const history = computed(() => data.value?.history || [])
const showJoin = computed(() => c.value.status !== 'cancelled' && (isOpen.value ? !data.value.viewer.role || openJoin.value || data.value.viewer.inviteToken : openJoin.value))
// Those in the race, and those who have gained nothing (listed apart, not as a long run of zeros).
const listed = computed(() => rows.value.filter((r) => r.pending || r.gain > 0))
const quiet = computed(() => rows.value.filter((r) => !r.pending && !(r.gain > 0)))
const QUIET_SHOWN = 36
const allQuiet = ref(false)
const shownQuiet = computed(() => (allQuiet.value ? quiet.value : quiet.value.slice(0, QUIET_SHOWN)))
const gainLabel = (r) => (activityRace.value ? gainText(c.value, r.gain) : `+${formatXp(r.gain)}`)
// The three in front (a competition nobody has gained in yet has none).
const podium = computed(() => rows.value.filter((r) => !r.pending && r.gain > 0 && r.rank <= 3).slice(0, 3))
// One sentence on what wins it, and the days along the track (a mark at each midnight-to-midnight of the race, up to a month of them).
const goal = computed(() => {
  return `Whoever gets the most ${metricLabel.value} between ${dayText(c.value.startsAt)} and ${dayText(c.value.endsAt)} wins.`
})
const raceDays = computed(() => Math.max(1, Math.round((new Date(c.value.endsAt) - new Date(c.value.startsAt)) / 86_400_000)))
const dayLabel = computed(() => `Day ${Math.min(raceDays.value, Math.floor(((progress.value / 100) * raceDays.value) + 0.0001) + 1)} of ${raceDays.value}`)
// A player's line for the little graph in their row.
const sparkOf = (r) => trace.value?.series.find((s) => s.username === r.username)?.values || null
const dayName = (key) => new Date(`${key}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
// Figures worth knowing about the race: what everyone gained together, how close it is, how often the lead changed, and the busiest day.
// Everything the whole group has gained so far, said once and big.
const groupGain = computed(() => {
  const live = rows.value.filter((r) => !r.pending)
  const total = live.reduce((sum, r) => sum + r.gain, 0)
  if (total <= 0) return null
  const movers = live.filter((r) => r.gain > 0).length
  return { value: activityRace.value ? gainText(c.value, total).replace(/^\+/, '') : `${formatXp(total)} XP`, note: `from ${movers} of ${live.length} ${live.length === 1 ? 'player' : 'players'}` }
})
// The visitor's own place in this race, when they are in it and have gained something.
const { isMine } = useMyPlayer()
const unitText = (v) => (activityRace.value ? gainText(c.value, v).replace(/^\+/, '') : `${formatXp(v)} XP`)
const standing = computed(() => {
  const ranked = rows.value.filter((r) => !r.pending && r.gain > 0)
  const i = ranked.findIndex((r) => isMine(r))
  if (i < 0 || c.value.status === 'scheduled' || c.value.status === 'cancelled') return null
  const me = ranked[i]
  const above = ranked[i - 1]
  const below = ranked[i + 1]
  const entrants = data.value?.entrants || rows.value.length
  const done = c.value.status === 'finished'
  let next = null
  if (!done && above) next = { label: `To pass #${above.rank}`, value: unitText(Math.max(above.gain - me.gain, 0)), note: `behind ${above.displayName}` }
  else if (!done && below) next = { label: 'Your lead', value: unitText(Math.max(me.gain - below.gain, 0)), note: `over ${below.displayName}` }
  const top = entrants > 1 ? Math.max(1, Math.ceil((me.rank / entrants) * 100)) : 0
  return { me, total: entrants, gain: unitText(me.gain), top: top && top <= 50 ? top : 0, next, above, below, aboveGap: above ? unitText(Math.max(above.gain - me.gain, 0)) : '', belowGap: below ? unitText(Math.max(me.gain - below.gain, 0)) : '' }
})
// The first hour of a race: nobody has gained anything yet, so there is nothing to rank or chart.
const fresh = computed(() => c.value.status === 'running' && rows.value.length > 0 && !rows.value.some((r) => !r.pending && r.gain > 0))
const mineFresh = computed(() => (fresh.value ? rows.value.find((r) => isMine(r)) || null : null))
const idleMe = computed(() => (c.value.status === 'running' || c.value.status === 'finished' ? quiet.value.find((r) => isMine(r)) || null : null))
// The feed under the race chart: newest first, the latest few.
const FEED_SHOWN = 6
const FEED_MAX = 24
const allFeed = ref(false)
const feedAll = computed(() => (trace.value?.times?.length ? feedEvents(trace.value, { fmt: unitText, startsAt: c.value.startsAt, entrants: rows.value.filter((r) => !r.pending).length }).slice(0, FEED_MAX) : []))
const feed = computed(() => (allFeed.value ? feedAll.value : feedAll.value.slice(0, FEED_SHOWN)))
const FEED_ICON = { lead: 'trophy', group: 'users', start: 'flag', first: 'spark', player: 'medal', hour: 'bolt', burst: 'bolt' }
const feedFull = (iso) => `${new Date(iso).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })} at ${timeText(iso)}`
// How long ago, in the shortest words ("12m ago", "3h ago"); a day or more back it is the date.
const feedTime = (iso) => {
  const mins = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  if (mins < 1) return 'Just now'
  if (mins < 60) return `${mins}m ago`
  if (mins < 24 * 60) return `${Math.floor(mins / 60)}h ago`
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}
// The managers' overflow menu (it holds Cancel).
const moreOpen = ref(false)
const closeMore = () => {
  moreOpen.value = false
  confirming.value = false
}
const onMoreOut = (e) => {
  if (!e.currentTarget.contains(e.relatedTarget)) closeMore()
}

// The skills each entrant gained the most in (the three biggest), and how many more they gained in.
const TOP_SKILLS = 3
const gainsOf = (r) => Object.entries(r.skillGains || {}).map(([skill, gain]) => ({ skill, gain })).sort((a, b) => b.gain - a.gain || a.skill.localeCompare(b.skill))
const topSkills = (r) => gainsOf(r).slice(0, TOP_SKILLS)
const moreSkills = (r) => Math.max(gainsOf(r).length - TOP_SKILLS, 0)
// Every skill anyone gained in, biggest total first, with the players who gained in it, biggest first.
const bySkill = computed(() => {
  const map = new Map()
  for (const r of rows.value) {
    for (const g of gainsOf(r)) {
      if (!map.has(g.skill)) map.set(g.skill, { skill: g.skill, total: 0, gainers: [] })
      const k = map.get(g.skill)
      k.total += g.gain
      k.gainers.push({ username: r.username, displayName: r.displayName, gain: g.gain })
    }
  }
  return [...map.values()].map((k) => ({ ...k, gainers: k.gainers.sort((a, b) => b.gain - a.gain) })).sort((a, b) => b.total - a.total || a.skill.localeCompare(b.skill))
})
// The three skills the group gained the most XP in, for an overall race only.
const topSkills3 = computed(() => (c.value.metric === 'overall_xp' ? bySkill.value.slice(0, 3) : []))

const note = computed(() => {
  if (c.value.status === 'scheduled') return 'The leaderboard starts moving once the competition begins. Everyone is measured from their ' + (activityRace.value ? 'score' : 'XP') + ' at the start.'
  if (c.value.status === 'running') return 'Gains update each time the hiscores are checked, about once an hour. Final numbers are taken from a fresh check when it ends.'
  if (c.value.status === 'finished') return 'Final numbers were taken from a fresh hiscores check when the competition ended.'
  return ''
})

async function cancel() {
  if (!confirming.value) {
    confirming.value = true
    return
  }
  confirming.value = false
  busy.value = true
  try {
    await competitionsApi.cancel(c.value.id)
    showToast('The competition was cancelled.')
    await load()
  } catch (err) {
    showToast(err instanceof ApiError ? err.message : 'Could not cancel it, please try again.')
  } finally {
    busy.value = false
  }
}
void router
</script>
