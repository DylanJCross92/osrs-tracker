<template>
  <div class="wland">
    <!-- The pitch and the name box -->
    <section class="wl-hero" aria-labelledby="wl-h">
      <span class="wl-twink is-a" aria-hidden="true" /><span class="wl-twink is-b" aria-hidden="true" /><span class="wl-twink is-c" aria-hidden="true" /><span class="wl-twink is-d" aria-hidden="true" /><span class="wl-twink is-e" aria-hidden="true" />

      <div class="wl-copy">
        <h1 id="wl-h">Your OSRS year, <span class="wl-shine">wrapped.</span></h1>
        <p class="wl-sub">Your free OSRS Wrapped, the RuneScape year in review: your XP, levels and 99s as a story you can share.</p>

        <div id="wl-claim" class="wl-claim">
          <PlannerPlayerBox
            v-model:username="typed"
            :player="player"
            :editing="false"
            :looking-up="loading"
            :lookup-error="error"
            :suggestions="suggestions"
            :show-recent="focused && !typed.trim()"
            placeholder="Your OSRS name"
            @submit="submit"
            @change="change"
            @pick="pick"
            @focus="focused = true"
            @blur="onBlur"
          >
            <template #hint>
              <p v-if="loading" class="pt-hint wl-finding"><i class="wl-dot" aria-hidden="true" />Reading your stats and looking for your history…</p>
              <!-- An empty element, so the box does not fall back to its own hint -->
              <span v-else hidden />
            </template>
          </PlannerPlayerBox>
          <button class="btn btn-primary wl-go" type="button" :disabled="loading || (!player && typed.trim().length < 2)" @click="go">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z" /></svg>
            <span>{{ player ? 'Open Wrapped' : 'Show me my year' }}</span>
            <b aria-hidden="true">→</b>
          </button>
        </div>
        <ul class="wl-trust" aria-label="Good to know">
          <li>Free</li>
          <li>No sign-up</li>
          <li>History from Wise Old Man</li>
        </ul>
        <p class="wl-next-year"><RouterLink :to="{ name: 'resolutions' }" @click="track('wrapped_landing_resolutions')">Looking ahead? Plan your {{ nextYear }} OSRS resolutions →</RouterLink></p>
      </div>

      <!-- A taste of the slides: three of the real ones with made-up numbers, tilted like cards on a table -->
      <div class="wl-fan" aria-hidden="true">
        <div v-for="(p, i) in PEEKS" :key="p.slide" class="wl-peek" :class="`is-${i + 1}`">
          <WrappedExampleFrame :slide="p.slide" :name="p.name" :data="example" />
        </div>
      </div>
    </section>

    <!-- What is inside -->
    <section class="wl-sec" aria-labelledby="wl-in">
      <div class="wl-inhead">
        <!-- Whose these are, said outright: made-up figures must never pass for the visitor's own -->
        <h2 id="wl-in">{{ mine ? `${mine.displayName}'s` : 'Example' }} OSRS Year in Review {{ year }}</h2>
        <button v-if="!mine" class="btn btn-ghost wl-see" type="button" @click="player ? open() : toTop()">See yours<b aria-hidden="true">→</b></button>
      </div>
      <WrappedExamples :year="year" :wrapped="mine" :theme="mineTheme" @share="openShare" />
      <WrappedShareModal v-if="mine && shareSlide" :wrapped="mine" :mode="mineMode" :slide="shareSlide" @close="shareSlide = ''" />
    </section>

    <!-- The player types -->
    <section class="wl-sec" aria-labelledby="wl-who">
      <p class="wl-kicker">Who will you be?</p>
      <h2 id="wl-who">Your year earns you a title</h2>
      <p class="wl-lede">Your habits decide it. Do you grind every day, chase one skill, or fit it all in one huge session?</p>
      <WrappedTitles />
    </section>

    <!-- Questions -->
    <section class="wl-sec wl-faq" aria-labelledby="wl-q">
      <p class="wl-kicker">Questions</p>
      <h2 id="wl-q">Good to know</h2>
      <details v-for="f in faq" :key="f.q">
        <summary>{{ f.q }}</summary>
        <p>{{ f.a }}</p>
      </details>
      <p class="wl-more">Looking around first? Here are <RouterLink to="/osrs-wrapped-alternatives">the other ways to see your OSRS year in review</RouterLink>.</p>
    </section>

    <!-- How it works, and where the history comes from -->
    <section class="wl-sec" aria-labelledby="wl-how">
      <p class="wl-kicker">How it works</p>
      <h2 id="wl-how">Three steps. No account.</h2>
      <ol class="wl-steps">
        <li>
          <span class="wl-n">1</span>
          <h3>Type your name</h3>
          <p>Any OSRS player works, yours or a friend's. We read the public hiscores, nothing to log in to.</p>
        </li>
        <li>
          <span class="wl-n">2</span>
          <h3>We find your history</h3>
          <p>Your year is worked out from daily snapshots of your stats. Where those come from depends on whether TickGains has seen you before.</p>
        </li>
        <li>
          <span class="wl-n">3</span>
          <h3>Watch it, share it</h3>
          <p>A story of about a minute, with a picture for every slide. Post one, copy a link, or save an image.</p>
        </li>
      </ol>

      <div class="wl-source">
        <div class="wl-src is-ours">
          <p class="wl-src-k">Already tracked on TickGains</p>
          <h3>Your own snapshots</h3>
          <p>We have been saving your stats every hour while you play, so your Wrapped is built from your real day by day history.</p>
        </div>
        <div class="wl-src-or" aria-hidden="true">or</div>
        <div class="wl-src is-wom">
          <p class="wl-src-k">New to TickGains</p>
          <h3>We pull your history from Wise Old Man</h3>
          <p>If <a href="https://wiseoldman.net" target="_blank" rel="noopener">Wise Old Man</a> has been tracking you regularly this year, we bring that history in the moment you type your name, so your Wrapped covers the year and not just from today. We start tracking you here at the same time.</p>
          <p class="wl-src-fine">History only counts when it was tracked about daily. A patchy record is left out, so the numbers never claim more than we know.</p>
        </div>
      </div>
      <p class="wl-nohist"><b>No history anywhere?</b> No problem. Wrapped counts from the day we start tracking you and says so on the first slide. It gets richer every day you play.</p>
    </section>

    <!-- One more push -->
    <section class="wl-end">
      <h2>Ready to see your {{ year }}?</h2>
      <p>It takes a minute and it is free.</p>
      <button class="btn btn-primary wl-go" type="button" @click="toTop">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z" /></svg>
        <span>Show me my year</span><b aria-hidden="true">→</b>
      </button>
    </section>
  </div>
</template>

<script setup>
import '@/assets/css/dashboard+items+wrapped-landing.css'
import '@/assets/css/wrapped-landing.css'
import '@/assets/css/campfires+wrapped.css'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import PlannerPlayerBox from '@/components/planner/PlannerPlayerBox.vue'
import WrappedExampleFrame from '@/components/wrapped/WrappedExampleFrame.vue'
import WrappedExamples from '@/components/wrapped/WrappedExamples.vue'
import WrappedShareModal from '@/components/wrapped/WrappedShareModal.vue'
import WrappedTitles from '@/components/wrapped/WrappedTitles.vue'
import { cardsApi } from '@/api/cards'
import { playersApi } from '@/api/players'
import { exampleWrapped } from '@/data/wrappedExample'
import { WRAPPED_FAQ, fillYear } from '@/data/wrappedFaq'
import { useTrackerPlayer } from '@/composables/useTrackerPlayer'
import { useWornThemes } from '@/composables/useWornThemes'
import { track } from '@/utils/analytics'
import { setPageMeta } from '@/utils/pageMeta'
import { wrappedSeason } from '@/utils/wrapped'
import { resolutionYear } from '@/utils/resolutionYear'

// A page to hand to people who want to see their year in review: what it is, how the history is found (our own snapshots, or Wise Old Man for
// someone we have not tracked yet), and the same name box as everywhere else. Typing a name (or picking one) adds the player in one step and opens the story.
const router = useRouter()
const year = wrappedSeason().year
const nextYear = resolutionYear()
const faq = fillYear(WRAPPED_FAQ, year)
// The three slides fanned out beside the pitch.
const example = exampleWrapped(year)
const PEEKS = [
  { slide: 'xp', name: 'XP gained' },
  { slide: 'cover', name: 'Wrapped' },
  { slide: 'persona', name: 'Who you are' },
]
setPageMeta({
  title: `OSRS Wrapped ${year}: Your RuneScape Year in Review`,
  description: `Free OSRS Wrapped ${year}, your RuneScape year in review: XP gained, 99s, boss kills, biggest day and streaks as a story to share. Type your name, no sign-up.`,
  path: '/wrapped',
})
const { player, loading, error, load, clear } = useTrackerPlayer()

// The same name box as everywhere else: recent players, typeahead of tracked players, and a name we do not know yet is added in one go.
const typed = ref('')
const focused = ref(false)
const suggestions = ref([])
let suggestTimer = null
watch(typed, (q) => {
  clearTimeout(suggestTimer)
  const term = (q || '').trim()
  if (term.length < 2 || (player.value && term.toLowerCase() === player.value.displayName.toLowerCase())) {
    suggestions.value = []
    return
  }
  suggestTimer = setTimeout(async () => {
    try {
      const rows = await playersApi.search(term)
      if ((typed.value || '').trim() === term) suggestions.value = rows
    } catch {
      suggestions.value = []
    }
  }, 250)
})
onBeforeUnmount(() => clearTimeout(suggestTimer))

// Once we know who is here, the previews become their own cards, each ready to share. Until then, and if their year cannot be read, the examples stay.
const mine = ref(null)
const mineMode = ref('main')
const shareSlide = ref('')
const { theme: wornTheme } = useWornThemes()
const mineTheme = computed(() => (mine.value ? wornTheme(mine.value.username)?.key || '' : ''))
let mineTimer = null
let mineAsk = 0
async function readMine(username, mode, ask, tries = 0) {
  try {
    const res = await cardsApi.getWrapped(username, year, mode)
    if (ask !== mineAsk) return
    // A player added a moment ago has their history imported in the background: ask again shortly.
    if (res?.importing) {
      if (tries < 15) mineTimer = setTimeout(() => readMine(username, mode, ask, tries + 1), 4000)
    } else if (res?.slides?.length > 1) {
      mine.value = res
      mineMode.value = mode
    }
  } catch {
    /* the examples stay */
  }
}
watch(
  () => (player.value ? `${player.value.username}|${player.value.mode === 'hardcore' ? 'hardcore' : 'main'}` : ''),
  (who) => {
    clearTimeout(mineTimer)
    mine.value = null
    shareSlide.value = ''
    const ask = ++mineAsk
    if (who) readMine(...who.split('|'), ask)
  },
  { immediate: true },
)
onBeforeUnmount(() => {
  clearTimeout(mineTimer)
  mineAsk++
})
function openShare(slide) {
  shareSlide.value = slide
  track('wrapped_share_open', { slide })
}

function open() {
  if (!player.value) return
  track('wrapped_landing_go')
  router.push({ name: 'wrapped', params: { username: player.value.username }, query: { year, ...(player.value.mode === 'hardcore' ? { mode: 'hardcore' } : {}) } })
}
// Enter, or a name picked from the list, loads the player and opens the story.
async function loadAndOpen(name) {
  suggestions.value = []
  await load(name, { typed: true })
  open()
}
const submit = () => loadAndOpen(typed.value)
function pick(p) {
  typed.value = p.displayName || p.username
  loadAndOpen(typed.value)
}
// Leaving the box with a name typed loads it, so the player's card is ready, but it does not whisk the visitor away.
function onBlur() {
  focused.value = false
  if (!player.value && typed.value.trim().length > 1 && !suggestions.value.length) setTimeout(() => !suggestions.value.length && !player.value && load(typed.value, { typed: true }), 150)
}
function change() {
  clear()
  typed.value = ''
}
// The button: open the loaded player, or load what was typed first.
async function go() {
  if (player.value) return open()
  if (typed.value.trim().length > 1) await loadAndOpen(typed.value)
}
function toTop() {
  const el = document.getElementById('wl-claim')
  el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  setTimeout(() => el?.querySelector('input')?.focus({ preventScroll: true }), 400)
}
</script>
