<template>
  <div v-if="def && page" class="calc-dir planner tr pg vs">
    <header class="tr-head vs-head">
      <nav class="calc-crumbs" aria-label="Breadcrumb"><RouterLink to="/vs">Method comparisons</RouterLink> <span aria-hidden="true">/</span> <span>{{ page.name }}</span></nav>
      <h1><img :src="skillIconSrc(page.skill)" :alt="`${page.skill} icon`" width="28" height="28" />{{ page.h1 }}</h1>
      <p class="calc-lead">{{ page.lead }}</p>
    </header>

    <section class="vs-top" aria-label="Compare at a level">
      <div class="vs-picker">
        <div class="vs-picker-head">
          <h2 id="vs-picker-h">Pick {{ /^[AEIOU]/.test(page.skill) ? 'an' : 'a' }} {{ page.skill }} level</h2>
          <p>Drag the slider, use the arrows, or jump to a level. The figures below follow it.</p>
        </div>
        <div class="vs-picker-row">
          <button type="button" class="vs-step" aria-label="One level lower" :disabled="level <= page.from" @click="setLevel(level - 1)">&minus;</button>
          <div class="vs-level-box"><small>{{ page.skill }} level</small><output for="vs-range">{{ level }}</output></div>
          <button type="button" class="vs-step" aria-label="One level higher" :disabled="level >= page.to" @click="setLevel(level + 1)">+</button>
          <label class="vs-slider"><span class="sr-only">{{ page.skill }} level</span>
            <input id="vs-range" :value="level" type="range" :min="page.from" :max="page.to" step="1" :style="{ '--pct': pct }" :aria-valuetext="`Level ${level}`" @input="setLevel(+$event.target.value)" />
            <span class="vs-slider-ends" aria-hidden="true"><i>{{ page.from }}</i><i>{{ page.to }}</i></span>
          </label>
        </div>
        <div class="vs-jumps" role="group" aria-label="Jump to a level">
          <span>Jump to</span>
          <button v-for="j in jumps" :key="j.level" type="button" :class="{ on: j.level === level }" :aria-pressed="j.level === level" @click="setLevel(j.level)">{{ j.label }}</button>
        </div>
      </div>

      <div class="vs-split" aria-label="Each method in detail">
        <span class="vs-badge" aria-hidden="true">VS</span>
        <article v-for="(key, i) in ['a', 'b']" :key="key" class="vs-col" :class="`is-${key}`">
          <header class="vs-col-head">
            <span class="vs-col-art" aria-hidden="true"><img :src="iconOf(page.sides[i])" alt="" width="48" height="48" /></span>
            <div class="vs-col-title">
              <h2>{{ page.names[key] }}</h2>
              <p>{{ page.skill }} {{ page.sides[i].from }} to {{ page.sides[i].to >= 99 ? '99' : page.sides[i].to }} &middot; {{ page.sides[i].effort }} effort</p>
            </div>
            <span class="vs-col-score" :class="{ lead: score[key].won > score[other(key)].won }"><b>{{ score[key].won }}</b> of {{ score.total }}<small>{{ score[key].won > score[other(key)].won ? 'ahead' : score[key].won === score[other(key)].won ? 'level' : 'behind' }}</small></span>
          </header>

          <section class="vs-col-sec" aria-label="Where it is ahead">
            <h3>Why pick {{ page.names[key] }}</h3>
            <ul class="vs-why">
              <li v-for="w in why[key]" :key="w">{{ w }}</li>
              <li v-if="!why[key].length" class="vs-why-none">It does not come out ahead on any count at these levels. See the note below for when it still makes sense.</li>
            </ul>
          </section>

          <section class="vs-col-sec" aria-label="At the chosen level">
            <h3>At level {{ level }}</h3>
            <ul class="vs-stats">
              <li v-for="st in stats[key]" :key="st.label" :class="st.state">
                <div><small>{{ st.label }}</small><b>{{ st.value }}</b><span>{{ st.sub }}</span></div>
                <em v-if="st.badge">{{ st.badge }}</em>
              </li>
            </ul>
          </section>

          <section class="vs-col-sec" aria-label="What you need">
            <h3>What you need</h3>
            <p class="vs-needs">{{ page.sides[i].requirements.length ? page.sides[i].requirements.join('; ') : 'No quest or item requirement' }}</p>
            <p v-if="page.sides[i].places.length" class="vs-where">{{ page.sides[i].places.join(' · ') }}</p>
            <ul class="vs-methods">
              <li v-for="m in page.sides[i].methods" :key="m.id">
                <RouterLink v-if="m.path" :to="m.path" @click="track('comparison_click', { comparison: page.slug, target: 'method' })">{{ m.name }}</RouterLink><template v-else>{{ m.name }}</template>
                <small>{{ m.rateText }} XP/h</small>
              </li>
            </ul>
          </section>

          <section v-if="timeRows.length" class="vs-col-sec" aria-label="Time to train">
            <h3>Time to train</h3>
            <p class="vs-col-hint">Hours of play using this method alone. Less is better.</p>
            <ul class="vs-times">
              <li v-for="t in timeRows" :key="`${t.from}-${t.to}`" :class="t[`${key}State`]">
                <span class="vs-times-range">{{ t.from }} to {{ t.to }}</span>
                <b>{{ t[key] || 'Not available' }}</b>
                <em>{{ t[`${key}Note`] }}</em>
              </li>
            </ul>
          </section>

          <section class="vs-col-sec" aria-label="Level by level">
            <h3>Level by level</h3>
            <table class="vs-levels">
              <thead><tr><th scope="col">Level</th><th scope="col" class="num">XP/h</th><th scope="col" class="num">Gp/h</th></tr></thead>
              <tbody>
                <tr v-for="b in page.bands" :key="b.level" :class="{ now: b.level === level }">
                  <td>{{ b.level }}</td>
                  <td class="num" :class="{ win: b.xp === key }">{{ b[key] ? b[key].rateText : '-' }}<small v-if="b[key]">{{ b[key].name }}</small></td>
                  <td class="num" :class="{ win: b.gp === key }">{{ b[key] ? b[key].gpText.replace('/h', '') : '-' }}</td>
                </tr>
              </tbody>
            </table>
          </section>
        </article>
      </div>
    </section>

    <section class="vs-live" aria-labelledby="vs-chart-h">
      <h2 id="vs-chart-h" class="vs-live-h">Both on one chart</h2>
      <div class="vs-chart-wrap">
        <ComparisonChart :level="level" :curve="page.curve" :names="page.names" :skill="page.skill" @update:level="setLevel" />
      </div>
    </section>

    <section class="vs-read" aria-labelledby="vs-verdict-h">
      <p class="vs-read-kicker">The bottom line</p>
      <h2 id="vs-verdict-h">Which one should you pick?</h2>
      <ul class="vs-winners" aria-label="Who comes out ahead">
        <li v-for="c in winnerChips" :key="c.label" :class="c.who ? `is-${c.who}` : ''"><small>{{ c.label }}</small><b>{{ c.text }}</b></li>
      </ul>
      <ul class="vs-verdict">
        <li v-for="v in page.verdict" :key="v">{{ v }}</li>
      </ul>
      <div class="vs-note"><b>When to pick which</b><p>{{ page.note }}</p></div>
    </section>

    <section class="vs-you" aria-labelledby="vs-you-h">
      <h2 id="vs-you-h" class="sec-title">Which is better for you?</h2>
      <CalcPlayerLookup :skill="page.skill" @loaded="onPlayer" @cleared="player = null" />
      <template v-if="mine">
        <p class="vs-you-line">
          <b>{{ player.displayName }}</b> is {{ page.skill }} level {{ mine.level }}.
          <template v-if="mine.level >= 99">Already 99: nothing left to train.</template>
          <template v-else-if="mine.better === 'a' || mine.better === 'b'">For you, <b>{{ page.names[mine.better] }}</b> gets to level {{ mine.target }} sooner.</template>
          <template v-else-if="mine.better === 'tie'">Both take about the same time to level {{ mine.target }}.</template>
        </p>
        <div v-if="mine.level < 99" class="vs-mine" aria-live="polite">
          <div v-for="key in ['a', 'b']" :key="key" :class="[`is-${key}`, { win: mine.better === key }]">
            <small>{{ page.names[key] }}</small>
            <b>{{ mine[key].hoursText || (mine[key].opensAt ? `Opens at ${mine[key].opensAt}` : mine[key].blocked ? 'Not available to you' : 'Not worked out') }}</b>
            <span v-if="mine[key].now">Now: {{ mine[key].now.name }}, {{ mine[key].now.rateText }} XP/h, {{ mine[key].now.gpText }}</span>
            <span v-else-if="mine[key].opensAt">Needs {{ page.skill }} level {{ mine[key].opensAt }}</span>
          </div>
        </div>
        <p v-if="mine.level < 99" class="planner-hint">Hours from your current XP to level {{ mine.target }}, using the faster option you can use at each level.</p>
      </template>
      <p v-else class="planner-hint">Load a name to see how long each takes from your own level, counting only what you can use.</p>
    </section>

    <section class="tr-sec goal-faq">
      <h2>Common questions</h2>
      <div v-for="f in page.faq" :key="f.q" class="goal-faq-item"><h3>{{ f.q }}</h3><p>{{ f.a }}</p></div>
    </section>

    <section class="tr-sec">
      <h2>More comparisons</h2>
      <ul class="vs-grid vs-grid-small">
        <li v-for="c in others" :key="c.slug"><RouterLink :to="c.path" class="vs-card">
          <span class="vs-card-art" aria-hidden="true"><img :src="c.iconA" alt="" width="40" height="40" /><b>VS</b><img :src="c.iconB" alt="" width="40" height="40" /></span>
          <span class="vs-card-name">{{ c.name }}</span><small>{{ c.skill }}</small>
        </RouterLink></li>
        <li><RouterLink :to="`/methods/${page.skillSlug}`" class="vs-card vs-card-plain"><span class="vs-card-name">All {{ page.skill }} methods</span><small>Every method, with levels and rates</small></RouterLink></li>
      </ul>
    </section>

    <section class="tr-sec tr-about">
      <h2>About these figures</h2>
      <p>{{ page.rateNote }}</p>
      <p v-if="priceStatus.loaded && priceStatus.updatedAt">Gp worked out from Grand Exchange prices uses live prices, updated {{ ago(priceStatus.updatedAt) }}.</p>
      <p><RouterLink to="/vs">All comparisons</RouterLink> · <RouterLink to="/methods">Training methods</RouterLink> · <RouterLink to="/planner">Account Planner</RouterLink> · <RouterLink to="/calculators">Skill calculators</RouterLink></p>
    </section>
  </div>

  <div v-else-if="!slug" class="calc-dir planner tr pg vs">
    <header class="tr-head vs-head">
      <h1>OSRS Method Comparisons</h1>
      <p class="calc-lead">Two ways to train the same skill, side by side: XP an hour, gp, effort and requirements at every level, and which one is quicker for your own account.</p>
    </header>
    <div class="vs-find">
      <div class="vs-skills" role="group" aria-label="Filter by skill">
        <button type="button" :class="{ on: !pickedSkill }" :aria-pressed="!pickedSkill" @click="pickSkill('')">All <small>{{ cards.length }}</small></button>
        <button v-for="sk in skillChips" :key="sk.skill" type="button" :class="{ on: pickedSkill === sk.skill }" :aria-pressed="pickedSkill === sk.skill" @click="pickSkill(sk.skill)">
          <img :src="skillIconSrc(sk.skill)" alt="" width="18" height="18" />{{ sk.skill }} <small>{{ sk.count }}</small>
        </button>
      </div>
      <label class="vs-search"><span class="sr-only">Search comparisons</span>
        <input v-model="query" type="search" placeholder="Search a method, e.g. chinchompas or altar" autocomplete="off" />
      </label>
    </div>
    <p v-if="pickedSkill" class="vs-find-note">
      {{ shownCards.length }} {{ pickedSkill }} comparison{{ shownCards.length === 1 ? '' : 's' }}.
      <RouterLink :to="`/methods/${skillSlugOf(pickedSkill)}`">See every {{ pickedSkill }} method</RouterLink>
    </p>
    <p v-if="!shownCards.length" class="vs-find-none">
      Nothing matches that yet. <button type="button" class="vs-link" @click="clearFind">Clear the search</button> or <RouterLink to="/methods">browse every training method</RouterLink>.
    </p>
    <ul class="vs-grid">
      <li v-for="c in shownCards" :key="c.slug">
        <RouterLink :to="c.path" class="vs-card" @click="track('comparison_click', { comparison: c.slug, source: 'index' })">
          <span class="vs-card-skill"><img :src="skillIconSrc(c.skill)" alt="" width="18" height="18" />{{ c.skill }}</span>
          <span class="vs-card-art" aria-hidden="true"><img class="is-a" :src="c.iconA" alt="" width="56" height="56" /><b>VS</b><img class="is-b" :src="c.iconB" alt="" width="56" height="56" /></span>
          <span class="vs-card-name">{{ c.name }}</span>
          <span class="vs-card-line">{{ c.headline }}</span>
          <span class="vs-card-chips"><i v-for="w in c.chips" :key="w.label" :class="`is-${w.who}`">{{ w.label }}: {{ w.name }}</i></span>
        </RouterLink>
      </li>
    </ul>
    <section class="tr-sec">
      <h2>Looking for more?</h2>
      <p>Every method has its own page under <RouterLink to="/methods">training methods</RouterLink>, and the <RouterLink to="/rankings/fastest-99s">fastest 99s</RouterLink> and <RouterLink to="/rankings/cheapest-99s">cheapest 99s</RouterLink> rank whole skills.</p>
    </section>
  </div>
</template>

<script setup>
import '@/assets/css/shared-planner+player-detail+3more.css'
import '@/assets/css/shared-item+planner+4more.css'
import '@/assets/css/planner+skill-calculator+skill-goal.css'
import '@/assets/css/shared-dashboard+planner+4more.css'
import '@/assets/css/skill-calculator+skill-goal.css'
import '@/assets/css/training.css'
import '@/assets/css/plan-guide.css'
import '@/assets/css/comparison.css'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CalcPlayerLookup from '@/components/calculators/CalcPlayerLookup.vue'
import ComparisonChart from '@/components/comparison/ComparisonChart.vue'
import { setPageMeta } from '@/utils/pageMeta'
import { track } from '@/utils/analytics'
import { trackGuide } from '@/utils/guideTrack'
import { COMPARISON_DEFS, allComparisons, buildComparison, buildPlayerComparison, comparisonDef, leader } from '@/data/comparisons'
import { getMethod } from '@/data/trainingMethods'
import { methodIconSrc } from '@/data/methodIcons'
import { skillSlug as skillSlugOf } from '@/data/methodPages'
import { skillStates } from '@/utils/recommendedPlans'
import { shortRate } from '@/utils/methodRates'
import { formatGp } from '@/utils/planner'
import { EFFORTS } from '@/utils/trainingGuide'
import { skillIconSrc } from '@/utils/osrsSkills'
import { useLivePrices } from '@/composables/useLivePrices'
import { useRequirements } from '@/composables/useRequirements'
import { ago } from '@/components/admin/stats/statsFormat'

// The Grand Exchange prices behind every gp figure on this page.
const { priceStatus } = useLivePrices()
const { confirmations } = useRequirements()

const route = useRoute()
const router = useRouter()

const slug = computed(() => String(route.params.slug || '').toLowerCase())
const def = computed(() => (slug.value ? comparisonDef(slug.value) : null))
const page = computed(() => (def.value ? buildComparison(def.value) : null))

/** A picture for one side: the icon of its first method. */
const iconOf = (side) => methodIconSrc(getMethod(side.ids[0]))
const iconFor = (d, key) => methodIconSrc(getMethod(d[key].ids[0]))

const cards = computed(() =>
  allComparisons().map((c) => {
    const d = comparisonDef(c.slug)
    const chip = (label, who) => (who === 'a' || who === 'b' ? { label, who, name: c.names[who] } : null)
    return {
      slug: c.slug,
      path: c.path,
      skill: c.skill,
      name: c.name,
      headline: c.headline,
      iconA: iconFor(d, 'a'),
      iconB: iconFor(d, 'b'),
      chips: [chip('Faster', c.winners.xp), chip('Better gp', c.winners.gp), chip('Less work', c.winners.effort)].filter(Boolean),
    }
  }),
)
// Finding a comparison: by skill (kept in the address, ?skill=Mining) and by any word in its name.
const query = ref('')
const pickedSkill = computed(() => {
  const q = String(route.query.skill || '')
  return cards.value.some((c) => c.skill.toLowerCase() === q.toLowerCase()) ? cards.value.find((c) => c.skill.toLowerCase() === q.toLowerCase()).skill : ''
})
const skillChips = computed(() => {
  const counts = new Map()
  for (const c of cards.value) counts.set(c.skill, (counts.get(c.skill) || 0) + 1)
  return [...counts].map(([skill, count]) => ({ skill, count })).sort((a, b) => a.skill.localeCompare(b.skill))
})
const shownCards = computed(() => {
  const words = query.value.toLowerCase().split(/\s+/).filter(Boolean)
  return cards.value.filter((c) => (!pickedSkill.value || c.skill === pickedSkill.value) && words.every((w) => `${c.name} ${c.skill} ${c.headline}`.toLowerCase().includes(w)))
})
function pickSkill(skill) {
  router.replace({ path: '/vs', query: skill ? { skill } : {} })
  track('comparison_click', { source: 'index', target: 'skill_filter', skill })
}
function clearFind() {
  query.value = ''
  pickSkill('')
}
const others = computed(() =>
  COMPARISON_DEFS.filter((c) => c.slug !== slug.value).map((c) => ({ slug: c.slug, path: `/vs/${c.slug}`, name: `${c.a.name} vs ${c.b.name}`, skill: c.skill, iconA: iconFor(c, 'a'), iconB: iconFor(c, 'b') })),
)

// The level the chart and the scoreboard are showing: the middle of the range, or the player's own level once loaded.
const level = ref(0)
const point = computed(() => page.value?.curve.find((p) => p.level === level.value) || page.value?.curve[0])
const pct = computed(() => (page.value && page.value.to > page.value.from ? `${((level.value - page.value.from) / (page.value.to - page.value.from)) * 100}%` : '0%'))
const jumps = computed(() => {
  if (!page.value) return []
  const { from, to } = page.value
  const ls = [from, ...[40, 50, 60, 70, 80, 90].filter((l) => l > from + 4 && l < to - 4), to]
  const own = ownLevel.value
  const out = ls.map((l) => ({ level: l, label: String(l) }))
  if (own && own >= from && own <= to && !ls.includes(own)) out.push({ level: own, label: `Yours: ${own}` })
  return out.sort((a, b) => a.level - b.level)
})
function setLevel(l) {
  if (!page.value) return
  level.value = Math.min(Math.max(Math.round(l), page.value.from), page.value.to)
  trackLevel()
}
let moved = false
function trackLevel() {
  if (moved) return
  moved = true
  trackGuide('calc_used', { template: 'comparison', skill: page.value?.skill || '', method: slug.value })
}

// Who comes out ahead overall on each count, in words as well as colour.
const winnerChips = computed(() => {
  const w = page.value?.winners
  if (!w) return []
  const n = page.value.names
  const who = (x) => (x === 'a' || x === 'b' ? x : '')
  const say = (x) => (who(x) ? n[x] : 'About level')
  return [
    { label: 'Faster XP', who: who(w.xp), text: say(w.xp) },
    { label: 'Better gp', who: who(w.gp), text: w.gp == null ? 'No gp data' : say(w.gp) },
    { label: 'Less work', who: who(w.effort), text: say(w.effort) },
  ]
})

const other = (k) => (k === 'a' ? 'b' : 'a')
const ratio = (n) => `${+n.toFixed(1)}x`

// Time to train, for each side: its own hours, and in words how it compares with the other side.
const timeRows = computed(() =>
  (page.value?.time || []).map((t) => {
    const row = { ...t }
    for (const k of ['a', 'b']) {
      const mine = t[`${k}Hours`]
      const theirs = t[`${other(k)}Hours`]
      if (mine == null) { row[`${k}State`] = 'none'; row[`${k}Note`] = 'Cannot do this stretch'; continue }
      if (theirs == null) { row[`${k}State`] = 'win'; row[`${k}Note`] = 'The only one that can'; continue }
      if (t.faster === k) { row[`${k}State`] = 'win'; row[`${k}Note`] = `${ratio(theirs / mine)} quicker`; continue }
      if (t.faster === other(k)) { row[`${k}State`] = 'lose'; row[`${k}Note`] = `${ratio(mine / theirs)} slower`; continue }
      row[`${k}State`] = 'tie'; row[`${k}Note`] = 'About the same'
    }
    return row
  }),
)

// The chosen level, side by side: value, which method is used, and whether it is ahead.
const point_ = computed(() => point.value)
const stats = computed(() => {
  const p = point_.value
  const out = { a: [], b: [] }
  if (!p) return out
  const words = {
    xp: { win: 'Faster', lose: 'Slower' },
    gp: { win: 'Better', lose: 'Worse' },
    effort: { win: 'Less work', lose: 'More work' },
  }
  const effortWho = EFFORTS.indexOf(p.a.effort) === EFFORTS.indexOf(p.b.effort) ? 'tie' : EFFORTS.indexOf(p.a.effort) < EFFORTS.indexOf(p.b.effort) ? 'a' : 'b'
  const who = { xp: leader(p.a.rate, p.b.rate), gp: leader(p.a.gp, p.b.gp), effort: effortWho }
  for (const k of ['a', 'b']) {
    const q = p[k]
    const row = (key, label, value, sub) => {
      const w = who[key]
      const state = w === k ? 'win' : w === other(k) ? 'lose' : 'tie'
      return { label, value, sub, state, badge: state === 'tie' ? '' : words[key][state] }
    }
    out[k] = [
      row('xp', 'XP an hour', `${shortRate(q.rate)}`, q.name),
      row('gp', 'Gp an hour', q.gp == null ? 'No gp data' : Math.abs(q.gp) < 1000 ? 'Break-even' : formatGp(q.gp), 'after supplies and loot'),
      row('effort', 'Effort', q.effort, { AFK: 'Nearly hands-off', Low: 'A click now and then', Medium: 'Regular attention', High: 'Constant attention' }[q.effort] || ''),
    ]
  }
  return out
})

// Overall count: on how many of the counts each method comes out ahead.
const score = computed(() => {
  const w = page.value?.winners || {}
  const counted = ['xp', 'gp', 'effort'].filter((c) => w[c] != null)
  const won = (k) => counted.filter((c) => w[c] === k).length
  return { total: counted.length, a: { won: won('a') }, b: { won: won('b') } }
})

// Plain reasons to pick each one, from the level-by-level figures.
function leadSpans(get, key) {
  const spans = []
  for (const p of page.value.curve) {
    if (leader(get(p, 'a'), get(p, 'b')) !== key) continue
    const last = spans[spans.length - 1]
    if (last && last.to === p.level - 1) last.to = p.level
    else spans.push({ from: p.level, to: p.level })
  }
  return spans
}
const spanText = (spans, all) => {
  if (!spans.length) return ''
  if (spans.length === 1 && spans[0].from === all.from && spans[0].to === all.to) return 'at every level they share'
  const one = (r) => (r.from === r.to ? `level ${r.from}` : `levels ${r.from} to ${r.to}`)
  return `at ${spans.slice(0, 3).map(one).join(' and ')}`
}
const why = computed(() => {
  const out = { a: [], b: [] }
  if (!page.value) return out
  const all = { from: page.value.from, to: page.value.to }
  const w = page.value.winners
  for (const [i, k] of ['a', 'b'].entries()) {
    const xp = spanText(leadSpans((p, s) => p[s].rate, k), all)
    if (xp) out[k].push(`Faster XP ${xp}`)
    const gp = spanText(leadSpans((p, s) => p[s].gp, k), all)
    if (gp) out[k].push(`Better gp ${gp}`)
    if (w.effort === k) out[k].push(`Lower effort (${page.value.sides[i].effort}, against ${page.value.sides[1 - i].effort})`)
    if (page.value.sides[i].from < page.value.sides[1 - i].from) out[k].push(`Opens earlier, at ${page.value.skill} level ${page.value.sides[i].from}`)
  }
  return out
})

const player = ref(null)
const ownLevel = computed(() => (player.value?.latest?.skills ? skillStates(player.value.latest.skills).find((s) => s.skill === page.value?.skill)?.level : null))
const mine = computed(() => {
  const skills = player.value?.latest?.skills
  if (!skills || !def.value) return null
  const states = skillStates(skills)
  return buildPlayerComparison(def.value, {
    levels: Object.fromEntries(states.map((s) => [s.skill, s.level])),
    xp: Object.fromEntries(states.map((s) => [s.skill, s.xp])),
    confirmations: confirmations.value,
  })
})
function onPlayer(p) {
  player.value = p
  trackGuide('account_loaded', { template: 'comparison', skill: def.value?.skill || '', method: slug.value })
  // Show the player's own level when it is inside the range both methods cover.
  const own = skillStates(p?.latest?.skills).find((s) => s.skill === page.value?.skill)?.level
  if (page.value && own >= page.value.from && own <= page.value.to) level.value = own
}

watch(
  [slug, page],
  () => {
    if (slug.value && !page.value) return router.replace('/vs')
    if (page.value) {
      level.value = page.value.curve[Math.floor(page.value.curve.length / 2)].level
      moved = false
      setPageMeta({ title: page.value.title.replace(' | TickGains', ''), description: page.value.description, path: page.value.path })
      trackGuide('view', { template: 'comparison', skill: page.value.skill, method: page.value.slug })
    } else {
      setPageMeta({ title: 'OSRS Training Method Comparisons', description: 'Compare OSRS training methods side by side: XP an hour, gp, effort and requirements at every level, and which is quicker for your account.', path: '/vs' })
      trackGuide('view', { template: 'comparisons' })
    }
  },
  { immediate: true },
)
</script>
