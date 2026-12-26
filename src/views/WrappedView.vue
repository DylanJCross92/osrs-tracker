<template>
  <div class="wr" role="dialog" aria-modal="true" :aria-label="`${name}'s ${year} Wrapped`" @click.self="close">
    <button class="wr-close" type="button" aria-label="Close" @click="close"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg></button>
    <p v-if="loading" class="wr-note" aria-live="polite">Looking back at {{ year }}…</p>

    <!-- A player we only just added: their history is still coming in from Wise Old Man, which can take a minute. This page waits and then opens. -->
    <section v-else-if="importing" class="wr-empty card wr-import" aria-live="polite">
      <p class="wr-eyebrow">Wrapped {{ year }}</p>
      <span class="wr-import-orbit" aria-hidden="true"><i /><i /><i /></span>
      <h1>Pulling in {{ name }}'s history…</h1>
      <p>We are bringing in what Wise Old Man has tracked for {{ name }}, so your year is not just the days since today. This takes up to a minute, and your Wrapped opens by itself.</p>
      <button class="btn btn-ghost" type="button" @click="close">Back to {{ name }}</button>
    </section>

    <!-- The request itself failed (server or connection), which is not the same as having nothing to show -->
    <section v-else-if="failed" class="wr-empty card" role="alert">
      <p class="wr-eyebrow">Wrapped {{ year }}</p>
      <h1>We couldn't load this Wrapped</h1>
      <p>Something went wrong on the way, so try again in a moment.</p>
      <button class="btn btn-primary wr-retry" type="button" @click="load()">Try again</button>
      <button class="btn btn-ghost" type="button" @click="close">Back to {{ name }}</button>
    </section>

    <section v-else-if="!data" class="wr-empty card">
      <p class="wr-eyebrow">Wrapped {{ year }}</p>
      <h1>Not enough of {{ year }} to look back on yet</h1>
      <p>We need a few days of tracked XP in {{ year }} for {{ name }} to build a year in review. Check back after a few more sessions.</p>
      <button class="btn btn-primary" type="button" @click="close">Back to {{ name }}</button>
    </section>

    <template v-else>
      <div class="wr-stage" :class="[`is-${slide}`, { 'is-paused': paused }]" :style="[{ '--wr-dur': `${SLIDE_SECONDS}s` }, look]" @keydown.left.prevent="go(-1)" @keydown.right.prevent="go(1)" tabindex="-1" ref="stage">
        <ol class="wr-bars" aria-label="Slides">
          <li v-for="(s, i) in slides" :key="s" :class="{ done: i < index, on: i === index }">
            <i v-if="i === index && i < last" :key="`fill-${index}-${restart}`" class="wr-fill" aria-hidden="true" @animationend="go(1)" />
            <button type="button" :aria-label="`Go to slide ${i + 1} of ${slides.length}`" :aria-current="i === index ? 'step' : undefined" @click="pick(i)" />
          </li>
        </ol>

        <WrappedBackdrop :key="`art-${slide}`" :slide="slide" :data="data" />
        <p v-if="data.usedHistory && slide !== 'card'" class="wr-history">Includes your history from before TickGains, from Wise Old Man</p>
        <header class="wr-head">
          <span class="wr-eyebrow"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z" /></svg>Wrapped {{ data.year }}</span>
          <button class="btn-text wr-share-top" type="button" @click="openShare(slide === 'card' ? 'summary' : slide)"><ShareIcon name="share" :size="16" />Share</button>
        </header>

        <Transition :name="dir > 0 ? 'wr-next' : 'wr-prev'" mode="out-in">
          <div :key="slide" class="wr-slide" :aria-live="'polite'">
            <!-- The start -->
            <template v-if="slide === 'summary'">
              <span class="wr-spark is-a" aria-hidden="true" /><span class="wr-spark is-b" aria-hidden="true" /><span class="wr-spark is-c" aria-hidden="true" /><span class="wr-spark is-d" aria-hidden="true" />
              <div class="wr-hero" aria-hidden="true"><PlayerAvatar :name="data.username" /></div>
              <p class="wr-kicker wr-in" style="--i: 1">{{ data.displayName }}'s</p>
              <h1 class="wr-year wr-in" style="--i: 2" :aria-label="`${data.year} Wrapped`">{{ data.year }}</h1>
              <p class="wr-yearsub wr-in" style="--i: 3">{{ data.fullYear ? 'The year in review' : 'The year so far' }}</p>
              <p class="wr-lede wr-in" style="--i: 4">{{ introLine }}</p>
              <ul class="wr-teasers wr-in" style="--i: 5" aria-label="What is inside">
                <li v-for="t in teasers" :key="t.slide" :class="{ hot: t.hot }"><i aria-hidden="true">{{ t.hot ? '★' : '?' }}</i>{{ t.label }}</li>
              </ul>
              <button class="btn btn-primary wr-start wr-in" style="--i: 6" type="button" @click="go(1)">Show me my year<span aria-hidden="true">→</span></button>
              <button class="btn-text wr-in wr-card-now" style="--i: 6" type="button" @click="pick(last)">Skip to the year card</button>
              <p class="wr-time wr-in" style="--i: 7">{{ slides.length - 1 }} quick slides · about {{ Math.round(((data.slides.length - 1) * SLIDE_SECONDS) / 5) * 5 }} seconds<template v-if="!data.fullYear"> · counted from {{ dayLabel(data.from) }}</template></p>
            </template>

            <!-- The year card, last: the very picture that gets shared, so what is seen is what is sent -->
            <template v-else-if="slide === 'card'">
              <button v-if="!cardFailed" class="wr-yearcard" type="button" aria-label="Share your year card" @click="openShare('summary')">
                <img :src="cardUrl" :alt="cardAlt" width="1080" height="1755" @error="cardFailed = true" />
              </button>
              <!-- Someone else's year ends on making your own; your own ends on where to go next -->
              <div class="wr-end">
                <RouterLink v-if="!isMe && versus" class="btn btn-primary wr-beat" :to="versus" @click="track('wrapped_versus_open', { own: 0 })">Think you can beat this?</RouterLink>
                <RouterLink v-if="!isMe" class="btn wr-own" :class="versus ? 'btn-ghost' : 'btn-primary'" :to="{ name: 'wrappedLanding' }" @click="track('wrapped_cta')">See your own Wrapped</RouterLink>
                <button class="btn" :class="isMe ? 'btn-primary' : 'btn-ghost'" type="button" @click="openShare('summary')"><ShareIcon name="share" :size="16" />Share {{ isMe ? 'your' : 'this' }} year card</button>
                <RouterLink v-if="isMe && versus" class="btn btn-ghost wr-beat" :to="versus" @click="track('wrapped_versus_open', { own: 1 })">Challenge a friend</RouterLink>
                <RouterLink v-if="isMe" class="btn btn-ghost" :to="resolutionsLink" @click="track('wrapped_next', { to: 'resolutions' })">Plan your {{ nextYear }}</RouterLink>
                <button class="btn btn-ghost" type="button" @click="pick(0)">Watch again</button>
              </div>
              <p v-if="isMe" class="wr-cta wr-next-up">
                <RouterLink :to="myProfile" @click="track('wrapped_next', { to: 'profile' })">View my profile</RouterLink>
                <template v-if="!data.maxed"><span aria-hidden="true"> · </span><RouterLink :to="{ name: 'planner' }" @click="track('wrapped_next', { to: 'planner' })">Plan your next 99</RouterLink></template>
              </p>
            </template>

            <WrappedSlide v-else :slide="slide" :data="data" />
          </div>
        </Transition>

        <!-- Tap or click either side to move; the arrows and the keys do the same -->
        <!-- Not on the year card: its buttons reach the sides, where this would catch their taps -->
        <button v-if="index > 0 && slide !== 'card'" class="wr-tap is-prev" type="button" aria-label="Previous slide" @click="go(-1)" />
        <button v-if="index < last" class="wr-tap is-next" type="button" aria-label="Next slide" @click="go(1)" />
        <div class="wr-foot">
          <button class="wr-arrow" type="button" :disabled="index === 0" aria-label="Previous slide" @click="go(-1)">←</button>
          <span>{{ index + 1 }} / {{ slides.length }}</span>
          <button v-if="index < last" class="wr-arrow wr-pause" type="button" :aria-label="userPaused ? 'Play' : 'Pause'" @click="userPaused = !userPaused">
            <svg v-if="userPaused" viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M7 4l13 8-13 8z" /></svg>
            <svg v-else viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z" /></svg>
          </button>
          <button class="wr-arrow" type="button" :disabled="index === last" aria-label="Next slide" @click="go(1)">→</button>
        </div>
      </div>
    </template>

    <WrappedShareModal v-if="shareOpen && data" :wrapped="data" :mode="mode" :slide="shareSlide" @close="shareOpen = false" />
  </div>
</template>

<script setup>
import '@/assets/css/wrapped.css'
import '@/assets/css/campfires+wrapped.css'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { cardsApi } from '@/api/cards'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import ShareIcon from '@/components/ShareIcon.vue'
import WrappedBackdrop from '@/components/wrapped/WrappedBackdrop.vue'
import WrappedSlide from '@/components/wrapped/WrappedSlide.vue'
import WrappedShareModal from '@/components/wrapped/WrappedShareModal.vue'
import { useTrackerPlayer } from '@/composables/useTrackerPlayer'
import { useWornThemes } from '@/composables/useWornThemes'
import { ApiError } from '@/api/client'
import { track } from '@/utils/analytics'
import { profileLocation } from '@/utils/characters'
import { setPageMeta } from '@/utils/pageMeta'
import { dayLabel, wrappedYear } from '@/utils/wrapped'
import { resolutionYear } from '@/utils/resolutionYear'
import { formatXp } from '@/utils/osrsSkills'
import { stageStyle } from '@/utils/wrappedLooks'

// The year in review: a story of slides (the start, XP, the skill of the year, the biggest day, the longest streak, levels, and who you are as a player),
// each with a picture that can be shared. The numbers come from the server, worked out from the snapshots TickGains saved.
const route = useRoute()
const router = useRouter()
const { player: myPlayer } = useTrackerPlayer()

const name = computed(() => String(route.params.username || ''))
const year = computed(() => wrappedYear(route.query.year))
const mode = computed(() => (route.query.mode === 'hardcore' ? 'hardcore' : 'main'))
const isMe = computed(() => !!myPlayer.value && myPlayer.value.username?.toLowerCase() === name.value.toLowerCase())

// Putting this year next to someone else's. Normal characters only: a challenge link names players, not characters.
const versus = computed(() => (mode.value === 'main' ? { name: 'wrappedVersus', params: { a: name.value }, query: { year: year.value } } : null))
// Where their year leads: next year's resolutions, opened on this player.
const nextYear = resolutionYear()
const resolutionsLink = computed(() => ({ name: 'resolutions', query: { u: name.value } }))
const myProfile = computed(() => profileLocation({ username: name.value, mode: mode.value, hasBoth: true }))

const loading = ref(true)
const failed = ref(false)
const data = ref(null)
const index = ref(0)
const dir = ref(1)
const stage = ref(null)
const shareOpen = ref(false)
const shareSlide = ref('summary')

// The story plays itself: each slide stays for SLIDE_SECONDS, and the bar at the top fills to show when the next one comes. It waits while the
// share window is open, while the tab is hidden, or when the person pauses it, and a tap or an arrow starts that slide's time again.
const SLIDE_SECONDS = 6
const userPaused = ref(false)
const hidden = ref(typeof document !== 'undefined' && document.hidden)
const restart = ref(0)
const paused = computed(() => userPaused.value || shareOpen.value || hidden.value)
const onVisibility = () => (hidden.value = document.hidden)

// The start slide teases what is coming without giving the numbers away: a "?" for each reveal, and a star on the big ones.
const TEASER_LABELS = { xp: 'XP gained', skill: 'Top skill', day: 'Best day', streak: 'Streak', levels: 'Levels', nines: 'Your 99s', milestones: 'Milestones', bosses: 'Boss log', extras: 'Clues & more', persona: 'Who you are' }
const teaserLabel = (s) => (s === 'extras' ? data.value.activities.extras.short : TEASER_LABELS[s])
const teasers = computed(() => (data.value?.slides || []).filter((s) => TEASER_LABELS[s]).map((s) => ({ slide: s, label: teaserLabel(s), hot: s === 'nines' || s === 'milestones' })))
const introLine = computed(() => {
  const w = data.value
  if (!w) return ''
  const nines = w.ninetyNines?.length || 0
  const days = w.daily ? `${w.activeDays} days of training` : 'A year of XP and levels'
  if (nines >= 2) return `${days} and ${nines} skills to 99. Ready to see it?`
  if (nines === 1) return `${days} and a level 99 to celebrate. Ready to see it?`
  return w.daily ? `${days}. Ready to see what you did with them?` : `${days}. Ready to see it?`
})

// The server's slides, then the year card: the whole year on one picture.
const slides = computed(() => (data.value ? [...data.value.slides, 'card'] : []))
const last = computed(() => Math.max(slides.value.length - 1, 0))
const slide = computed(() => slides.value[index.value] || 'summary')
const cardUrl = computed(() => (data.value ? cardsApi.wrappedImageUrl(data.value.username, 'summary', data.value.year, mode.value) : ''))
const cardAlt = computed(() => (data.value ? `${data.value.displayName}'s ${data.value.year} year card: ${formatXp(data.value.totalXp)} XP gained` : ''))
const cardFailed = ref(false)
watch(cardUrl, () => (cardFailed.value = false))
// Drawing it takes a moment, so it is asked for a couple of slides early.
watch(index, (i) => {
  if (data.value && i === last.value - 2 && typeof Image !== 'undefined') new Image().src = cardUrl.value
})
// Each slide has its own colour, except for a player wearing a theme: theirs goes on all of them, as it does on the share pictures.
const { theme: wornTheme } = useWornThemes()
const look = computed(() => stageStyle(slide.value === 'card' ? 'summary' : slide.value, data.value?.persona?.key, wornTheme(name.value)?.key))
// The story sits over the page it was opened from. Closing goes back there, or to the player when the link was opened fresh.
function close() {
  if (window.history.state?.back) router.back()
  else router.push({ name: 'playerDetail', params: { username: name.value } })
}

function go(step) {
  const next = Math.min(Math.max(index.value + step, 0), last.value)
  if (next === index.value) return
  dir.value = step
  index.value = next
  restart.value++
}
function pick(i) {
  dir.value = i >= index.value ? 1 : -1
  index.value = i
  restart.value++
}
function openShare(which) {
  shareSlide.value = which
  shareOpen.value = true
  track('wrapped_share_open', { slide: which })
}

// A player added a moment ago has their Wise Old Man history imported in the background: the server says so, and this asks again every few seconds.
const importing = ref(false)
let importTimer = null
let importTries = 0
async function load(quiet = false) {
  clearTimeout(importTimer)
  failed.value = false
  if (quiet !== true) {
    loading.value = true
    importTries = 0
  }
  try {
    const res = await cardsApi.getWrapped(name.value, year.value, mode.value)
    if (res?.importing && ++importTries <= 50) {
      importing.value = true
      data.value = null
      importTimer = setTimeout(() => load(true), 4000)
    } else {
      importing.value = false
      data.value = res?.importing ? null : res
    }
  } catch (err) {
    importing.value = false
    data.value = null
    // A 404 is the server's "nothing to look back on"; anything else is a failure worth trying again.
    failed.value = !(err instanceof ApiError && err.status === 404)
  } finally {
    loading.value = false
  }
  if (importing.value) return
  index.value = 0
  finished = false
  setPageMeta({
    title: data.value ? `${data.value.displayName}'s ${data.value.year} Wrapped` : `Wrapped ${year.value}`,
    description: data.value ? `${data.value.displayName}'s Old School RuneScape year in review on TickGains.` : 'Your Old School RuneScape year in review on TickGains.',
    path: `/player/${encodeURIComponent(name.value)}/wrapped`,
    noindex: true,
  })
  if (data.value) {
    track('wrapped_view', { item: name.value.toLowerCase(), own: isMe.value ? 1 : 0 })
    await nextTick()
    stage.value?.focus?.({ preventScroll: true })
  }
}
// A finished story is one whose last slide was reached, counted once however often it is watched again.
let finished = false
watch(index, (i) => {
  if (finished || !data.value || i !== last.value || i === 0) return
  finished = true
  track('wrapped_complete', { item: name.value.toLowerCase(), own: isMe.value ? 1 : 0 })
})

const onKey = (e) => {
  if (shareOpen.value || e.target.closest?.('input, textarea, select')) return
  if (e.key === 'Escape') close()
  else if (!data.value) return
  else if (e.key === 'ArrowRight') go(1)
  else if (e.key === 'ArrowLeft') go(-1)
}
onMounted(() => {
  load()
  document.addEventListener('keydown', onKey)
  document.addEventListener('visibilitychange', onVisibility)
  document.body.classList.add('wr-open')
})
onBeforeUnmount(() => {
  clearTimeout(importTimer)
  document.removeEventListener('keydown', onKey)
  document.removeEventListener('visibilitychange', onVisibility)
  document.body.classList.remove('wr-open')
})
watch([name, year, mode], () => load())
</script>
