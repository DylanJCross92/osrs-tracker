<template>
  <div class="wl">
    <!-- The pitch and the name box -->
    <section class="wl-hero" aria-labelledby="wl-h">
      <span class="wl-spark is-a" aria-hidden="true" /><span class="wl-spark is-b" aria-hidden="true" /><span class="wl-spark is-c" aria-hidden="true" /><span class="wl-spark is-d" aria-hidden="true" /><span class="wl-spark is-e" aria-hidden="true" />

      <div class="wl-copy">
        <p class="wl-pill"><svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z" /></svg>TickGains Wrapped {{ year }}</p>
        <h1 id="wl-h">Your OSRS year, <span class="wl-shine">wrapped.</span></h1>
        <p class="wl-sub">Every XP drop, every level, every 99. Turned into a story you can watch, and pictures you can show off. Type your name and it takes about a minute.</p>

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
              <p v-else class="pt-hint">Press Enter, or pick yourself from the list. Works for any player, a friend's too.</p>
            </template>
          </PlannerPlayerBox>
          <button class="btn btn-primary wl-go" type="button" :disabled="loading || (!player && typed.trim().length < 2)" @click="go">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z" /></svg>
            <span>{{ player ? `See ${player.displayName}'s Wrapped` : 'Show me my year' }}</span>
            <b aria-hidden="true">→</b>
          </button>
        </div>
        <ul class="wl-trust" aria-label="Good to know">
          <li>Free</li>
          <li>No sign-up</li>
          <li>History from Wise Old Man</li>
        </ul>
      </div>

      <!-- A taste of the slides: made-up numbers, tilted like cards on a table -->
      <div class="wl-fan" aria-hidden="true">
        <div class="wl-card is-1">
          <small>You gained</small>
          <b class="is-green">+8.5M</b>
          <span>XP on 142 days</span>
          <div class="wl-bars"><i style="height: 22%" /><i style="height: 38%" /><i style="height: 30%" /><i style="height: 55%" /><i style="height: 44%" /><i style="height: 100%" class="peak" /><i style="height: 62%" /></div>
        </div>
        <div class="wl-card is-2">
          <small>Level 99</small>
          <b>99</b>
          <span class="wl-skill"><img :src="skillIconSrc('Agility')" alt="" width="28" height="28" />Agility</span>
          <em>Welcome to the club.</em>
        </div>
        <div class="wl-card is-3">
          <small>You are</small>
          <b class="is-title">The Specialist</b>
          <span>62% of your XP went into Mining.</span>
          <div class="wl-icons"><img :src="skillIconSrc('Mining')" alt="" width="26" height="26" /><img :src="skillIconSrc('Smithing')" alt="" width="26" height="26" /><img :src="skillIconSrc('Strength')" alt="" width="26" height="26" /></div>
        </div>
        <p class="wl-eg">Example</p>
      </div>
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

    <!-- What is inside -->
    <section class="wl-sec" aria-labelledby="wl-in">
      <p class="wl-kicker">What is inside</p>
      <h2 id="wl-in">A year, one slide at a time</h2>
      <ul class="wl-tiles">
        <li v-for="t in INSIDE" :key="t.name" :class="{ hot: t.hot }">
          <span class="wl-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path v-for="d in t.paths" :key="d" :d="d" /></svg></span>
          <b>{{ t.name }}</b>
          <span>{{ t.text }}</span>
        </li>
      </ul>
    </section>

    <!-- The player types -->
    <section class="wl-sec" aria-labelledby="wl-who">
      <p class="wl-kicker">Who will you be?</p>
      <h2 id="wl-who">Your year earns you a title</h2>
      <p class="wl-lede">Your habits decide it. Do you grind every day, chase one skill, or fit it all in one huge session?</p>
      <ul class="wl-types">
        <li v-for="p in TYPES" :key="p.title"><b>{{ p.title }}</b><span>{{ p.line }}</span></li>
      </ul>
    </section>

    <!-- Questions -->
    <section class="wl-sec wl-faq" aria-labelledby="wl-q">
      <p class="wl-kicker">Questions</p>
      <h2 id="wl-q">Good to know</h2>
      <details v-for="f in FAQ" :key="f.q">
        <summary>{{ f.q }}</summary>
        <p>{{ f.a }}</p>
      </details>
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
import { onBeforeUnmount, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import PlannerPlayerBox from '@/components/planner/PlannerPlayerBox.vue'
import { playersApi } from '@/api/players'
import { useTrackerPlayer } from '@/composables/useTrackerPlayer'
import { track } from '@/utils/analytics'
import { skillIconSrc } from '@/utils/osrsSkills'
import { setPageMeta } from '@/utils/pageMeta'
import { wrappedSeason } from '@/utils/wrapped'

// A page to hand to people who want to see their year in review: what it is, how the history is found (our own snapshots, or Wise Old Man for
// someone we have not tracked yet), and the same name box as everywhere else. Typing a name (or picking one) adds the player in one step and opens the story.
setPageMeta({
  title: 'Your OSRS Wrapped: Your Year in Review',
  description: 'Type your RuneScape name and see your year in OSRS: XP gained, your skill of the year, biggest day, streaks, 99s and what kind of player you are. Free, with history from Wise Old Man.',
  path: '/wrapped',
})

const router = useRouter()
const year = wrappedSeason().year
const { player, loading, error, load, clear } = useTrackerPlayer()

const INSIDE = [
  { name: 'XP gained', text: 'Your whole year in one number, month by month.', paths: ['M3 17l6-6 4 4 8-9', 'M15 6h6v6'] },
  { name: 'Skill of the year', text: 'The skill that took most of your time.', paths: ['M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z'] },
  { name: 'Biggest day', text: 'The one session you will remember.', paths: ['M8 2v4M16 2v4M3 9h18M5 4h14a2 2 0 012 2v14a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2z'] },
  { name: 'Longest streak', text: 'Days in a row you showed up.', paths: ['M12 3c1 3 4 5 4 9a4 4 0 01-8 0c0-2 1-3 2-4-.5 2 1 2.5 1 1 0-2-1-3 1-6z'] },
  { name: 'Levels gained', text: 'Every level you picked up along the way.', paths: ['M12 19V5M5 12l7-7 7 7'] },
  { name: 'Your 99s', text: 'Each one celebrated, with the day it landed.', paths: ['M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0V4zM17 5h3v2a3 3 0 01-3 3M7 5H4v2a3 3 0 003 3'], hot: true },
  { name: 'Big milestones', text: '10M, 100M, max total and more, in order.', paths: ['M5 21V4M5 4h11l-2 4 2 4H5'], hot: true },
  { name: 'Who you are', text: 'A player type earned by how you trained.', paths: ['M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2', 'M12 11a4 4 0 100-8 4 4 0 000 8z'] },
]
const TYPES = [
  { title: 'The Completionist', line: 'Every skill at 99.' },
  { title: 'The Maxer', line: 'Three or more new 99s.' },
  { title: 'The Marathoner', line: '30 days in a row.' },
  { title: 'The Grinder', line: 'Trained almost every day.' },
  { title: 'The Specialist', line: 'One skill took the year.' },
  { title: 'The Sprinter', line: 'One huge day.' },
  { title: 'The All-Rounder', line: 'Ten or more skills, evenly.' },
  { title: 'The Adventurer', line: 'Every level counts.' },
]
const FAQ = [
  { q: 'Is it free? Do I need an account?', a: 'It is free and needs no sign-up. Type your name and go.' },
  { q: 'I have never used TickGains. Will it still work?', a: 'Yes. When you type your name we start tracking you and, if Wise Old Man has been tracking you regularly, pull that history in so your year is not empty. If there is no history, Wrapped counts from today and says so.' },
  { q: 'Why does it say "so far" or give a start date?', a: 'Wrapped only counts days we have real stats for. If we start tracking you in November, your Wrapped runs from November, and it grows as you keep playing.' },
  { q: 'Can I look at a friend\'s Wrapped?', a: 'Yes, any player works. Type their name and share the link, it opens the same story.' },
  { q: 'How do I share it?', a: 'Every slide has a picture. Use the Share button in the story to copy a link, post to X or Reddit, or save an image. The link shows your summary card in Discord, X and Reddit.' },
  { q: 'Where do the numbers come from?', a: 'The public OSRS hiscores, saved as daily snapshots, plus Wise Old Man history for earlier days. TickGains is a fan project and is not affiliated with Jagex.' },
]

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
