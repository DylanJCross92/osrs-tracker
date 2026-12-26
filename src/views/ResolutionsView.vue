<template>
  <div class="rsl">
    <!-- The pitch and the name box -->
    <header class="rsl-hero">
      <!-- Fireworks in the empty space beside the pitch (never behind any text; left out on a phone) -->
      <div class="rsl-fireworks" aria-hidden="true">
        <svg viewBox="0 0 360 320" focusable="false">
          <g v-for="(b, i) in BURSTS" :key="i" class="rsl-burst" :style="{ transformOrigin: `${b.x}px ${b.y}px`, animationDelay: b.delay }">
            <line v-for="(r, k) in b.rays" :key="k" :x1="r.x1" :y1="r.y1" :x2="r.x2" :y2="r.y2" :stroke="b.color" stroke-width="3" stroke-linecap="round" />
            <circle v-for="(r, k) in b.rays" :key="`t${k}`" :cx="r.tx" :cy="r.ty" r="3.2" :fill="b.color" />
            <circle :cx="b.x" :cy="b.y" r="5" :fill="b.color" />
          </g>
          <circle v-for="(s, i) in STARS" :key="`s${i}`" class="rsl-star" :cx="s.x" :cy="s.y" :r="s.r" :style="{ animationDelay: s.delay }" />
        </svg>
      </div>
      <p class="rsl-kicker"><span class="rsl-spark" aria-hidden="true">✦</span>New year, new goals</p>
      <h1>Your <span class="rsl-year">{{ year }}</span> OSRS resolutions</h1>
      <p class="rsl-count"><i aria-hidden="true" />{{ countdown }}</p>
      <p class="rsl-sub">Pick what you want to finish this year. We work out the hours from your real stats and tell you if it fits, and when it would be done.</p>
      <div class="rsl-who">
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
            <p v-if="loading" class="pt-hint">Reading your stats…</p>
            <span v-else hidden />
          </template>
        </PlannerPlayerBox>
      </div>
      <ul class="rsl-trust" aria-label="Good to know">
        <li>Free</li>
        <li>No sign-up</li>
        <li>Hours from the planner</li>
      </ul>
    </header>

    <!-- 1. What -->
    <section class="rsl-sec" aria-labelledby="rsl-pick">
      <h2 id="rsl-pick"><span class="rsl-n">1</span>What do you want to do?</h2>
      <div class="rsl-chips" role="group" aria-label="Resolutions">
        <button
          v-for="p in PRESETS"
          :key="p.id"
          type="button"
          class="rsl-chip"
          :class="{ 'is-on': chosen.includes(p.id) }"
          :aria-pressed="chosen.includes(p.id)"
          @click="toggle(p.id)"
        >
          <img v-if="p.cape" :src="capeImage(p.cape)" alt="" width="28" height="28" loading="lazy" />
          <span v-else class="rsl-badge" aria-hidden="true">{{ p.badge }}</span>
          <span class="rsl-chip-text"><b>{{ p.title }}</b><small>{{ p.blurb }}</small></span>
        </button>
        <button v-for="g in ownGoals" :key="g.id" type="button" class="rsl-chip is-on" aria-pressed="true" :title="'Tap to remove'" @click="toggle(g.id)">
          <img :src="skillIconSrc(g.skill)" alt="" width="28" height="28" />
          <span class="rsl-chip-text"><b>{{ g.title }}</b><small>{{ g.blurb }}</small></span>
          <span class="rsl-chip-x" aria-hidden="true">×</span>
        </button>
      </div>

      <!-- Your own goal: any skill, to a level or an amount of XP -->
      <div class="rsl-own" role="group" aria-label="Add your own goal">
        <span class="rsl-own-label">Your own goal: tap a skill</span>
        <div ref="skillsWrap" class="rsl-skills-wrap">
          <div class="rsl-skills" role="group" aria-label="Skills">
            <button v-for="skill in SKILL_NAMES" :key="skill" type="button" class="rsl-skill" :class="{ 'is-on': ownSkill === skill }" :aria-pressed="ownSkill === skill" :aria-expanded="ownSkill === skill" @click="pickSkill(skill, $event)">
              <img :src="skillIconSrc(skill)" alt="" width="24" height="24" loading="lazy" />
              <span>{{ skill }}</span>
            </button>
          </div>
          <!-- A small popup beside the skill: the level or XP to reach, and a date to hit it by -->
          <form v-if="ownSkill" class="rsl-pop" :style="popStyle" role="dialog" :aria-label="`${ownSkill} goal`" @submit.prevent="addOwn()" @keydown.esc="closePop">
            <span class="rsl-pop-arrow" :style="{ left: popArrow }" aria-hidden="true" />
            <div class="rsl-pop-head">
              <img :src="skillIconSrc(ownSkill)" alt="" width="28" height="28" />
              <b>{{ ownSkill }} to…</b>
              <div class="rsl-unit" role="group" aria-label="Level or XP">
                <button type="button" :class="{ 'is-on': ownUnit === 'level' }" :aria-pressed="ownUnit === 'level'" @click="setUnit('level')">Level</button>
                <button type="button" :class="{ 'is-on': ownUnit === 'xp' }" :aria-pressed="ownUnit === 'xp'" @click="setUnit('xp')">XP</button>
              </div>
              <button type="button" class="rsl-pop-x" aria-label="Close" @click="closePop">×</button>
            </div>
            <div class="rsl-quick-goals">
              <button v-for="q in quickTargets" :key="q.text" type="button" class="rsl-q" :class="{ 'is-on': ownTarget === q.text }" :aria-pressed="ownTarget === q.text" @click="ownTarget = q.text">{{ q.label }}</button>
            </div>
            <input v-model="ownTarget" class="rsl-own-input" type="text" inputmode="decimal" autocomplete="off" :placeholder="ownUnit === 'level' ? 'Or type a level' : 'Or type XP, like 13m'" :aria-label="ownUnit === 'level' ? 'Target level' : 'Target XP'" :aria-invalid="!!ownError" />
            <label class="rsl-pop-date">
              <span>Hit it by <small>(optional)</small></span>
              <input v-model="ownDate" type="date" :min="dateMin" :max="dateMax" />
            </label>
            <div class="rsl-quick-goals">
              <button v-for="d in quickDates" :key="d.label" type="button" class="rsl-q" :class="{ 'is-on': ownDate === d.date }" :aria-pressed="ownDate === d.date" @click="ownDate = ownDate === d.date ? '' : d.date">{{ d.label }}</button>
            </div>
            <p v-if="popPreview" class="rsl-pop-preview" :class="`is-${popPreview.tone}`"><b>{{ popPreview.headline }}.</b> {{ popPreview.detail }}</p>
            <p v-if="ownError" class="rsl-own-error" role="alert">{{ ownError }}</p>
            <button type="submit" class="btn btn-primary rsl-own-add">Add goal</button>
          </form>
        </div>
        <p v-if="!ownSkill" class="rsl-own-hint">Then pick a level or XP, and a date if you want one. It counts from your {{ player ? 'real' : 'example' }} XP.</p>
      </div>
    </section>

    <!-- 2. How much you play -->
    <section class="rsl-sec" aria-labelledby="rsl-pace">
      <h2 id="rsl-pace"><span class="rsl-n">2</span>How much do you play?</h2>
      <!-- The number can be typed: any amount up to every hour in a week -->
      <div class="rsl-pace-out">
        <input v-model="hoursText" class="rsl-hours" type="text" inputmode="numeric" autocomplete="off" aria-label="Hours a week" :aria-describedby="'rsl-hours-hint'" @input="typeHours" @blur="hoursText = String(hoursPerWeek)" @keydown.enter.prevent="$event.target.blur()" />
        <span>hours a week</span>
        <small>about {{ perDay }} a day</small>
      </div>
      <!-- Minus and plus for one hour at a time, a big handle to drag, and the usual amounts one tap away -->
      <div class="rsl-dial">
        <button type="button" class="rsl-step" aria-label="One hour a week less" :disabled="hoursPerWeek <= MIN_HOURS_PER_WEEK" @click="nudge(-1)">−</button>
        <input :value="Math.min(hoursPerWeek, SLIDER_MAX_HOURS)" class="rsl-range" type="range" :min="MIN_HOURS_PER_WEEK" :max="SLIDER_MAX_HOURS" step="1" aria-label="Hours a week (the slider goes to 60, type any number up to 168)" :style="{ '--fill': fill }" @input="hoursPerWeek = Number($event.target.value)" />
        <button type="button" class="rsl-step" aria-label="One hour a week more" :disabled="hoursPerWeek >= MAX_HOURS_PER_WEEK" @click="nudge(1)">+</button>
      </div>
      <div class="rsl-quick" role="group" aria-label="Usual amounts">
        <button v-for="h in QUICK" :key="h" type="button" class="rsl-q" :class="{ 'is-on': hoursPerWeek === h }" :aria-pressed="hoursPerWeek === h" @click="hoursPerWeek = h">{{ h }} h</button>
      </div>
      <p id="rsl-hours-hint" class="rsl-own-hint">Type any number, up to {{ MAX_HOURS_PER_WEEK }}: that is every hour in a week.</p>
    </section>

    <!-- 3. The answer -->
    <section class="rsl-sec" aria-labelledby="rsl-answer">
      <h2 id="rsl-answer"><span class="rsl-n">3</span>Does it fit in {{ year }}?</h2>
      <p v-if="!player" class="rsl-example">An example account, not yours. <button type="button" class="btn-text" @click="toTop">Type your name</button> to see your own.</p>

      <!-- What it all comes to, in one line (with a little celebration when everything fits) -->
      <div v-if="!loading && result.items.length" class="rsl-verdict" :class="`is-${summary.tone}`" role="status">
        <span class="rsl-confetti" aria-hidden="true"><i v-for="p in confetti" :key="p.id" :style="p.style" /></span>
        <b>{{ summary.big }}</b>
        <small>{{ summary.small }}</small>
      </div>

      <div v-if="loading" class="rsl-rows dash-sk" aria-busy="true" aria-label="Working it out">
        <div v-for="n in 3" :key="n" class="rsl-row" aria-hidden="true"><div class="rsl-row-main"><b class="sk sk-w140">Resolution</b><small class="sk sk-w100">Hours</small></div><div class="rsl-row-when"><b class="sk sk-w120">By Month 0000</b></div></div>
      </div>
      <p v-else-if="!result.items.length" class="rsl-empty">Pick at least one resolution above.</p>
      <template v-else>
        <div class="rsl-months" aria-hidden="true"><span v-for="m in MONTHS" :key="m">{{ m }}</span></div>
        <ul class="rsl-rows">
          <li v-for="(it, i) in result.items" :key="it.id" class="rsl-row" :class="`is-${verdicts[i].tone}`">
            <div class="rsl-row-main">
              <b>{{ it.title }}</b>
              <small>{{ it.done ? 'Nothing left to train' : `${formatHours(it.hours)} of training` }}</small>
              <button v-if="player && it.goals.length" type="button" class="btn-text rsl-row-plan" @click="toPlanner(it.goals, 'row')">Add to planner →</button>
            </div>
            <div class="rsl-row-when">
              <b>{{ verdicts[i].headline }}</b>
              <small>{{ verdicts[i].detail }}</small>
            </div>
            <!-- Where it lands in the year: a bar from the start of training to the finish, on a lane of twelve months -->
            <div v-if="bars[i]" class="rsl-lane" aria-hidden="true">
              <i class="rsl-bar" :class="{ 'is-over': bars[i].over }" :style="{ left: pct(bars[i].left), width: pct(bars[i].width) }" />
              <i v-if="bars[i].mark != null" class="rsl-flag" :style="{ left: pct(bars[i].mark) }" />
            </div>
          </li>
        </ul>
        <div v-if="result.together.count > 1" class="rsl-together" :class="together.tone === 'short' ? 'is-short' : 'is-fits'">
          <div>
            <small>All of them together</small>
            <b>{{ formatHours(result.together.hours) }} of training</b>
            <span>A skill that two of them share is counted once.</span>
          </div>
          <div class="rsl-row-when">
            <b>{{ together.headline }}</b>
            <small>{{ together.detail }}</small>
          </div>
          <div v-if="togetherBar" class="rsl-lane" aria-hidden="true">
            <i class="rsl-bar" :class="{ 'is-over': togetherBar.over }" :style="{ left: pct(togetherBar.left), width: pct(togetherBar.width) }" />
          </div>
        </div>
        <!-- Make them real: the planner gets a goal for each skill, from the player's own XP -->
        <div v-if="plannable.length" class="rsl-plan">
          <button type="button" class="btn btn-primary" :disabled="!player" @click="toPlanner(plannableGoals, 'all')">Set {{ plannable.length > 1 ? 'these' : 'this' }} as goals in the planner →</button>
          <p v-if="!player" class="rsl-own-hint">Type your name above to set goals from your own stats.</p>
          <p v-else class="rsl-own-hint">Each skill becomes a goal with its best route{{ hasQuestCape ? '. Tick the quest cape off in the ' : '' }}<template v-if="hasQuestCape"><RouterLink :to="{ name: 'quests' }">quest tracker</RouterLink></template>.</p>
        </div>
      </template>
    </section>

    <!-- 4. Share it -->
    <section v-if="player && result.items.length" class="rsl-sec rsl-share" aria-labelledby="rsl-share">
      <h2 id="rsl-share"><span class="rsl-n">4</span>Post it</h2>
      <p class="rsl-sub">A picture for Reddit, Discord or a clan chat. Tell people yours and ask what theirs are.</p>
      <button type="button" class="rsl-preview share-preview" :disabled="!blob" :aria-label="blob ? 'Download your resolutions picture' : 'Drawing the picture'" @click="downloadImage">
        <span class="share-modal-preview">
          <span v-if="!blob && !imageFailed" class="empty-hint">Drawing your card…</span>
          <span v-else-if="imageFailed" class="empty-hint">Could not draw the picture.</span>
          <img v-if="previewUrl" :src="previewUrl" :alt="`${player.displayName}'s ${year} OSRS resolutions`" />
        </span>
      </button>
      <div class="rsl-actions">
        <CopyButton class="btn btn-primary" :disabled="!blob" :action="downloadImage" done-label="Saved!"><ShareIcon name="download" />Download image</CopyButton>
        <CopyButton v-if="canCopyImage" class="btn btn-ghost" :disabled="!blob" :action="copyImage"><ShareIcon name="image" />Copy image</CopyButton>
        <CopyButton class="btn btn-ghost" :action="copyLink"><ShareIcon name="link" />Copy link</CopyButton>
        <a class="btn btn-ghost" :href="redditUrl" target="_blank" rel="noopener" @click="track('resolutions_share', { method: 'reddit' })"><ShareIcon name="reddit" />Reddit</a>
        <a class="btn btn-ghost" :href="xUrl" target="_blank" rel="noopener" @click="track('resolutions_share', { method: 'x' })"><ShareIcon name="x" />Post on X</a>
        <button v-if="canNativeShare" class="btn btn-ghost" type="button" @click="nativeShare"><ShareIcon name="share" />More</button>
      </div>
      <p class="empty-hint">Posts cannot carry the picture for you: download or copy it, then attach it.</p>
    </section>

    <!-- Where this goes next -->
    <section class="rsl-sec rsl-next" aria-label="Turn it into a plan">
      <h2>Ready to start?</h2>
      <p>The <RouterLink to="/planner">Account Planner</RouterLink> turns any of these into a step by step plan with the best method at every level, and your <RouterLink to="/quests">quest tracker</RouterLink> takes finished quests off the quest cape. See your year so far in <RouterLink :to="wrappedLink">OSRS Wrapped</RouterLink>.</p>
    </section>
  </div>
</template>

<script setup>
import '@/assets/css/resolutions.css'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CopyButton from '@/components/CopyButton.vue'
import PlannerPlayerBox from '@/components/planner/PlannerPlayerBox.vue'
import ShareIcon from '@/components/ShareIcon.vue'
import { playersApi } from '@/api/players'
import { useDoneQuests } from '@/composables/useDoneQuests'
import { useToast } from '@/composables/useToast'
import { useTrackerPlayer } from '@/composables/useTrackerPlayer'
import { SAMPLE_LEVELS } from '@/utils/homeSamplePlan'
import { track } from '@/utils/analytics'
import { countdownText } from '@/utils/resolutionYear'
import { capeImage } from '@/utils/capeImage'
import { addGoalsToPlan } from '@/utils/addGoalToPlan'
import { setPageMeta } from '@/utils/pageMeta'
import { formatHours, xpAtLevel } from '@/utils/planner'
import { SKILL_NAMES, skillIconSrc } from '@/utils/osrsSkills'
import { saveRouteImage } from '@/utils/routeImage'
import { drawResolutionImage, resolutionFileName } from '@/utils/resolutionImage'
import {
  MAX_HOURS_PER_WEEK,
  MIN_HOURS_PER_WEEK,
  PRESETS,
  SLIDER_MAX_HOURS,
  cardModel,
  describeResolution,
  goalFromInput,
  headline,
  mergeGoals,
  parseResolutionQuery,
  planResolutions,
  resolutionQuery,
  timelineBar,
  resolutionYear,
  splitDeadline,
  verdict,
  withDeadline,
} from '@/utils/resolutions'

// New year's resolutions for an OSRS account. Everything is worked out in the browser from the planner's own engine; the page keeps nothing, and the link
// carries the choices (?u=name&r=max-cape,s-slayer&h=15) so a post can open on the same answer.
const route = useRoute()
const router = useRouter()
const { showToast } = useToast()
const year = resolutionYear()
const QUICK = [5, 10, 15, 20, 30, 40]
const MONTHS = ['J', 'F', 'M', 'A', 'M', 'J', 'J', 'A', 'S', 'O', 'N', 'D']

// The fireworks: three bursts of rays in gold, cream and amber, drawn once. Each starts small and blooms, one after another.
const ray = (b, i, n, a, z) => ({ x1: b.x + Math.cos((i / n) * 2 * Math.PI + a) * b.r * 0.34, y1: b.y + Math.sin((i / n) * 2 * Math.PI + a) * b.r * 0.34, x2: b.x + Math.cos((i / n) * 2 * Math.PI + a) * b.r * z, y2: b.y + Math.sin((i / n) * 2 * Math.PI + a) * b.r * z, tx: b.x + Math.cos((i / n) * 2 * Math.PI + a) * b.r * (z + 0.12), ty: b.y + Math.sin((i / n) * 2 * Math.PI + a) * b.r * (z + 0.12) })
const BURSTS = [
  { x: 110, y: 120, r: 92, color: '#f0c976', delay: '0s', a: 0 },
  { x: 255, y: 70, r: 62, color: '#fff1c4', delay: '1.3s', a: 0.2 },
  { x: 250, y: 215, r: 72, color: '#e0a04a', delay: '2.6s', a: 0.12 },
].map((b) => ({ ...b, rays: Array.from({ length: 14 }, (_, i) => ray(b, i, 14, b.a, 0.82)) }))
const STARS = [
  { x: 40, y: 40, r: 3, delay: '0.4s' }, { x: 330, y: 150, r: 2.6, delay: '1.1s' }, { x: 175, y: 275, r: 2.4, delay: '2s' }, { x: 320, y: 20, r: 2.2, delay: '2.8s' }, { x: 30, y: 250, r: 2.6, delay: '1.7s' },
]

setPageMeta({
  title: `OSRS New Year's Resolutions ${year}: Will Your Goals Fit?`,
  description: `Pick your ${year} OSRS goals, like max cape or quest cape, and see how many hours each takes from your real stats, whether it fits in the year and when you would finish. Free.`,
  path: '/resolutions',
})

const { player, loading, error, load, clear } = useTrackerPlayer()
const doneQuests = useDoneQuests()

// What was asked for in the link, if anything.
const asked = parseResolutionQuery(route.query)
const chosen = ref(asked.ids.length ? asked.ids : ['max-cape'])
const hoursPerWeek = ref(asked.hoursPerWeek)
// The goals in one skill (99, or the person's own level or XP) are shown as chips of their own, after the presets.
const ownGoals = computed(() => chosen.value.map(describeResolution).filter((g) => g?.skill))
// How far along the slider the handle is, so the track can be filled up to it.
const fill = computed(() => `${((Math.min(hoursPerWeek.value, SLIDER_MAX_HOURS) - MIN_HOURS_PER_WEEK) / (SLIDER_MAX_HOURS - MIN_HOURS_PER_WEEK)) * 100}%`)
// The typed hours: a whole number from 1 to 168 sets the pace as it is typed (more than 168 becomes 168); an empty or half-typed box leaves the pace as it was until it is left.
const hoursText = ref(String(hoursPerWeek.value))
function typeHours() {
  const digits = String(hoursText.value).replace(/\D/g, '').slice(0, 4)
  const n = Number(digits)
  hoursText.value = digits && n > MAX_HOURS_PER_WEEK ? String(MAX_HOURS_PER_WEEK) : digits
  const v = Number(hoursText.value)
  if (v >= MIN_HOURS_PER_WEEK) hoursPerWeek.value = v
}
watch(hoursPerWeek, (v) => {
  if (Number(hoursText.value) !== v) hoursText.value = String(v)
})
const nudge = (by) => (hoursPerWeek.value = Math.min(MAX_HOURS_PER_WEEK, Math.max(MIN_HOURS_PER_WEEK, hoursPerWeek.value + by)))
// The countdown to the new year, kept fresh every half minute.
const now = ref(new Date())
let tick = null
onMounted(() => (tick = setInterval(() => (now.value = new Date()), 30_000)))
onBeforeUnmount(() => clearInterval(tick))
const countdown = computed(() => countdownText(year, now.value))
const pct = (f) => `${Math.round(f * 1000) / 10}%`
const bars = computed(() => result.value.items.map((it) => timelineBar(it, result.value.span)))
const togetherBar = computed(() => (result.value.together.count > 1 ? timelineBar({ ...result.value.together, done: false }, result.value.span) : null))

const perDay = computed(() => {
  const d = hoursPerWeek.value / 7
  return d < 1 ? `${Math.round(d * 60)} min` : `${Math.round(d * 10) / 10} h`
})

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
async function loadNamed(name) {
  suggestions.value = []
  await load(name, { typed: true })
}
const submit = () => loadNamed(typed.value)
function pick(p) {
  typed.value = p.displayName || p.username
  loadNamed(typed.value)
}
function onBlur() {
  focused.value = false
  if (!player.value && typed.value.trim().length > 1 && !suggestions.value.length) setTimeout(() => !suggestions.value.length && !player.value && load(typed.value, { typed: true }), 150)
}
function change() {
  clear()
  typed.value = ''
}
const toTop = () => window.scrollTo({ top: 0, behavior: 'smooth' })
// A link with a name opens on that player. The visitor's own saved player may be loading at the same moment, so wait for it. The name from a link
// is not typed by the visitor, so it never becomes "their" player.
onMounted(() => {
  if (!asked.name) return
  const open = () => {
    if (!player.value || player.value.displayName.toLowerCase() !== asked.name.toLowerCase()) load(asked.name)
  }
  if (!loading.value) return open()
  const stop = watch(loading, (v) => {
    if (v) return
    stop()
    open()
  })
})

// The answer. Without a player it is for the sample account, said so on the page, and nothing can be shared.
const sampleSkills = Object.fromEntries(SKILL_NAMES.map((s) => [s, { xp: xpAtLevel(SAMPLE_LEVELS[s] || (s === 'Hitpoints' ? 10 : 1)) }]))
const skillsNow = computed(() => player.value?.latest?.skills || sampleSkills)
const result = computed(() => planResolutions(chosen.value, { skills: skillsNow.value, doneQuests: doneQuests.value, hoursPerWeek: hoursPerWeek.value }))
const verdicts = computed(() => result.value.items.map((it) => verdict(it, year, hoursPerWeek.value)))
const together = computed(() => verdict({ ...result.value.together, done: false }, year, hoursPerWeek.value))

// The planner: every skill goal of the chosen resolutions (a skill two of them share once, at its highest target), from the player's own XP.
const plannable = computed(() => result.value.items.filter((i) => !i.done && i.goals?.length))
const plannableGoals = computed(() => mergeGoals(plannable.value.map((i) => i.goals)))
const hasQuestCape = computed(() => result.value.items.some((i) => i.id === 'quest-cape' && !i.done))
function toPlanner(goals, from) {
  if (!player.value || !goals.length) return
  track('resolutions_to_planner', { from, goals: goals.length })
  router.push(addGoalsToPlan({ goals, hoursPerDay: Math.max(0.5, Math.round((hoursPerWeek.value / 7) * 2) / 2), username: player.value.username }))
}
// The one line above the rows, and a little celebration the moment everything comes to fit (a burst of confetti inside that line, never over the page).
const openItems = computed(() => result.value.items.filter((i) => !i.done))
const allFit = computed(() => openItems.value.length > 0 && result.value.together.fits)
const summary = computed(() => {
  if (!openItems.value.length) return { tone: 'fits', big: 'Already done', small: 'Every one of these is finished. Time for a bigger goal?' }
  const big = headline(result.value)
  return allFit.value
    ? { tone: 'fits', big, small: `It all fits in ${year}. Go get it.` }
    : { tone: 'short', big, small: 'Play a little more, or leave a goal out, and it fits.' }
})
const confetti = ref([])
let confettiTimer = null
const unit = (i, k) => {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return x - Math.floor(x)
}
const CONFETTI_COLORS = ['#f0c976', '#fff1c4', '#e0a04a', '#7cb869', '#d9af52']
function celebrate() {
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
  confetti.value = Array.from({ length: 30 }, (_, i) => ({
    id: i,
    style: { left: `${Math.round(unit(i, 1) * 100)}%`, '--dx': `${Math.round((unit(i, 2) - 0.5) * 90)}px`, '--rot': `${Math.round(unit(i, 3) * 720 - 360)}deg`, animationDelay: `${(unit(i, 4) * 0.35).toFixed(2)}s`, background: CONFETTI_COLORS[i % CONFETTI_COLORS.length] },
  }))
  clearTimeout(confettiTimer)
  confettiTimer = setTimeout(() => (confetti.value = []), 2400)
}
watch(allFit, (now2, was) => now2 && !was && celebrate())
onBeforeUnmount(() => clearTimeout(confettiTimer))

function toggle(id) {
  chosen.value = chosen.value.includes(id) ? chosen.value.filter((x) => x !== id) : [...chosen.value, id]
  track('resolutions_pick', { id })
}
// Your own goal: a skill and a level or an amount of XP. Adding the same one twice does nothing.
const ownSkill = ref('')
const ownDate = ref('')
const skillsWrap = ref(null)
const popStyle = ref({})
const popArrow = ref('24px')
const ownUnit = ref('level')
const ownTarget = ref('')
const ownError = ref('')
function setUnit(unit) {
  ownUnit.value = unit
  ownError.value = ''
}
const QUICK_LEVELS = [50, 70, 80, 85, 90, 92, 95, 99]
const QUICK_XP = [['1M', '1m'], ['5M', '5m'], ['13M', '13m'], ['50M', '50m'], ['100M', '100m'], ['200M', '200m']]
const quickTargets = computed(() => (ownUnit.value === 'level' ? QUICK_LEVELS.map((n) => ({ text: String(n), label: String(n) })) : QUICK_XP.map(([label, text]) => ({ text, label: `${label} XP` }))))
// The popup sits under the tile that was tapped, as far left as keeps it on the page, with its little arrow pointing at the tile.
function pickSkill(skill, event) {
  if (ownSkill.value === skill) return closePop()
  ownSkill.value = skill
  ownTarget.value = ''
  ownError.value = ''
  const tile = event?.currentTarget
  const wrap = skillsWrap.value
  if (tile && wrap?.clientWidth) {
    const width = Math.min(340, wrap.clientWidth)
    const left = Math.max(0, Math.min(tile.offsetLeft, wrap.clientWidth - width))
    popStyle.value = { left: `${left}px`, top: `${tile.offsetTop + tile.offsetHeight + 10}px` }
    popArrow.value = `${Math.max(16, Math.min(tile.offsetLeft + tile.offsetWidth / 2 - left, width - 16))}px`
  } else {
    popStyle.value = {}
    popArrow.value = '24px'
  }
  nextTick(showPop)
}
// Bring the whole popup into view if it is cut off by the bottom of the screen (it keeps clear of the sticky bars).
function showPop() {
  skillsWrap.value?.querySelector('.rsl-pop')?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
}
function closePop() {
  ownSkill.value = ''
  ownTarget.value = ''
  ownDate.value = ''
  ownError.value = ''
}
function onDocClick(e) {
  if (ownSkill.value && skillsWrap.value && !skillsWrap.value.contains(e.target)) closePop()
}
onMounted(() => document.addEventListener('click', onDocClick))
onBeforeUnmount(() => document.removeEventListener('click', onDocClick))

// The date to hit it by: from tomorrow to the end of the year after next, with a few quick picks.
const isoDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const dateMin = computed(() => isoDay(new Date(now.value.getFullYear(), now.value.getMonth(), now.value.getDate() + 1)))
const dateMax = `${year + 1}-12-31`
const quickDates = computed(() => {
  const n = now.value
  const inMonths = (m) => isoDay(new Date(n.getFullYear(), n.getMonth() + m, n.getDate()))
  return [
    { label: '3 months', date: inMonths(3) },
    { label: '6 months', date: inMonths(6) },
    { label: `End of ${year}`, date: `${year}-12-31` },
  ]
})
// What the goal in the popup would come to, worked out as it is filled in.
const popId = computed(() => {
  if (!ownSkill.value || !String(ownTarget.value).trim()) return null
  const r = goalFromInput(ownSkill.value, ownUnit.value, ownTarget.value)
  return r.id ? withDeadline(r.id, ownDate.value) : null
})
const popPreview = computed(() => {
  if (!popId.value) return null
  const it = planResolutions([popId.value], { skills: skillsNow.value, doneQuests: doneQuests.value, hoursPerWeek: hoursPerWeek.value, now: now.value }).items[0]
  if (!it) return null
  const v = verdict(it, year, hoursPerWeek.value)
  return v.tone === 'done' ? { tone: 'done', headline: 'Already there.', detail: 'You are past this one, so it would add nothing.' } : v
})
watch(() => !!popPreview.value, () => nextTick(showPop))
// Add goal (or Enter) puts the chosen level or XP, and its date if there is one, on the list. The same goal with a new date replaces the old one.
function addOwn() {
  const r = goalFromInput(ownSkill.value, ownUnit.value, ownTarget.value)
  if (r.error) {
    ownError.value = r.error
    return
  }
  const id = withDeadline(r.id, ownDate.value)
  // the same goal with another date (or none) is the same goal: it is replaced, not listed twice
  chosen.value = [...chosen.value.filter((x) => splitDeadline(x).base !== r.id), id]
  track('resolutions_pick', { id: r.id, dated: !!ownDate.value })
  closePop()
}

// The link keeps the page in step with what is chosen, so copying the address bar shares the same answer.
const query = computed(() => resolutionQuery({ name: player.value?.displayName || '', ids: chosen.value, hoursPerWeek: hoursPerWeek.value }))
let queryTimer = null
watch(
  query,
  (q) => {
    clearTimeout(queryTimer)
    queryTimer = setTimeout(() => router.replace({ query: q }).catch(() => {}), 400)
  },
  { deep: true },
)
onBeforeUnmount(() => clearTimeout(queryTimer))

// The picture: drawn here in the browser once there is a player, redrawn when the answer changes.
const blob = ref(null)
const previewUrl = ref('')
const imageFailed = ref(false)
let drawTimer = null
let drawn = 0
watch(
  () => (player.value && result.value.items.length ? JSON.stringify(cardModel(result.value, { name: player.value.displayName })) : ''),
  (key) => {
    clearTimeout(drawTimer)
    if (!key) {
      blob.value = null
      previewUrl.value = ''
      return
    }
    drawTimer = setTimeout(async () => {
      const ask = ++drawn
      imageFailed.value = false
      try {
        const b = await drawResolutionImage(JSON.parse(key))
        if (ask !== drawn) return
        if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
        blob.value = b
        previewUrl.value = URL.createObjectURL(b)
      } catch {
        if (ask === drawn) imageFailed.value = true
      }
    }, 250)
  },
  { immediate: true },
)
onBeforeUnmount(() => {
  clearTimeout(drawTimer)
  drawn++
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
})

const url = computed(() => {
  const q = new URLSearchParams(query.value).toString()
  return `https://tickgains.com/resolutions${q ? `?${q}` : ''}`
})
const postText = computed(() => `${headline(result.value)}. Work out your ${year} OSRS resolutions:`)
const xUrl = computed(() => `https://twitter.com/intent/tweet?text=${encodeURIComponent(postText.value)}&url=${encodeURIComponent(url.value)}`)
const redditUrl = computed(() => `https://www.reddit.com/submit?url=${encodeURIComponent(url.value)}&title=${encodeURIComponent(`${headline(result.value)} (my ${year} OSRS resolutions)`)}`)
const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'
const canCopyImage = typeof navigator !== 'undefined' && !!navigator.clipboard?.write && typeof ClipboardItem !== 'undefined'
const wrappedLink = computed(() => (player.value ? { name: 'wrapped', params: { username: player.value.username } } : { name: 'wrappedLanding' }))

async function copyLink() {
  track('resolutions_share', { method: 'link' })
  try {
    await navigator.clipboard.writeText(url.value)
    return true
  } catch {
    showToast('Could not copy. Copy the address from the bar instead.')
    return false
  }
}
async function downloadImage() {
  if (!blob.value) return false
  track('resolutions_share', { method: 'download_image' })
  const result = await saveRouteImage(blob.value, resolutionFileName(`${year} resolutions ${player.value?.displayName || ''}`), { share: false })
  if (result === 'saved') showToast('Picture saved')
  return result === 'saved'
}
async function copyImage() {
  track('resolutions_share', { method: 'copy_image' })
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': Promise.resolve(blob.value) })])
    showToast('Image copied')
    return true
  } catch {
    showToast('Your browser blocked copying here. Use Download image instead.')
    return false
  }
}
async function nativeShare() {
  track('resolutions_share', { method: 'native' })
  try {
    await navigator.share({ title: headline(result.value), text: postText.value, url: url.value })
  } catch {
    /* dismissed */
  }
}
</script>
