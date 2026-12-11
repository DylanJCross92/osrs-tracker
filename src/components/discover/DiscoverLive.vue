<!-- The newest activity in one slim line near the top, so the page is seen to be moving before anyone scrolls. The full feed is further down.
     News that arrives while the page is open drops in at the front. Between news, other players from the last day take a turn there, each with
     the time it really happened. It holds still under the mouse or keyboard focus, so a line does not move as it is being clicked. -->
<template>
  <section
    v-if="shown.length"
    class="dsc-now"
    aria-label="The latest activity"
    @pointerenter="(e) => e.pointerType !== 'touch' && (hovered = true)"
    @pointerleave="hovered = false"
    @focusin="focused = true"
    @focusout="focused = false"
  >
    <h2><span :key="arrived" class="disc-live-dot" aria-hidden="true" />Just happened</h2>
    <TransitionGroup name="dsc-now" tag="ul">
      <li v-for="g in shown" :key="g.key" :class="[g.kind, { arrived: g.key === arrived, fresh: news.has(g.key) }]">
        <RouterLink :to="{ name: 'playerDetail', params: { username: g.username } }">
          <!-- The player's picture, with what it was about on its corner. -->
          <span class="dsc-now-pic" aria-hidden="true">
            <span class="dsc-now-face"><PlayerAvatar :name="g.username" /></span>
            <span class="dsc-now-icon">
              <img v-if="skillOf(g)" :src="skillIconSrc(skillOf(g))" alt="" width="15" height="15" />
              <span v-else class="dsc-now-glyph" :class="g.kind">{{ g.kind === 'gain' ? '▲' : '★' }}</span>
            </span>
          </span>
          <span class="dsc-now-body">
            <span class="dsc-now-who"><b>{{ g.displayName }}</b><time>{{ ago(g.at) }}</time></span>
            <span class="dsc-now-text">
              <template v-if="g.levels.length">{{ g.maxes.length && g.maxes.length === g.levels.length ? 'hit ' : 'reached ' }}<em :class="{ gold: g.maxes.length }">{{ levelsText(g) }}</em></template>
              <template v-else-if="g.gain">gained <em class="stat-gain">+{{ formatXp(g.gain.xp) }} XP</em></template>
              <template v-else>unlocked <em class="gold">{{ g.milestones[0]?.title }}</em></template>
            </span>
          </span>
        </RouterLink>
      </li>
    </TransitionGroup>
    <button type="button" class="dsc-now-all" @click="$emit('all')">All activity&nbsp;↓</button>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import { groupActivity, levelsText } from '@/utils/activityGroups'
import { formatXp, skillIconSrc } from '@/utils/osrsSkills'

const props = defineProps({
  events: { type: Array, default: () => [] }, // the feed's events, newest first
  ago: { type: Function, required: true },
})
defineEmits(['all'])

const SHOWN = 3
// Who can take a turn: players from the last day, or the newest dozen on a quiet one.
const RESERVE_MS = 24 * 3_600_000
const RESERVE_LEAST = 12
const FIRST_MS = 4000
const TURN_MS = [5000, 9000]
// News: how soon it drops in, how far apart when several come at once, and how many wait (the newest are kept).
const NEWS_MS = 1200
const NEWS_GAP_MS = 2500
const NEWS_MOST = 6
// News this young is marked as new; older (a copy kept from an earlier visit being caught up) just drops in.
const NEW_FOR_MS = 10 * 60_000

// The newest line of each player: one busy player does not fill the whole row.
const lines = computed(() => {
  const seen = new Set()
  return groupActivity(props.events).filter((g) => !seen.has(g.username) && seen.add(g.username))
})
const timeOf = (g) => new Date(g.at).getTime() || 0

const shown = ref([])
const arrived = ref('')
const news = ref(new Set())
const hovered = ref(false)
const focused = ref(false)
const still = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

const turns = new Map() // username -> times on the line, so everyone gets a go before anyone repeats
const known = new Set()
let newest = 0
let waiting = []
let timer = null

function schedule(ms) {
  clearTimeout(timer)
  timer = setTimeout(next, ms)
}
const turnGap = () => TURN_MS[0] + Math.random() * (TURN_MS[1] - TURN_MS[0])

// Someone from the reserve who is not on the line, among those who have had the fewest turns.
function takeTurn() {
  const on = new Set(shown.value.map((g) => g.username))
  const idle = lines.value.filter((g, i) => !on.has(g.username) && (i < RESERVE_LEAST || Date.now() - timeOf(g) < RESERVE_MS))
  const fewest = Math.min(...idle.map((g) => turns.get(g.username) || 0))
  const pick = idle.filter((g) => (turns.get(g.username) || 0) === fewest)
  return pick[Math.floor(Math.random() * pick.length)]
}

function next() {
  if (hovered.value || focused.value || document.hidden) return schedule(2000)
  const fresh = waiting.shift()
  // With motion turned down, the line changes only when there is real news.
  const g = fresh || (still ? null : takeTurn())
  if (g) {
    shown.value = [g, ...shown.value.filter((s) => s.username !== g.username)].slice(0, SHOWN)
    turns.set(g.username, (turns.get(g.username) || 0) + 1)
    arrived.value = g.key
    if (fresh && Date.now() - timeOf(g) < NEW_FOR_MS) news.value = new Set([...news.value, g.key])
  }
  schedule(waiting.length ? NEWS_GAP_MS : turnGap())
}

watch(
  lines,
  (list) => {
    const added = shown.value.length ? list.filter((g) => !known.has(g.key) && timeOf(g) > newest) : []
    for (const g of list) {
      known.add(g.key)
      newest = Math.max(newest, timeOf(g))
    }
    if (!shown.value.length) {
      shown.value = list.slice(0, SHOWN)
      shown.value.forEach((g) => turns.set(g.username, 1))
      if (list.length) schedule(FIRST_MS)
      return
    }
    // What is on the line takes the newer copy of itself (a changed name or an added level).
    shown.value = shown.value.map((s) => list.find((g) => g.key === s.key) || s)
    if (!added.length) return
    // Oldest first, so the newest lands last and ends up in front.
    waiting = [...waiting, ...added.reverse()].slice(-NEWS_MOST)
    schedule(NEWS_MS)
  },
  { immediate: true },
)
onBeforeUnmount(() => clearTimeout(timer))

const skillOf = (g) => g.levels[0]?.skill || g.single?.skill || ''
</script>
