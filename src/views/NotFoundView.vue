<template>
  <div class="nf">
    <section class="nf-hero" aria-labelledby="nf-h">
      <p class="nf-eyebrow">Error 404</p>
      <div class="nf-digits" aria-hidden="true">
        <span>4</span>
        <span class="nf-zero-wrap">
          <i :key="`r${pulse}`" class="nf-ring" />
          <button type="button" class="nf-zero" :class="`is-${verdict.kind || 'idle'}`" tabindex="-1" @click="tap">0</button>
        </span>
        <span>4</span>
      </div>
      <h1 id="nf-h">This page wandered off</h1>
      <p class="nf-quip" aria-live="off">{{ quip }}</p>

      <div class="nf-game">
        <button type="button" class="btn btn-primary nf-tap" @click="tap">Tap on the tick</button>
        <p class="nf-score" role="status" aria-live="polite">
          <b v-if="verdict.kind" :class="`is-${verdict.kind}`">{{ verdict.text }}</b>
          <span v-else>The 0 pulses once every game tick (0.6 seconds). Tap it, or the button, in time with the pulse.</span>
          <span v-if="streak || best" class="nf-streak">Streak {{ streak }} · Best {{ best }}</span>
        </p>
      </div>
    </section>

    <section class="nf-find" aria-labelledby="nf-find-h">
      <h2 id="nf-find-h">Lost? Track a player instead</h2>
      <p class="nf-lede">Type an OSRS name and we start tracking it, or open one we already know.</p>
      <div class="nf-search"><NavSearch /></div>
      <p class="nf-links">
        <RouterLink to="/">Home</RouterLink>
        <RouterLink to="/planner">Account Planner</RouterLink>
        <RouterLink to="/calculators">Skill calculators</RouterLink>
        <RouterLink to="/methods">Training methods</RouterLink>
        <RouterLink to="/items">GE prices</RouterLink>
        <RouterLink to="/leaderboard">Leaderboards</RouterLink>
        <button type="button" class="nf-surprise" @click="surprise">Surprise me <span aria-hidden="true">🎲</span></button>
      </p>
    </section>
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import '@/assets/css/not-found.css'
import NavSearch from '@/components/NavSearch.vue'
import { setPageMeta } from '@/utils/pageMeta'

setPageMeta({ title: 'Page not found', description: 'This page does not exist on TickGains.', path: '/', noindex: true })

const router = useRouter()

// The 0 pulses once a game tick. Tapping it on the beat keeps a streak; the best one is kept in this browser.
const BEAT = 600
const PERFECT = 110
const GOOD = 220
const BEST_KEY = 'tg-404-best'
const pulse = ref(0)
const streak = ref(0)
const best = ref(0)
const verdict = ref({ kind: '', text: '' })
let beatAt = 0
let timer = null
try {
  best.value = Math.max(0, Number(localStorage.getItem(BEST_KEY)) || 0)
} catch {
  /* private mode: the best just is not kept */
}

onMounted(() => {
  beatAt = performance.now()
  timer = setInterval(() => {
    beatAt = performance.now()
    pulse.value++
  }, BEAT)
})
onBeforeUnmount(() => clearInterval(timer))

const QUIPS = [
  'Someone dropped this page in the Wilderness. It is not coming back.',
  'Tried to find it. Got a 1 in 5,000 drop of nothing.',
  'This page is at the bank, probably. It forgot to tell anyone.',
  'Lost your page? Try the Lumbridge cow. It knows things.',
  'The page is on a different world. Hop and check.',
  'It was here a tick ago. Then it was not.',
  'This address needs 99 Typing. Or a link without a typo.',
  'Page not found. Please do not ask in Grand Exchange chat.',
  'You found a page that does not exist. That is rarer than a pet.',
  'Hiscores update on logout. This page updated on log-away.',
]
const quip = ref(QUIPS[Math.floor(Math.random() * QUIPS.length)])
const nextQuip = () => {
  let q
  do q = QUIPS[Math.floor(Math.random() * QUIPS.length)]
  while (q === quip.value)
  quip.value = q
}

const REACTIONS = {
  perfect: ['Perfect tick!', 'On the tick!', 'Frame perfect!'],
  good: ['Good tap', 'Nice, nearly on it', 'Close enough'],
  miss: ['Missed the tick', 'Too early or too late', 'Off by a tick'],
}
const pickOf = (list) => list[Math.floor(Math.random() * list.length)]

function tap() {
  const since = performance.now() - beatAt
  const off = Math.min(since, BEAT - since)
  const kind = off <= PERFECT ? 'perfect' : off <= GOOD ? 'good' : 'miss'
  if (kind === 'miss') {
    streak.value = 0
    nextQuip()
  } else {
    streak.value += kind === 'perfect' ? 2 : 1
    if (streak.value > best.value) {
      best.value = streak.value
      try {
        localStorage.setItem(BEST_KEY, String(best.value))
      } catch {
        /* not kept */
      }
    }
  }
  // A new object each tap so the 0 plays its reaction again even for the same result twice in a row.
  verdict.value = { kind, text: pickOf(REACTIONS[kind]) }
}

// Somewhere to go: a page picked at random.
const PLACES = ['/planner', '/calculators', '/methods', '/items', '/leaderboard', '/discover', '/clans', '/quests', '/wrapped', '/resolutions']
function surprise() {
  router.push(PLACES[Math.floor(Math.random() * PLACES.length)])
}
</script>
