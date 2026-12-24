<template>
  <div class="clan cmt">
    <PageSkeleton v-if="loading" kind="competition" />

    <section v-else-if="notFound" class="card clan-empty">
      <h1>Competition not found</h1>
      <p>That competition does not exist, or the link is wrong.</p>
      <RouterLink class="btn btn-primary" :to="{ name: 'clans' }">See clans</RouterLink>
    </section>

    <template v-else-if="data">
      <header class="card cmt-hero" :class="`is-${c.status}`">
        <div class="cmt-hero-top">
          <RouterLink class="cmt-clan" :to="{ name: 'clan', params: { slug: c.clan.slug } }">{{ c.clan.name }}</RouterLink>
          <span class="cmt-pill-status" :class="`is-${c.status}`"><i aria-hidden="true" />{{ statusLabel }}</span>
          <button v-if="c.status !== 'cancelled'" class="btn btn-ghost cmt-share" type="button" @click="shareOpen = true"><ShareIcon name="share" :size="16" />Share</button>
        </div>

        <div class="cmt-hero-main">
          <span class="cmt-hero-icon" aria-hidden="true">
            <img :src="metricIcon(c)" alt="" width="40" height="40" />
          </span>
          <div class="cmt-hero-title">
            <h1>{{ c.title }}</h1>
            <p>
              <span class="cmt-tag">{{ metricLabel }}</span>
              <span class="cmt-tag">{{ data.entrants }} {{ data.entrants === 1 ? 'member' : 'members' }}</span>
              <span class="cmt-tag">{{ lengthLabel }}</span>
            </p>
          </div>
          <button v-if="data.viewer.canManage && isOpen" class="btn btn-ghost cmt-cancel" type="button" :disabled="busy" @click="cancel" @blur="confirming = false">{{ confirming ? 'Press again to cancel it' : 'Cancel competition' }}</button>
        </div>

        <div class="cmt-timeline" aria-label="When the competition runs">
          <div class="cmt-tl-ends">
            <div class="cmt-tl-end">
              <span>Starts</span>
              <b>{{ dayText(c.startsAt) }}</b>
              <small>{{ timeText(c.startsAt) }}</small>
            </div>
            <div class="cmt-tl-end is-right">
              <span>{{ c.status === 'finished' || pastEnd ? 'Ended' : 'Ends' }}</span>
              <b>{{ dayText(c.endsAt) }}</b>
              <small>{{ timeText(c.endsAt) }}</small>
            </div>
          </div>
          <div class="cmt-track" role="progressbar" :aria-valuenow="Math.round(progress)" aria-valuemin="0" aria-valuemax="100" :aria-label="`${Math.round(progress)}% of the competition has passed`">
            <i :style="{ width: `${progress}%` }" />
            <span v-if="c.status === 'running' && !pastEnd" class="cmt-track-now" :style="{ left: `${progress}%` }" />
          </div>
        </div>

        <div class="cmt-count" :class="{ 'is-live': c.status === 'running' && !pastEnd }">
          <template v-if="countdown">
            <span class="cmt-count-label">{{ countdown.label }}</span>
            <span class="cmt-count-blocks">
              <span v-for="u in countdown.parts" :key="u.unit" class="cmt-count-block"><b>{{ u.value }}</b><small>{{ u.unit }}</small></span>
            </span>
          </template>
          <span v-else class="cmt-count-text">{{ clock }}</span>
        </div>
      </header>

      <!-- The result -->
      <section v-if="c.status === 'finished' && winners.length" class="card cmt-winner" aria-label="Winner">
        <span class="cmt-winner-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path v-for="d in RECORD_ICONS.trophy" :key="d" :d="d" /></svg></span>
        <div>
          <p class="cmt-winner-label">{{ winners.length > 1 ? 'Tied for first' : 'Winner' }}</p>
          <p class="cmt-winner-name"><template v-for="(w, i) in winners" :key="w.username"><template v-if="i">{{ i === winners.length - 1 ? ' and ' : ', ' }}</template><RouterLink :to="profileRoute(w)">{{ w.displayName }}</RouterLink></template></p>
          <p class="cmt-winner-gain">{{ gainText(c, winners[0].gain) }}{{ c.metric === 'skill_xp' ? ` in ${c.skill}` : '' }}</p>
        </div>
      </section>
      <section v-else-if="c.status === 'finished'" class="card cmt-winner is-none">{{ nobodyText(c) }} in this competition, so there is no winner.</section>
      <section v-else-if="c.status === 'cancelled'" class="card cmt-winner is-none">This competition was cancelled.</section>

      <!-- The standings -->
      <section class="card clan-card" aria-labelledby="cmt-board-h">
        <header class="dash-card-head">
          <h2 id="cmt-board-h" class="sec-title">{{ c.status === 'finished' ? 'Final standings' : 'Leaderboard' }}</h2>
          <span v-if="c.status === 'running'" class="dash-hint">{{ gainedLead }} since {{ startText }}</span>
          <span v-else-if="c.status === 'finished'" class="dash-hint">{{ gainedLead }} from {{ startText }} to {{ endText }}</span>
        </header>

        <p v-if="!rows.length" class="dash-empty">Nobody is taking part.</p>
        <ol v-else class="cmt-board">
          <li v-for="r in rows" :key="r.username" class="cmt-row" :class="{ 'is-top': r.rank === 1 && r.gain > 0 && !r.pending }">
            <span class="cmt-rank" :class="`is-${Math.min(r.rank, 4)}`">{{ r.rank }}</span>
            <RouterLink class="tav-link" :to="profileRoute(r)" :aria-label="`Open ${r.displayName}'s profile`"><ThemedAvatar frame="clan-avatar" :name="r.username" /></RouterLink>
            <div class="cmt-who">
              <span class="clan-name">
                <RouterLink :to="profileRoute(r)">{{ r.displayName }}</RouterLink>
                <span v-if="r.joinedLate" class="clan-chip" tabindex="0" :title="joinedTitle(r)" :aria-label="joinedTitle(r)">Joined late</span>
              </span>
              <span class="cmt-bar" aria-hidden="true"><i :style="{ width: barWidth(r) }" /></span>
              <!-- Where their XP came from: the skills they gained most in -->
              <span v-if="topSkills(r).length" class="cmt-skills">
                <span v-for="s in topSkills(r)" :key="s.skill" class="cmt-gain" :title="`${s.skill}: +${s.gain.toLocaleString('en-US')} XP`">
                  <img :src="skillIconSrc(s.skill)" alt="" width="16" height="16" />{{ s.skill }} <b>+{{ formatXp(s.gain) }}</b>
                </span>
                <span v-if="moreSkills(r) > 0" class="cmt-skill-more">and {{ moreSkills(r) }} more</span>
              </span>
            </div>
            <div class="cmt-score">
              <template v-if="r.pending"><small>{{ c.status === 'scheduled' ? 'Starting soon' : 'Waiting for a start' }}</small></template>
              <template v-else>
                <b :class="{ 'stat-gain': r.gain > 0 }">{{ r.gain > 0 ? (activityRace ? gainText(c, r.gain) : `+${formatXp(r.gain)}`) : '0' }}</b>
                <small v-if="r.gap > 0">{{ formatXp(r.gap) }} behind</small>
                <small v-else-if="r.gap === 0 && r.gain > 0">tied</small>
              </template>
            </div>
          </li>
        </ol>
        <p class="clan-note">{{ note }}</p>
      </section>

      <!-- Taking part: joining in, and bringing others -->
      <section v-if="showJoin" class="card clan-card cmt-join" aria-labelledby="cmt-join-h">
        <header class="dash-card-head">
          <h2 id="cmt-join-h" class="sec-title">{{ openJoin ? (isOpen ? 'Join the race' : 'Join the next race') : 'Take part' }}</h2>
        </header>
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

      <!-- Who is gaining in which skill -->
      <section v-if="bySkill.length" class="card clan-card" aria-labelledby="cmt-skills-h">
        <header class="dash-card-head">
          <h2 id="cmt-skills-h" class="sec-title">Gains by skill</h2>
          <span class="dash-hint">Who gained the most in each skill</span>
        </header>
        <ol class="cmt-byskill">
          <li v-for="k in shownSkills" :key="k.skill">
            <span class="cmt-bs-skill"><img :src="skillIconSrc(k.skill)" alt="" width="22" height="22" /><b>{{ k.skill }}</b></span>
            <span class="cmt-bs-who">
              <template v-for="(g, i) in k.gainers.slice(0, 3)" :key="g.username">
                <span :class="{ 'is-lead': i === 0 }"><RouterLink :to="profileRoute(g)">{{ g.displayName }}</RouterLink> <b :class="{ 'stat-gain': i === 0 }">+{{ formatXp(g.gain) }}</b></span>
              </template>
              <span v-if="k.gainers.length > 3" class="cmt-skill-more">and {{ k.gainers.length - 3 }} more</span>
            </span>
          </li>
        </ol>
        <button v-if="bySkill.length > SKILLS_SHOWN" class="btn-text cmt-bs-more" type="button" @click="allSkills = !allSkills">{{ allSkills ? 'Show fewer skills' : `Show all ${bySkill.length} skills` }}</button>
        <p class="clan-note">Worked out from each player's hiscores at the start and now, so a skill appears once someone has gained XP in it.</p>
      </section>

      <!-- Who won before -->
      <section v-if="history.length" class="card clan-card" aria-labelledby="cmt-past-h">
        <header class="dash-card-head">
          <h2 id="cmt-past-h" class="sec-title">Past winners</h2>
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
import PageSkeleton from '@/components/PageSkeleton.vue'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import ThemedAvatar from '@/components/ThemedAvatar.vue'
import ClanAskToJoin from '@/components/clans/ClanAskToJoin.vue'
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

async function load() {
  try {
    data.value = await competitionsApi.get(route.params.id)
    notFound.value = false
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
  tick = setInterval(() => (now.value = Date.now()), 15_000)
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
  const mins = Math.max(Math.floor(ms / 60_000), 0)
  const days = Math.floor(mins / 1440)
  const hours = Math.floor((mins % 1440) / 60)
  const minutes = mins % 60
  const parts = [
    ...(days ? [{ unit: days === 1 ? 'day' : 'days', value: days }] : []),
    { unit: hours === 1 ? 'hour' : 'hours', value: hours },
    ...(days ? [] : [{ unit: minutes === 1 ? 'min' : 'mins', value: minutes }]),
  ]
  return { label, parts }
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
const top = computed(() => Math.max(...rows.value.map((r) => r.gain), 0))
const barWidth = (r) => (top.value > 0 && !r.pending ? `${Math.max((r.gain / top.value) * 100, r.gain > 0 ? 3 : 0)}%` : '0%')

// The skills each entrant gained the most in (the three biggest), and how many more they gained in.
const TOP_SKILLS = 3
const gainsOf = (r) => Object.entries(r.skillGains || {}).map(([skill, gain]) => ({ skill, gain })).sort((a, b) => b.gain - a.gain || a.skill.localeCompare(b.skill))
const topSkills = (r) => gainsOf(r).slice(0, TOP_SKILLS)
const moreSkills = (r) => Math.max(gainsOf(r).length - TOP_SKILLS, 0)
// Every skill anyone gained in, biggest total first, with the players who gained in it, biggest first.
const SKILLS_SHOWN = 8
const allSkills = ref(false)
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
const shownSkills = computed(() => (allSkills.value ? bySkill.value : bySkill.value.slice(0, SKILLS_SHOWN)))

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
