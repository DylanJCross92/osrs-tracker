<template>
  <!-- How a year opens, for the Wrapped page: the story draws its own start, with its buttons -->
  <template v-if="slide === 'cover'">
    <p class="wr-kicker">Your name's</p>
    <p class="wr-year">{{ data.year }}</p>
    <p class="wr-yearsub">The year in review</p>
    <p class="wr-lede">XP, levels, 99s and your player title.</p>
  </template>

  <template v-else-if="slide === 'xp'">
    <img v-if="shows(lampSrc)" class="wr-art is-lamp" :src="lampSrc" alt="" @error="lose(lampSrc)" />
    <p class="wr-kicker">You gained</p>
    <p class="wr-big is-green" aria-label="XP gained">{{ countText }}</p>
    <p class="wr-unit">XP</p>
    <p class="wr-lede">{{ data.daily ? `on ${data.activeDays} days, about ${formatXp(data.xpPerActiveDay)} a day` : rangeLabel(data.from, data.to) }}</p>
    <p v-if="data.brag?.xp" class="wr-brag">{{ data.brag.xp }}</p>
    <p v-else-if="data.ninetyNineWorths >= 0.5" class="wr-fun">That is {{ data.ninetyNineWorths }} skills' worth of 99</p>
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
    <img v-if="shows(itemSrc(top.skill))" class="wr-art" :src="itemSrc(top.skill)" alt="" @error="lose(itemSrc(top.skill))" />
    <img v-else class="wr-skill-icon" :src="skillIconSrc(top.skill)" alt="" width="64" height="64" />
    <h2 class="wr-title">{{ top.skill }}</h2>
    <p class="wr-big is-green is-mid">+{{ countText }}<small>XP</small></p>
    <p class="wr-lede">{{ Math.round(top.share * 100) }}% of your year<template v-if="top.levelEnd > top.levelStart">, levels {{ top.levelStart }} to {{ top.levelEnd }}</template></p>
    <ol v-if="data.skills.length > 1" class="wr-rest">
      <li v-for="s in data.skills.slice(1)" :key="s.skill"><img :src="skillIconSrc(s.skill)" alt="" width="22" height="22" /><span>{{ s.skill }}</span><b>+{{ formatXp(s.xp) }}</b></li>
    </ol>
  </template>

  <template v-else-if="slide === 'day'">
    <img v-if="data.bestDay.skill && shows(itemSrc(data.bestDay.skill))" class="wr-art" :src="itemSrc(data.bestDay.skill)" alt="" @error="lose(itemSrc(data.bestDay.skill))" />
    <p class="wr-kicker">Your biggest day</p>
    <h2 class="wr-title is-date">{{ dayLong(data.bestDay.day) }}</h2>
    <p class="wr-big is-green" :class="{ 'is-mid': isLong }">+{{ countText }}</p>
    <p class="wr-unit">XP in one day</p>
    <p v-if="data.bestDay.skill" class="wr-chip"><img :src="skillIconSrc(data.bestDay.skill)" alt="" width="22" height="22" />{{ formatXp(data.bestDay.skillXp) }} of it in {{ data.bestDay.skill }}</p>
  </template>

  <template v-else-if="slide === 'streak'">
    <p class="wr-kicker">Your longest streak</p>
    <div class="wr-fire"><CampFire :stage="fireFor(data.streak.days)" :size="170" /></div>
    <p class="wr-big">{{ countText }}</p>
    <p class="wr-unit">days in a row</p>
    <p class="wr-lede">{{ rangeLabel(data.streak.start, data.streak.end) }}</p>
    <p class="wr-sub">{{ data.activeDays }} days trained out of {{ data.trackedDays }}</p>
    <p v-if="data.streak.days >= 7" class="wr-fun">{{ streakLine }}</p>
  </template>

  <template v-else-if="slide === 'levels'">
    <div v-if="data.skills.length" class="wr-arts" aria-hidden="true">
      <template v-for="s in data.skills.slice(0, 3)" :key="s.skill">
        <img v-if="shows(itemSrc(s.skill))" :src="itemSrc(s.skill)" alt="" @error="lose(itemSrc(s.skill))" />
      </template>
    </div>
    <p class="wr-kicker">Levels gained</p>
    <p class="wr-big">+{{ countText }}</p>
    <p class="wr-lede">Total level {{ data.totalLevel.start }} → <b>{{ data.totalLevel.end }}</b></p>
  </template>

  <!-- The 99s: the biggest moment there is, so it gets its own slide, with fireworks -->
  <template v-else-if="slide === 'nines'">
    <Confetti v-if="!still" />
    <p class="wr-kicker">{{ nines.length === 1 ? 'Level 99' : 'Level 99, again and again' }}</p>
    <template v-if="nines.length === 1">
      <p class="wr-ninety is-one" aria-label="99">99</p>
      <img v-if="!missing.has(capeSrc(nines[0].skill))" class="wr-cape wr-pop" :src="capeSrc(nines[0].skill)" alt="" @error="lose(capeSrc(nines[0].skill))" />
      <img v-else class="wr-skill-icon wr-pop" :src="skillIconSrc(nines[0].skill)" alt="" width="64" height="64" />
      <h2 class="wr-title">{{ nines[0].skill }}</h2>
      <p v-if="nines[0].day" class="wr-lede">Reached on {{ dayLong(nines[0].day) }}</p>
    </template>
    <template v-else>
      <p class="wr-ninety" aria-label="Number of 99s">{{ countText }}<small>new 99s</small></p>
      <!-- Past eight there is no room for the capes above the list of names -->
      <div v-if="nines.length <= 8" class="wr-capes wr-pop" aria-hidden="true">
        <template v-for="n in nines.slice(0, 5)" :key="n.skill">
          <img v-if="!missing.has(capeSrc(n.skill))" :src="capeSrc(n.skill)" alt="" @error="lose(capeSrc(n.skill))" />
        </template>
      </div>
      <ul class="wr-trophies">
        <li v-for="(n, i) in nines" :key="n.skill" :style="{ '--i': i }"><img :src="skillIconSrc(n.skill)" alt="" width="30" height="30" /><span>{{ n.skill }}<small v-if="n.day">{{ dayLabel(n.day) }}</small></span></li>
      </ul>
    </template>
    <p class="wr-fun is-big">{{ ninesLine }}</p>
  </template>

  <!-- Every other big moment, in the order it happened -->
  <template v-else-if="slide === 'milestones'">
    <Confetti v-if="!still" />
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
    <img v-if="bosses.art && shows(gameImage('art', bosses.art))" class="wr-art is-boss" :src="gameImage('art', bosses.art)" alt="" @error="lose(gameImage('art', bosses.art))" />
    <p class="wr-kicker">Your boss log</p>
    <p class="wr-big" :class="{ 'is-mid': isLong || bosses.art }">{{ countText }}</p>
    <p class="wr-unit">{{ bosses.unit }}</p>
    <p class="wr-lede">{{ bosses.line }}</p>
    <p v-if="bosses.note" class="wr-fun">{{ bosses.note }}</p>
    <WrappedActivityList :rows="bosses.rows" />
  </template>

  <template v-else-if="slide === 'extras'">
    <img v-if="extras.tiles.length && shows(clueSrc)" class="wr-art is-clue" :src="clueSrc" alt="" @error="lose(clueSrc)" />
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

  <!-- The title as a card to collect: its art, its place in the set and, when it is uncommon, how uncommon -->
  <template v-else>
    <p class="wr-kicker">{{ data.displayName }}, you are</p>
    <div class="wr-card">
      <p class="wr-card-top"><span>Player title</span><b>No. {{ titleNumber(data.persona.key) }} of {{ titleCount }}</b></p>
      <div class="wr-card-art" :class="{ 'is-cluster': cluster.length > 1 }" aria-hidden="true">
        <template v-if="cluster.length > 1">
          <template v-for="src in cluster" :key="src">
            <img v-if="shows(src)" :src="src" alt="" @error="lose(src)" />
          </template>
        </template>
        <img v-else-if="!missing.has(personaSrc)" :src="personaSrc" alt="" @error="lose(personaSrc)" />
        <img v-else-if="top" class="wr-skill-icon" :src="skillIconSrc(top.skill)" alt="" width="72" height="72" />
      </div>
      <h2 class="wr-title is-persona">{{ data.persona.title }}</h2>
      <p class="wr-lede">{{ data.persona.line }}</p>
      <p v-if="data.brag?.persona" class="wr-brag">{{ data.brag.persona }}</p>
      <dl class="wr-facts">
        <div><dt>XP gained</dt><dd class="is-green">+{{ formatXp(data.totalXp) }}</dd></div>
        <div v-if="data.daily"><dt>Days trained</dt><dd>{{ data.activeDays }}</dd></div>
        <div><dt>Levels</dt><dd>+{{ data.levelsGained }}</dd></div>
      </dl>
    </div>
  </template>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import CampFire from '@/components/campfires/CampFire.vue'
import WrappedActivityList from '@/components/wrapped/WrappedActivityList.vue'
import Confetti from '@/components/wrapped/WrappedConfetti.vue'
import { capeFile } from '@/utils/capeImage'
import { gameImage } from '@/utils/gameImage'
import { formatXp, skillIconSrc } from '@/utils/osrsSkills'
import { barHeight, dayLabel, dayLong, rangeLabel } from '@/utils/wrapped'
import { CLUE_ART, LAMP_ART, capeArt, fireFor, skillArt, titleArt, titleCluster, titleCount, titleNumber } from '@/utils/wrappedLooks'

// One slide of a Wrapped (every one but the start), drawn from the year's numbers. The story plays them, and the Wrapped page shows the same
// ones with example numbers: `still` draws a slide at rest, with the final figure and no confetti.
const props = defineProps({
  slide: { type: String, required: true },
  data: { type: Object, required: true },
  still: { type: Boolean, default: false },
})

const top = computed(() => props.data.skills[0] || null)
const capeSrc = (skill) => gameImage('art', capeArt(capeFile(skill)))
const personaSrc = computed(() => (props.slide === 'persona' ? gameImage('art', titleArt(props.data, capeFile)) : ''))
const cluster = computed(() => (props.slide === 'persona' ? titleCluster(props.data).map((file) => gameImage('art', file)) : []))
// A picture that does not arrive is left out, or something smaller takes its place.
const missing = ref(new Set())
const lose = (src) => (missing.value = new Set(missing.value).add(src))
const shows = (src) => !!src && !missing.value.has(src)
const itemSrc = (skill) => (skillArt(skill) ? gameImage('art', skillArt(skill)) : '')
const lampSrc = gameImage('art', LAMP_ART)
const clueSrc = gameImage('art', CLUE_ART)
const topMonth = computed(() => Math.max(...(props.data.months || []).map((m) => m.xp), 0))
const monthsLabel = computed(() => `XP gained in each month of ${props.data.year}`)
const nines = computed(() => props.data.ninetyNines || [])
const bosses = computed(() => props.data.activities?.bosses || null)
const extras = computed(() => props.data.activities?.extras || null)
const moments = computed(() => (props.data.milestones || []).filter((m) => m.kind !== '99'))
const ninesLine = computed(() => {
  if (props.data.maxed) return 'Every skill at 99. Time to put the cape on.'
  const n = nines.value.length
  return n === 1 ? 'Welcome to the club.' : n <= 3 ? 'On a roll.' : n <= 6 ? 'Absolutely unstoppable.' : 'A year people will talk about.'
})
const streakLine = computed(() => {
  const d = props.data.streak.days
  return d >= 60 ? 'Rain or shine, you showed up.' : d >= 30 ? 'A whole month without a day off.' : 'A full week without missing a day.'
})

// The big number counts up when a slide arrives (not for people who asked for less motion).
const shown = ref(0)
let frame = 0
const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const target = computed(() => {
  const w = props.data
  if (props.slide === 'xp') return w.totalXp
  if (props.slide === 'skill') return top.value?.xp || 0
  if (props.slide === 'day') return w.bestDay?.xp || 0
  if (props.slide === 'streak') return w.streak.days
  if (props.slide === 'levels') return w.levelsGained
  if (props.slide === 'nines' && w.ninetyNines.length > 1) return w.ninetyNines.length
  if (props.slide === 'bosses') return bosses.value?.headline || 0
  if (props.slide === 'extras') return extras.value?.headline || 0
  return 0
})
const isXp = computed(() => ['xp', 'skill', 'day'].includes(props.slide))
const isCount = computed(() => props.slide === 'bosses' || props.slide === 'extras')
const countText = computed(() => {
  const n = Math.round(shown.value)
  return isXp.value ? formatXp(n) : isCount.value ? n.toLocaleString('en-US') : String(n)
})
// A long kill count is set smaller so it stays on one line (judged on the final figure, so it does not change size while counting up).
const isLong = computed(() => target.value.toLocaleString('en-US').length > 6)
watch(
  target,
  () => {
    cancelAnimationFrame(frame)
    if (props.still || reduced() || !target.value) {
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
</script>
