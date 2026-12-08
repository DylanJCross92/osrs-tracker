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

    <section v-else-if="!data" class="wr-empty card">
      <p class="wr-eyebrow">Wrapped {{ year }}</p>
      <h1>Not enough of {{ year }} to look back on yet</h1>
      <p>We need a few days of tracked XP in {{ year }} for {{ name }} to build a year in review. Check back after a few more sessions.</p>
      <button class="btn btn-primary" type="button" @click="close">Back to {{ name }}</button>
    </section>

    <template v-else>
      <div class="wr-stage" :class="[`is-${slide}`, { 'is-paused': paused }]" :style="{ '--wr-dur': `${SLIDE_SECONDS}s` }" @keydown.left.prevent="go(-1)" @keydown.right.prevent="go(1)" tabindex="-1" ref="stage">
        <ol class="wr-bars" aria-label="Slides">
          <li v-for="(s, i) in data.slides" :key="s" :class="{ done: i < index, on: i === index }">
            <i v-if="i === index && i < last" :key="`fill-${index}-${restart}`" class="wr-fill" aria-hidden="true" @animationend="go(1)" />
            <button type="button" :aria-label="`Go to slide ${i + 1} of ${data.slides.length}`" :aria-current="i === index ? 'step' : undefined" @click="pick(i)" />
          </li>
        </ol>

        <p v-if="data.usedHistory" class="wr-history">Includes your history from before TickGains, from Wise Old Man</p>
        <header class="wr-head">
          <span class="wr-eyebrow"><svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z" /></svg>Wrapped {{ data.year }}</span>
          <button class="btn-text wr-share-top" type="button" @click="openShare(slide)"><ShareIcon name="share" :size="16" />Share</button>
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
              <p class="wr-time wr-in" style="--i: 7">{{ data.slides.length - 1 }} quick slides · about {{ Math.round(((data.slides.length - 1) * SLIDE_SECONDS) / 5) * 5 }} seconds<template v-if="!data.fullYear"> · counted from {{ dayLabel(data.from) }}</template></p>
            </template>

            <template v-else-if="slide === 'xp'">
              <p class="wr-kicker">You gained</p>
              <p class="wr-big is-green" aria-label="XP gained">{{ countText }}</p>
              <p class="wr-unit">XP</p>
              <p class="wr-lede">{{ data.daily ? `on ${data.activeDays} days, about ${formatXp(data.xpPerActiveDay)} a day` : rangeLabel(data.from, data.to) }}</p>
              <p v-if="data.ninetyNineWorths >= 0.5" class="wr-fun">That is {{ data.ninetyNineWorths }} skills' worth of 99</p>
              <div class="wr-months" role="img" :aria-label="monthsLabel">
                <span v-for="m in data.months" :key="m.key" class="wr-month" :class="{ peak: data.busiestMonth && m.key === data.busiestMonth.key }">
                  <i :style="{ height: `${barHeight(m.xp, topMonth)}%` }" />
                  <small>{{ m.label.slice(0, 1) }}</small>
                </span>
              </div>
              <p v-if="data.busiestMonth" class="wr-sub">Biggest month: {{ data.busiestMonth.label }}, +{{ formatXp(data.busiestMonth.xp) }} XP</p>
              <p v-if="data.busiestWeekday" class="wr-sub">You trained most on {{ data.busiestWeekday.weekday }}s</p>
            </template>

            <template v-else-if="slide === 'skill'">
              <p class="wr-kicker">Your skill of the year</p>
              <img class="wr-skill-icon" :src="skillIconSrc(top.skill)" alt="" width="64" height="64" />
              <h2 class="wr-title">{{ top.skill }}</h2>
              <p class="wr-big is-green is-mid">+{{ countText }}<small>XP</small></p>
              <p class="wr-lede">{{ Math.round(top.share * 100) }}% of your year<template v-if="top.levelEnd > top.levelStart">, levels {{ top.levelStart }} to {{ top.levelEnd }}</template></p>
              <ol v-if="data.skills.length > 1" class="wr-rest">
                <li v-for="s in data.skills.slice(1)" :key="s.skill"><img :src="skillIconSrc(s.skill)" alt="" width="22" height="22" /><span>{{ s.skill }}</span><b>+{{ formatXp(s.xp) }}</b></li>
              </ol>
            </template>

            <template v-else-if="slide === 'day'">
              <p class="wr-kicker">Your biggest day</p>
              <h2 class="wr-title is-date">{{ dayLong(data.bestDay.day) }}</h2>
              <p class="wr-big is-green">+{{ countText }}</p>
              <p class="wr-unit">XP in one day</p>
              <p v-if="data.bestDay.skill" class="wr-chip"><img :src="skillIconSrc(data.bestDay.skill)" alt="" width="22" height="22" />{{ formatXp(data.bestDay.skillXp) }} of it in {{ data.bestDay.skill }}</p>
            </template>

            <template v-else-if="slide === 'streak'">
              <p class="wr-kicker">Your longest streak</p>
              <p class="wr-big">{{ countText }}</p>
              <p class="wr-unit">days in a row</p>
              <p class="wr-lede">{{ rangeLabel(data.streak.start, data.streak.end) }}</p>
              <p class="wr-sub">{{ data.activeDays }} days trained out of {{ data.trackedDays }}</p>
              <p v-if="data.streak.days >= 7" class="wr-fun">{{ streakLine }}</p>
            </template>

            <template v-else-if="slide === 'levels'">
              <p class="wr-kicker">Levels gained</p>
              <p class="wr-big">+{{ countText }}</p>
              <p class="wr-lede">Total level {{ data.totalLevel.start }} → <b>{{ data.totalLevel.end }}</b></p>
            </template>

            <!-- The 99s: the biggest moment there is, so it gets its own slide, with fireworks -->
            <template v-else-if="slide === 'nines'">
              <Confetti />
              <p class="wr-kicker">{{ nines.length === 1 ? 'Level 99' : 'Level 99, again and again' }}</p>
              <template v-if="nines.length === 1">
                <p class="wr-ninety is-one" aria-label="99">99</p>
                <img class="wr-skill-icon wr-pop" :src="skillIconSrc(nines[0].skill)" alt="" width="64" height="64" />
                <h2 class="wr-title">{{ nines[0].skill }}</h2>
                <p v-if="nines[0].day" class="wr-lede">Reached on {{ dayLong(nines[0].day) }}</p>
              </template>
              <template v-else>
                <p class="wr-ninety" aria-label="Number of 99s">{{ countText }}<small>new 99s</small></p>
                <ul class="wr-trophies">
                  <li v-for="(n, i) in nines" :key="n.skill" :style="{ '--i': i }"><img :src="skillIconSrc(n.skill)" alt="" width="30" height="30" /><span>{{ n.skill }}</span><small v-if="n.day">{{ dayLabel(n.day) }}</small></li>
                </ul>
              </template>
              <p class="wr-fun is-big">{{ ninesLine }}</p>
            </template>

            <!-- Every other big moment, in the order it happened -->
            <template v-else-if="slide === 'milestones'">
              <Confetti />
              <p class="wr-kicker">Big moments</p>
              <h2 class="wr-title is-mid">Milestones unlocked</h2>
              <ol class="wr-moments">
                <li v-for="(m, i) in moments" :key="m.label" :class="`is-${m.kind}`" :style="{ '--i': i }">
                  <span class="wr-medal" aria-hidden="true"><img v-if="m.skill" :src="skillIconSrc(m.skill)" alt="" width="26" height="26" /><svg v-else viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7L12 17.3 5.8 20.9l1.6-7L2 9.2l7.1-.6z" /></svg></span>
                  <b>{{ m.label }}</b>
                  <small v-if="m.day">{{ dayLabel(m.day) }}</small>
                </li>
              </ol>
            </template>

            <!-- Bosses, then clue scrolls and minigames: only there for a player the hiscores list scores for -->
            <template v-else-if="slide === 'bosses'">
              <p class="wr-kicker">Your boss log</p>
              <p class="wr-big" :class="{ 'is-mid': isLong }">{{ countText }}</p>
              <p class="wr-unit">{{ bosses.unit }}</p>
              <p class="wr-lede">{{ bosses.line }}</p>
              <p v-if="bosses.note" class="wr-fun">{{ bosses.note }}</p>
              <WrappedActivityList :rows="bosses.rows" />
            </template>

            <template v-else-if="slide === 'extras'">
              <p class="wr-kicker">{{ extras.kicker }}</p>
              <template v-if="extras.headline != null">
                <p class="wr-big" :class="{ 'is-mid': isLong }">{{ countText }}</p>
                <p class="wr-unit">{{ extras.unit }}</p>
              </template>
              <p v-if="extras.note" class="wr-fun">{{ extras.note }}</p>
              <ul v-if="extras.tiles.length" class="wr-tiles">
                <li v-for="t in extras.tiles" :key="t.label"><span>{{ t.label }}</span><b :class="{ up: t.value.startsWith('+') }">{{ t.value }}</b><small v-if="t.change">{{ t.change }}</small></li>
              </ul>
              <WrappedActivityList v-if="extras.rows.length" :rows="extras.rows" />
            </template>

            <template v-else>
              <p class="wr-kicker">{{ data.displayName }}, you are</p>
              <h2 class="wr-title is-persona">{{ data.persona.title }}</h2>
              <p class="wr-lede">{{ data.persona.line }}</p>
              <dl class="wr-facts">
                <div><dt>XP gained</dt><dd class="is-green">+{{ formatXp(data.totalXp) }}</dd></div>
                <div v-if="data.daily"><dt>Days trained</dt><dd>{{ data.activeDays }}</dd></div>
                <div><dt>Levels</dt><dd>+{{ data.levelsGained }}</dd></div>
              </dl>
              <div class="wr-end">
                <button class="btn btn-primary" type="button" @click="openShare('summary')"><ShareIcon name="share" :size="16" />Share your Wrapped</button>
                <button class="btn btn-ghost" type="button" @click="pick(0)">Watch again</button>
              </div>
              <p v-if="!isMe" class="wr-cta">Want yours? <RouterLink :to="{ name: 'players' }" @click="track('wrapped_cta')">Track your own OSRS progress, it's free</RouterLink></p>
            </template>
          </div>
        </Transition>

        <!-- Tap or click either side to move; the arrows and the keys do the same -->
        <button v-if="index > 0" class="wr-tap is-prev" type="button" aria-label="Previous slide" @click="go(-1)" />
        <button v-if="index < last" class="wr-tap is-next" type="button" aria-label="Next slide" @click="go(1)" />
        <div class="wr-foot">
          <button class="wr-arrow" type="button" :disabled="index === 0" aria-label="Previous slide" @click="go(-1)">←</button>
          <span>{{ index + 1 }} / {{ data.slides.length }}</span>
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
import WrappedActivityList from '@/components/wrapped/WrappedActivityList.vue'
import Confetti from '@/components/wrapped/WrappedConfetti.vue'
import WrappedShareModal from '@/components/wrapped/WrappedShareModal.vue'
import { useTrackerPlayer } from '@/composables/useTrackerPlayer'
import { track } from '@/utils/analytics'
import { formatXp, skillIconSrc } from '@/utils/osrsSkills'
import { setPageMeta } from '@/utils/pageMeta'
import { barHeight, dayLabel, dayLong, rangeLabel, wrappedYear } from '@/utils/wrapped'

// The year in review: a story of slides (the start, XP, the skill of the year, the biggest day, the longest streak, levels, and who you are as a player),
// each with a picture that can be shared. The numbers come from the server, worked out from the snapshots TickGains saved.
const route = useRoute()
const router = useRouter()
const { player: myPlayer } = useTrackerPlayer()

const name = computed(() => String(route.params.username || ''))
const year = computed(() => wrappedYear(route.query.year))
const mode = computed(() => (route.query.mode === 'hardcore' ? 'hardcore' : 'main'))
const isMe = computed(() => !!myPlayer.value && myPlayer.value.username?.toLowerCase() === name.value.toLowerCase())

const loading = ref(true)
const data = ref(null)
const index = ref(0)
const dir = ref(1)
const stage = ref(null)
const shareOpen = ref(false)
const shareSlide = ref('summary')

// The story plays itself: each slide stays for SLIDE_SECONDS, and the bar at the top fills to show when the next one comes. It waits while the
// share window is open, while the tab is hidden, or when the person pauses it, and a tap or an arrow starts that slide's time again.
const SLIDE_SECONDS = 7.5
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

const last = computed(() => (data.value ? data.value.slides.length - 1 : 0))
const slide = computed(() => data.value?.slides[index.value] || 'summary')
const top = computed(() => data.value?.skills[0] || null)
const topMonth = computed(() => Math.max(...(data.value?.months || []).map((m) => m.xp), 0))
const monthsLabel = computed(() => `XP gained in each month of ${data.value?.year}`)

// The story sits over the page it was opened from. Closing goes back there, or to the player when the link was opened fresh.
function close() {
  if (window.history.state?.back) router.back()
  else router.push({ name: 'playerDetail', params: { username: name.value } })
}

const nines = computed(() => data.value?.ninetyNines || [])
const bosses = computed(() => data.value?.activities?.bosses || null)
const extras = computed(() => data.value?.activities?.extras || null)
const moments = computed(() => (data.value?.milestones || []).filter((m) => m.kind !== '99'))
const ninesLine = computed(() => {
  if (data.value?.maxed) return 'Every skill at 99. Time to put the cape on.'
  const n = nines.value.length
  return n === 1 ? 'Welcome to the club.' : n <= 3 ? 'On a roll.' : n <= 6 ? 'Absolutely unstoppable.' : 'A year people will talk about.'
})
const streakLine = computed(() => {
  const d = data.value?.streak.days || 0
  return d >= 60 ? 'Rain or shine, you showed up.' : d >= 30 ? 'A whole month without a day off.' : 'A full week without missing a day.'
})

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

// The big number counts up when a slide arrives (not for people who asked for less motion).
const shown = ref(0)
let frame = 0
const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const target = computed(() => {
  const w = data.value
  if (!w) return 0
  if (slide.value === 'xp') return w.totalXp
  if (slide.value === 'skill') return top.value?.xp || 0
  if (slide.value === 'day') return w.bestDay?.xp || 0
  if (slide.value === 'streak') return w.streak.days
  if (slide.value === 'levels') return w.levelsGained
  if (slide.value === 'nines' && w.ninetyNines.length > 1) return w.ninetyNines.length
  if (slide.value === 'bosses') return bosses.value?.headline || 0
  if (slide.value === 'extras') return extras.value?.headline || 0
  return 0
})
const isXp = computed(() => ['xp', 'skill', 'day'].includes(slide.value))
const isCount = computed(() => slide.value === 'bosses' || slide.value === 'extras')
const countText = computed(() => {
  const n = Math.round(shown.value)
  return isXp.value ? formatXp(n) : isCount.value ? n.toLocaleString('en-US') : String(n)
})
// A long kill count is set smaller so it stays on one line (judged on the final figure, so it does not change size while counting up).
const isLong = computed(() => target.value.toLocaleString('en-US').length > 6)
watch(
  [target, slide],
  () => {
    cancelAnimationFrame(frame)
    if (reduced() || !target.value) {
      shown.value = target.value
      return
    }
    const began = performance.now()
    const tick = (now) => {
      const t = Math.min((now - began) / 900, 1)
      shown.value = target.value * (1 - (1 - t) ** 3)
      if (t < 1) frame = requestAnimationFrame(tick)
    }
    shown.value = 0
    frame = requestAnimationFrame(tick)
  },
  { immediate: true },
)
onBeforeUnmount(() => cancelAnimationFrame(frame))

// A player added a moment ago has their Wise Old Man history imported in the background: the server says so, and this asks again every few seconds.
const importing = ref(false)
let importTimer = null
let importTries = 0
async function load(quiet = false) {
  clearTimeout(importTimer)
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
  } catch {
    importing.value = false
    data.value = null
  } finally {
    loading.value = false
  }
  if (importing.value) return
  index.value = 0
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
