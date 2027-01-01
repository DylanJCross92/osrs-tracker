<template>
  <div class="lb">
    <header class="lb-top">
      <h1>{{ isHardcore ? 'Hardcore Worlds leaderboards' : 'Leaderboards' }}</h1>
      <!-- Always here, so the toggle beside it keeps its place while the board loads (the line pushes it to the right). -->
      <span class="lb-updated" :class="{ 'lb-sk': !data.generatedAt }" :aria-hidden="data.generatedAt ? undefined : 'true'">{{ data.generatedAt ? `${people(players.length)} · updated ${ago(data.generatedAt)}` : '000 characters · updated just now' }}</span>
      <div class="ws-tabs" role="group" aria-label="Which characters">
        <button type="button" :class="{ on: !isHardcore }" :aria-pressed="!isHardcore" @click="setWorld('main')">Main</button>
        <button type="button" :class="{ on: isHardcore }" :aria-pressed="isHardcore" @click="setWorld('hardcore')">Hardcore Worlds</button>
      </div>
    </header>

    <!-- The board is described in a sentence, and each underlined part of it can be changed. -->
    <div class="lb-ask">
      <p class="lb-sentence">
        {{ words[0] }}
        <BoardWord name="metric" label="Rank by" :text="words[1]" :model-value="metric" :groups="metricGroups" @update:model-value="metric = $event" />
        <template v-if="usesSkill">
          in
          <BoardWord name="skill" label="Skill" layout="grid" :text="skill === 'Overall' ? 'all skills' : skill" :icon="skillIconSrc(skill)" :model-value="skill" :groups="skillGroups" @update:model-value="skill = $event" />
        </template>
        <template v-if="metric === 'gains'">
          {{ ' ' }}<BoardWord name="period" label="Time window" :text="periodWord" :model-value="period" :groups="periodGroups" @update:model-value="setPeriod" />
        </template>
        <template v-if="metric === 'boss' && activity">
          for
          <BoardWord name="activity" label="Bosses and clues" searchable :text="activityLabel(activity)" :icon="activityIcon(activity) || ''" :model-value="activity" :groups="activityGroups" @update:model-value="activity = $event" />
        </template>
      </p>
      <p class="lb-among">
        among
        <template v-if="!isHardcore">
          <BoardWord name="type" label="Account type" :text="typeWord" :model-value="type" :groups="filterGroups('type')" @update:model-value="type = $event" />
          with
        </template>
        <BoardWord name="build" label="Build" :text="buildWord" :model-value="build" :groups="filterGroups('build')" @update:model-value="build = $event" />
        <!-- Only for an account that has friends -->
        <template v-if="hasFriends && !isHardcore">
          from
          <BoardWord name="circle" label="Who" :text="circleWord" :model-value="circle" :groups="circleGroups" @update:model-value="circle = $event" />
        </template>
        <CopyButton class="lb-copy" :action="copyLink">Copy link</CopyButton>
      </p>
    </div>

    <div class="lb-split">
      <section class="lb-board" :aria-label="title">
        <!-- Above the board, so nothing comes between first place and second. -->
        <div class="lb-tools">
          <div class="lb-place" aria-live="polite">
            <template v-if="ready && place">
              <span v-if="place.rank" class="lb-place-rank">#{{ place.rank.toLocaleString('en-US') }}</span>
              <p><b>{{ place.head }}</b><small v-if="place.text">{{ place.text }}</small></p>
              <button v-if="place.action" type="button" class="lb-link" @click="place.action.run">{{ place.action.label }}</button>
              <button v-if="focus && !same(focus, viewer)" type="button" class="lb-link is-quiet" @click="focus = ''">Clear</button>
            </template>
            <p v-else><small>Find a player to see where they stand on this board.</small></p>
          </div>
          <BoardNameBox :players="players" :hardcore="isHardcore" @found="show" @added="added" />
        </div>

        <PageSkeleton v-if="loading" kind="leaderboard" />
        <p v-else-if="error" class="empty-hint">{{ error }}</p>
        <p v-else-if="!ready" class="empty-hint">Loading {{ metric === 'boss' ? 'the scores' : skill }}…</p>
        <template v-else>
          <div v-if="!rows.length" class="lb-empty">
            <p>{{ emptyHead }}</p>
            <p v-if="emptyNote" class="lb-empty-note">{{ emptyNote }}</p>
            <button v-if="filtered" type="button" class="lb-more" @click="showEveryone">Show everyone</button>
          </div>
          <div v-else-if="!scoring" class="lb-empty">
            <p>{{ nothingYet }}</p>
            <button v-if="metric === 'gains' && period !== 'month'" type="button" class="lb-more" @click="setPeriod(period === 'day' ? 'week' : 'month')">Look at the last {{ period === 'day' ? 7 : 30 }} days</button>
          </div>

          <ol v-if="champion || listed.length" class="lb-rows">
            <li v-if="champion" class="lb-champ" :class="{ 'lb-me': same(champion.p.username, focus) }" :data-user="champion.p.username.toLowerCase()">
              <RouterLink class="lb-row" :to="profileTo(champion.p)" @click="clicked(champion)">
                <span class="lb-rank">
                  <svg viewBox="0 0 24 16" width="24" height="16" fill="currentColor" aria-hidden="true"><path d="M2 15L0 3l6.5 4.5L12 0l5.5 7.5L24 3l-2 12z" /></svg>
                  1
                </span>
                <span class="lb-av"><PlayerAvatar :name="champion.p.username" /></span>
                <span class="lb-who lb-champ-name">
                  <small>{{ crowd === 'Everyone' ? 'Leading everyone' : `Leading ${crowd.toLowerCase()}` }}</small>
                  <span class="lb-name">{{ champion.p.displayName }}<PlayerBadge :label="champion.p.badge" :claimed="champion.p.claimed" /><RelationMark :name="champion.p.username || champion.p.displayName" /><HardcoreTag v-if="isHardcore" short /></span>
                  <BoardDetail :player="champion.p" :detail="detailOf(champion.p, view)" />
                </span>
                <span class="lb-bar" aria-hidden="true"><i style="width: 100%" /></span>
                <span class="lb-figure lb-champ-figure"><strong>{{ valueText(champion, view, { short: true }) }}</strong><small>{{ lead }}</small></span>
              </RouterLink>
            </li>
            <li v-for="r in listed" :key="r.p.id" :class="[`p${r.rank}`, { 'lb-me': same(r.p.username, focus), 'is-none': r.rank > scoring }]" :data-user="r.p.username.toLowerCase()">
              <RouterLink class="lb-row" :to="profileTo(r.p)" @click="clicked(r)">
                <span class="lb-rank">{{ r.rank > scoring ? '–' : r.rank.toLocaleString('en-US') }}</span>
                <span class="lb-av"><PlayerAvatar :name="r.p.username" /></span>
                <span class="lb-who">
                  <span class="lb-name">{{ r.p.displayName }}<PlayerBadge :label="r.p.badge" :claimed="r.p.claimed" /><RelationMark :name="r.p.username || r.p.displayName" /><HardcoreTag v-if="isHardcore" short /></span>
                  <BoardDetail :player="r.p" :detail="detailOf(r.p, view)" />
                </span>
                <span class="lb-bar" aria-hidden="true"><i :style="{ width: `${(r.value / max) * 100}%` }" /></span>
                <span class="lb-figure"><span class="lb-value">{{ valueText(r, view) }}</span><small v-if="r.rank <= scoring && champion">{{ behind(r) }}</small></span>
              </RouterLink>
            </li>
          </ol>

          <div v-if="shownCount < rows.length" class="lb-foot">
            <button type="button" class="lb-more" @click="showMore">{{ shownCount < scoring ? `Show more (${(rows.length - shownCount).toLocaleString('en-US')} left)` : `Show the ${(rows.length - shownCount).toLocaleString('en-US')} with nothing yet` }}</button>
          </div>
        </template>
      </section>

      <BoardKinds :groups="kinds" :view="view" :ready="ready" @pick="narrow" />
    </div>
  </div>
</template>

<script setup>
import '@/assets/css/leaderboard.css'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CopyButton from '@/components/CopyButton.vue'
import HardcoreTag from '@/components/HardcoreTag.vue'
import PageSkeleton from '@/components/PageSkeleton.vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import PlayerBadge from '@/components/PlayerBadge.vue'
import RelationMark from '@/components/RelationMark.vue'
import BoardDetail from '@/components/leaderboard/BoardDetail.vue'
import BoardKinds from '@/components/leaderboard/BoardKinds.vue'
import BoardWord from '@/components/leaderboard/BoardWord.vue'
import BoardNameBox from '@/components/leaderboard/BoardNameBox.vue'
import { playersApi } from '@/api/players'
import { useDiscoverSkills } from '@/composables/useDiscoverSkills'
import { useFriendCircle } from '@/composables/useFriends'
import { useViewerName } from '@/composables/useViewerLine'
import { activityIcon, activityLabel } from '@/utils/hiscoreActivities'
import { BUILD_FILTERS, METRICS, METRIC_WORDS, PERIODS, TYPES, accountTags, activityChoices, boardCrowd, boardTitle, detailOf, gapText, kindLeaders, matchesBuild, matchesType, rankPlayers, scoringCount, standingOf, valueText } from '@/utils/leaderboard'
import { setPageMeta } from '@/utils/pageMeta'
import { SKILL_NAMES, skillIconSrc } from '@/utils/osrsSkills'
import { formatRelative } from '@/utils/time'
import { track } from '@/utils/analytics'

const PAGE = 25

setPageMeta({
  title: 'OSRS Leaderboards',
  description: 'OSRS leaderboards for every kind of account: ironman, hardcore, ultimate, level 3 skillers, pures, zerkers and free-to-play. XP gains, total XP, total level, bosses and clues.',
  path: '/leaderboard',
})

const route = useRoute()
const router = useRouter()

// State lives in the URL so any board can be shared as a link.
const pick = (v, allowed, fallback) => (allowed.includes(v) ? v : fallback)
const keys = (list) => list.map((x) => x.key)
const world = ref(route.query.world === 'hardcore' ? 'hardcore' : 'main')
const isHardcore = computed(() => world.value === 'hardcore')
const shownMetrics = computed(() => METRICS.filter((m) => !m.hardcore || isHardcore.value))
const metric = ref(pick(route.query.mode, keys(shownMetrics.value), 'gains'))
const period = ref(pick(route.query.period, keys(PERIODS), 'day'))
const skill = ref(pick(route.query.skill, ['Overall', ...SKILL_NAMES], 'Overall'))
const type = ref(world.value === 'hardcore' ? 'all' : pick(route.query.type, keys(TYPES), 'all'))
const build = ref(pick(route.query.build, keys(BUILD_FILTERS), 'all'))
const activity = ref(typeof route.query.activity === 'string' ? route.query.activity : '')
// 'friends' narrows the board to you and your friends (only for an account that has friends; anyone else's link just shows everyone).
const circle = ref(route.query.who === 'friends' ? 'friends' : 'all')
const { available: hasFriends, waiting: friendsWaiting, has: inCircle } = useFriendCircle()
const friendsOnly = computed(() => circle.value === 'friends' && hasFriends.value && !isHardcore.value)
// The player picked out on the board: from a shared link, or from the name box.
const focus = ref(typeof route.query.u === 'string' ? route.query.u : '')
let periodTouched = !!route.query.period

const usesSkill = computed(() => metric.value === 'gains' || metric.value === 'xp')

const query = computed(() => {
  const q = { mode: metric.value }
  if (usesSkill.value) q.skill = skill.value
  if (metric.value === 'gains') q.period = period.value
  if (metric.value === 'boss' && activity.value) q.activity = activity.value
  if (isHardcore.value) q.world = 'hardcore'
  if (type.value !== 'all') q.type = type.value
  if (build.value !== 'all') q.build = build.value
  if (friendsOnly.value) q.who = 'friends'
  if (focus.value) q.u = focus.value
  return q
})
watch(query, (q) => router.replace({ query: q }))
watch([metric, period, skill, type, build, activity, world, friendsOnly], () => {
  limit.value = 0
  track('leaderboard_view', { mode: metric.value, period: period.value, skill: skill.value, account: type.value, build: build.value, who: friendsOnly.value ? 'friends' : 'everyone' })
})

function setPeriod(key) {
  periodTouched = true
  period.value = key
}
function setWorld(next) {
  if (world.value === next) return
  world.value = next
  type.value = 'all'
  focus.value = ''
  if (!shownMetrics.value.some((m) => m.key === metric.value)) metric.value = 'gains'
  loading.value = true
  data.value = { players: [] }
  load(true)
}
function showEveryone() {
  type.value = 'all'
  build.value = 'all'
  circle.value = 'all'
}

// ---------- the players ----------
const data = ref({ players: [] })
const loading = ref(true)
const error = ref('')
// Per-skill figures are fetched when a skill is picked (see useDiscoverSkills).
const { players, ready: skillReady, need: needSkill, refresh: refreshSkills } = useDiscoverSkills(data)
watch(skill, (s) => needSkill(s))
async function load(initial = false) {
  try {
    data.value = await playersApi.discover(world.value)
    error.value = ''
    if (initial) needSkill(skill.value)
    else refreshSkills([skill.value])
  } catch {
    if (initial) error.value = 'Could not load the leaderboards right now.'
  } finally {
    loading.value = false
  }
}
// If nobody has gained anything today, open on the 7-day window instead of an empty board.
watch(players, (list) => {
  if (!periodTouched && list.length && !list.some((p) => p.gains?.day?.xp > 0)) period.value = 'week'
  if (list.length) periodTouched = true
})

// ---------- bosses and clues ----------
const boards = shallowRef([])
const scores = shallowRef({})
const choices = computed(() => activityChoices(boards.value))
async function loadBoards() {
  try {
    boards.value = (await playersApi.activityBoards()).activities
    const known = boards.value.some((a) => a.name === activity.value)
    if (!known) activity.value = choices.value.first
  } catch {
    /* asked again at the next refresh */
  }
}
async function loadScores(name) {
  if (!name) return
  try {
    const board = await playersApi.activityBoard(name)
    scores.value = { ...scores.value, [name]: board.players }
  } catch {
    /* asked again at the next refresh */
  }
}
const boardsAsked = ref(false)
watch(metric, async (m) => {
  if (m !== 'boss') return
  if (!boards.value.length) await loadBoards()
  boardsAsked.value = true
}, { immediate: true })
watch([metric, activity], () => metric.value === 'boss' && !scores.value[activity.value] && loadScores(activity.value), { immediate: true })

// ---------- the board ----------
const now = ref(Date.now())
const view = computed(() => ({ metric: metric.value, period: period.value, skill: skill.value, activity: activity.value, scores: scores.value[activity.value] || {}, now: now.value }))
const ready = computed(() => {
  if (loading.value || error.value) return false
  // A board opened on your friends waits until they are known.
  if (circle.value === 'friends' && friendsWaiting.value) return false
  if (metric.value === 'boss') return Boolean(scores.value[activity.value]) || (boardsAsked.value && !boards.value.length)
  return !usesSkill.value || skillReady(skill.value)
})
const filtered = computed(() => type.value !== 'all' || build.value !== 'all' || friendsOnly.value)
// Every account type and build with whoever leads it; the words in the headline take their counts from here.
// The players on the board: everyone, or you and your friends.
const pool = computed(() => (friendsOnly.value ? players.value.filter((p) => inCircle(p.username)) : players.value))
const leaders = computed(() => kindLeaders(pool.value, view.value, { type: type.value, build: build.value }))
const kinds = computed(() => [
  // Hardcore Worlds characters are all one account type.
  ...(isHardcore.value ? [] : [{ key: 'type', label: 'Account', chosen: type.value, kinds: leaders.value.type }]),
  { key: 'build', label: 'Build', chosen: build.value, kinds: leaders.value.build },
])
/** Picked from the list beside (on a phone, below) the board: if the headline has scrolled away, come back to it to see what changed. */
async function narrow(group, key) {
  ;(group === 'type' ? type : build).value = key
  await nextTick()
  const headline = document.querySelector('.lb-ask')
  if (headline && headline.getBoundingClientRect().bottom < 0) headline.scrollIntoView?.({ block: 'start' })
}
// Ranks are within the group on screen.
const rows = computed(() => rankPlayers(pool.value.filter((p) => matchesType(p, type.value) && matchesBuild(p, build.value)), view.value))
const scoring = computed(() => scoringCount(rows.value, metric.value))
const max = computed(() => Math.max(rows.value[0]?.value || 0, 1))

// Those with nothing to show stay folded away until asked for.
const limit = ref(0)
const shownCount = computed(() => Math.min(rows.value.length, limit.value || Math.min(PAGE, scoring.value)))
const champion = computed(() => (scoring.value ? rows.value[0] : null))
const listed = computed(() => rows.value.slice(champion.value ? 1 : 0, shownCount.value))
const lead = computed(() => {
  const next = scoring.value > 1 ? rows.value[1] : null
  if (!next) return 'Only one so far'
  const gap = champion.value.value - next.value
  return gap ? `${gapText(gap, view.value)} ahead` : 'Level with second'
})
const behind = (row) => {
  const gap = champion.value.value - row.value
  return gap ? `${gapText(gap, view.value)} behind` : 'level with first'
}
function showMore() {
  limit.value = shownCount.value + PAGE
  track('leaderboard_show_more')
}

const title = computed(() => boardTitle(view.value))
const crowd = computed(() => boardCrowd({ type: type.value, build: build.value, friends: friendsOnly.value }))
const emptyHead = computed(() => (friendsOnly.value ? 'None of you or your friends are in this group yet.' : `No ${crowd.value === 'Everyone' ? 'players' : crowd.value.toLowerCase()} tracked yet.`))

// ---------- the headline ----------
const words = computed(() => METRIC_WORDS[metric.value])
const PERIOD_WORDS = { day: 'today', week: 'over 7 days', month: 'over 30 days' }
const METRIC_NOTES = { gains: 'XP gained', xp: 'Total XP', level: 'Total level', boss: 'Bosses and clues', life: 'Longest life', resets: 'Most resets' }
const periodWord = computed(() => PERIOD_WORDS[period.value])
const typeWord = computed(() => TYPES.find((t) => t.key === type.value)?.words || 'all accounts')
const circleWord = computed(() => (circle.value === 'friends' ? 'you and your friends' : 'everyone'))
const circleGroups = computed(() => one([
  { key: 'all', label: 'Everyone', count: loading.value ? undefined : players.value.length },
  { key: 'friends', label: 'You and your friends', count: loading.value ? undefined : players.value.filter((p) => inCircle(p.username)).length },
]))
const buildWord = computed(() => BUILD_FILTERS.find((b) => b.key === build.value)?.words || 'any build')
const one = (items) => [{ label: '', items }]
const metricGroups = computed(() => one(shownMetrics.value.map((m) => ({ key: m.key, label: METRIC_NOTES[m.key] }))))
const periodGroups = one(PERIODS.map((p) => ({ key: p.key, label: p.label })))
const skillGroups = one(['Overall', ...SKILL_NAMES].map((s) => ({ key: s, label: s === 'Overall' ? 'All skills' : s, icon: skillIconSrc(s) })))
const activityGroups = computed(() => choices.value.groups.map((g) => ({ label: g.label, items: g.items.map((a) => ({ key: a.name, label: activityLabel(a.name), icon: activityIcon(a.name) || '' })) })))
const filterGroups = (key) => one(leaders.value[key].map((k) => ({ key: k.key, label: k.label, count: loading.value ? undefined : k.count })))
const people = (n) => `${n.toLocaleString('en-US')} ${isHardcore.value ? (n === 1 ? 'character' : 'characters') : n === 1 ? 'player' : 'players'}`
const profileTo = (p) => ({ name: 'playerDetail', params: { username: p.username }, ...(isHardcore.value ? { query: { world: 'hardcore' } } : {}) })
const clicked = (r) => track('leaderboard_player_click', { rank: r.rank, mode: metric.value })

const emptyNote = computed(() => {
  if (type.value === 'group') return 'Group ironman has no hiscores of its own: a profile joins this board once its owner claims it and says so.'
  if (['iron', 'hardcore', 'ultimate'].includes(type.value)) return 'Ironmen are picked up from the official ironman hiscores, a few at a time.'
  return build.value === 'all' ? '' : 'Builds are read from a player’s levels, so an account joins as soon as it is tracked.'
})
const nothingYet = computed(() => {
  const what = skill.value === 'Overall' ? '' : `${skill.value} `
  if (metric.value === 'gains') return `Nobody here has gained ${what}XP ${PERIODS.find((p) => p.key === period.value).words} yet.`
  if (metric.value === 'boss') return activity.value ? `Nobody here has a score for ${activityLabel(activity.value)} yet.` : 'No boss or clue scores have been read yet.'
  return 'Nobody here has anything on this board yet.'
})

// ---------- where you stand ----------
const viewer = useViewerName()
const same = (a, b) => Boolean(a) && Boolean(b) && String(a).toLowerCase() === String(b).toLowerCase()
const place = computed(() => {
  const who = focus.value || viewer.value
  if (!who) return null
  const mine = same(who, viewer.value)
  const player = players.value.find((p) => same(p.username, who))
  if (!player) return focus.value ? { rank: 0, head: `${focus.value} is not on these boards yet.`, text: '' } : null
  const name = mine ? 'You' : player.displayName
  const standing = standingOf(rows.value, who, metric.value)
  if (!standing) {
    const kind = accountTags(player).join(', ') || 'Regular account'
    return { rank: 0, head: `${name} ${mine ? 'are' : 'is'} not in this group.`, text: `${kind}.`, action: { label: 'Show everyone', run: () => (showEveryone(), show(who)) } }
  }
  const action = { label: 'Show', run: () => show(who) }
  if (!standing.rank) return { rank: 0, head: `${name} ${mine ? 'are' : 'is'} not ranked here yet.`, text: metric.value === 'gains' ? `No ${skill.value === 'Overall' ? '' : `${skill.value} `}XP ${PERIODS.find((p) => p.key === period.value).words}.` : '', action }
  const behind = !standing.ahead ? 'Leading this board.' : standing.gap ? `${gapText(standing.gap, view.value)} behind ${standing.ahead.p.displayName}.` : `Level with ${standing.ahead.p.displayName}.`
  return { rank: standing.rank, head: `${name} · ${valueText(standing.row, view.value)}`, text: `Of ${standing.of.toLocaleString('en-US')} ranked. ${behind}`, action }
})

/** Picks a player out and brings their row into view, unfolding the list as far as it. */
async function show(username, behavior = 'smooth') {
  focus.value = username
  await nextTick()
  const at = rows.value.findIndex((r) => same(r.p.username, username))
  if (at < 0) return
  if (at >= shownCount.value) limit.value = at + 1
  await nextTick()
  const el = [...document.querySelectorAll('.lb [data-user]')].find((x) => same(x.dataset.user, username))
  el?.scrollIntoView?.({ block: 'center', behavior })
}
async function added(username) {
  focus.value = username
  await load()
  if (players.value.some((p) => same(p.username, username))) show(username)
}
// A shared link goes straight to its player once the board is there (a gliding scroll does not start this soon after a page load).
let arrived = !focus.value
watch(ready, (is) => {
  if (!is || arrived) return
  arrived = true
  show(focus.value, 'auto')
}, { flush: 'post' })

async function copyLink() {
  try {
    await navigator.clipboard.writeText(window.location.href)
    track('leaderboard_copy', { mode: metric.value })
    return true
  } catch {
    return false
  }
}

// ---------- keeping it fresh ----------
let timer = null
let tick = null
onMounted(() => {
  load(true)
  timer = setInterval(() => {
    load()
    if (metric.value === 'boss') loadBoards().then(() => loadScores(activity.value))
  }, 60_000)
  tick = setInterval(() => (now.value = Date.now()), 30_000)
})
onBeforeUnmount(() => {
  clearInterval(timer)
  clearInterval(tick)
})
const ago = (iso) => {
  void now.value
  return iso ? formatRelative(iso) : ''
}
</script>
