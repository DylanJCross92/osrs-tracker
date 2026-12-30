<template>
  <div class="calc-dir planner pg tr">
    <header class="tr-head">
      <nav class="calc-crumbs" aria-label="Breadcrumb">
        <RouterLink to="/methods">Training methods</RouterLink> <span aria-hidden="true">/</span>
        <RouterLink :to="`/methods/${page.skillSlug}`">{{ page.skill }}</RouterLink> <span aria-hidden="true">/</span> <span>{{ page.name }}</span>
      </nav>
      <h1><img :src="skillIconSrc(page.skill)" :alt="`${page.skill} icon`" width="28" height="28" />{{ page.h1 }}</h1>
      <p class="calc-lead">{{ page.lead }}</p>
    </header>

    <dl class="tr-figures tr-glance" aria-label="At a glance">
      <div><dt>XP per hour</dt><dd>{{ page.rateText }}</dd></div>
      <div class="gp-figure"><dt>Net GP per hour</dt><dd>{{ gpNow }}</dd></div>
      <div><dt>Levels</dt><dd>{{ page.levels }}</dd></div>
      <div><dt>Effort</dt><dd>{{ page.intensity }}</dd></div>
    </dl>

    <div class="tr-split">
      <TrainingCalculator :method="method" @context="context = $event" />
      <aside class="tr-best" aria-labelledby="tr-best-h">
        <h2 id="tr-best-h" class="sec-title">Is this your best method?</h2>
        <p class="planner-hint">{{ context.player ? `For ${context.player.displayName} at level ${context.level}.` : `At level ${context.level}.` }}</p>
        <ul v-if="compare.length">
          <li v-for="a in compare" :key="a.method.id">
            <RouterLink :to="methodPath(a.method)">{{ a.method.name }}</RouterLink>
            <b>{{ a.rateText }} XP/h</b>
            <small :class="`is-${a.status.state}`">{{ a.status.text }}</small>
          </li>
        </ul>
        <p v-else class="planner-hint">No other method is listed for these levels.</p>
        <RouterLink class="tr-more" :to="`/methods/${page.skillSlug}`">Compare every {{ page.skill }} method →</RouterLink>
        <RouterLink v-if="page.intensity === 'AFK' && afkGuide" class="tr-more" :to="afkGuide.path">{{ afkGuide.label }} →</RouterLink>
      </aside>
    </div>

    <nav class="tr-jump" aria-label="On this page">
      <a v-for="s in sections" :key="s.id" :href="`#${s.id}`" @click.prevent="jump(s.id)">{{ s.label }}</a>
    </nav>

    <section v-if="page.places.length || guideMap" id="where" class="tr-sec">
      <h2>Where to train</h2>
      <MethodPlaces :method="method" :heading="false" />
    </section>

    <section id="how" class="tr-sec">
      <h2>How to train</h2>
      <p>{{ method.description }}</p>
      <div class="tr-proscons">
        <div v-if="page.pros.length">
          <h3>Good</h3>
          <ul><li v-for="p in page.pros" :key="p">{{ p }}</li></ul>
        </div>
        <div v-if="page.cons.length">
          <h3>Not so good</h3>
          <ul><li v-for="c in page.cons" :key="c">{{ c }}</li></ul>
        </div>
      </div>
    </section>

    <section id="requirements" class="tr-sec">
      <h2>Requirements</h2>
      <RequirementList v-if="requirements.length" :items="requirements" :method-name="page.name" />
      <p v-else>The method itself has no quest, diary or item requirement.</p>
      <ul v-if="page.placeNeeds.length" class="tr-plain">
        <li v-for="n in page.placeNeeds" :key="n">{{ n }}.</li>
      </ul>
      <p v-if="requirements.length || page.placeNeeds.length" class="planner-hint">Quests and diaries cannot be read from the hiscores, so they stay unconfirmed until you say. <RouterLink to="/quests">Track yours in Quests &amp; Diaries</RouterLink>.</p>
    </section>

    <section v-if="page.supplies.length" id="supplies" class="tr-sec">
      <h2>What it uses</h2>
      <ul class="tr-items">
        <li v-for="name in page.supplies" :key="name">
          <component :is="slugOf(name) ? 'RouterLink' : 'span'" :to="slugOf(name) ? { name: 'item', params: { slug: slugOf(name) } } : undefined">{{ name }}</component>
        </li>
      </ul>
    </section>

    <!-- What a method that is bought and sold costs each hour at today's prices, with how much of it the Grand Exchange will let you buy -->
    <section v-if="market" id="prices" class="tr-sec">
      <h2>Cost at the Grand Exchange</h2>
      <table class="planner-table tr-market">
        <caption class="sr-only">What the method buys and sells each hour, with Grand Exchange limits</caption>
        <thead><tr><th>Item</th><th class="num">Each hour</th><th class="num">Price each</th><th class="num">Buy limit (4 h)</th><th class="num">Traded a day</th><th class="num">Gp an hour</th></tr></thead>
        <tbody>
          <tr v-for="l in market.lines" :key="l.kind + l.name">
            <td><component :is="slugOf(l.name) ? 'RouterLink' : 'span'" :to="slugOf(l.name) ? { name: 'item', params: { slug: slugOf(l.name) } } : undefined">{{ l.name }}</component> <small>{{ l.kind === 'out' ? 'sold' : l.kind === 'in' ? 'bought' : 'fee' }}</small></td>
            <td class="num" data-label="Each hour">{{ l.kind === 'fee' ? '-' : formatNum(Math.round(l.qty)) }}</td>
            <td class="num" data-label="Price each">{{ l.kind === 'fee' ? '-' : formatNum(Math.round(l.each)) }}</td>
            <td class="num" data-label="Buy limit (4 h)">{{ l.limit ? formatNum(l.limit) : '-' }}</td>
            <td class="num" data-label="Traded a day">{{ l.volume != null ? formatNum(l.volume) : '-' }}</td>
            <td class="num gp-figure" :class="l.total >= 0 ? 'planner-gain' : 'planner-cost'" data-label="Gp an hour">{{ formatGp(l.total) }}</td>
          </tr>
        </tbody>
        <tfoot><tr><th scope="row" colspan="5">Net each hour · {{ gpPerXp }} for each xp</th><td class="num gp-figure" :class="market.gpPerHour >= 0 ? 'planner-gain' : 'planner-cost'">{{ formatGp(market.gpPerHour) }}</td></tr></tfoot>
      </table>
      <p v-if="market.sustain < 1" class="planner-hint">The buy limits allow about {{ Math.max(1, Math.round(market.sustain * 100)) }}% of this pace. Buying a full hour of supplies takes longer than an hour, so the figure above is what it costs on paper at today's prices.</p>
      <p v-if="market.note" class="planner-hint">{{ market.note }}</p>
    </section>

    <section id="rates" class="tr-sec">
      <h2>XP rates and time</h2>
      <div class="tr-tables">
        <table v-if="page.ladder.length > 1" class="planner-table">
          <caption class="sr-only">XP per hour by level</caption>
          <thead><tr><th>From level</th><th class="num">XP per hour</th></tr></thead>
          <tbody><tr v-for="l in page.ladder" :key="l.level"><td>{{ l.level }}</td><td class="num">{{ formatNum(l.rate) }}</td></tr></tbody>
        </table>
        <table v-if="page.rows.length" class="planner-table">
          <caption class="sr-only">How long it takes</caption>
          <thead><tr><th>Levels</th><th class="num">XP</th><th class="num">Time</th></tr></thead>
          <tbody><tr v-for="r in page.rows" :key="r.from"><td>{{ r.from }} to {{ r.to }}</td><td class="num">{{ formatNum(r.xp) }}</td><td class="num">{{ r.hoursText }}</td></tr></tbody>
        </table>
      </div>
    </section>

    <section v-if="page.faster.length" id="switch" class="tr-sec">
      <h2>When to switch</h2>
      <ul class="tr-plain">
        <li v-for="f in page.faster" :key="f.path">From level {{ f.level }}, <RouterLink :to="f.path">{{ f.name }}</RouterLink> gives about {{ f.rateText }} XP an hour<template v-if="f.needs"> (needs {{ f.needs }})</template>.</li>
      </ul>
    </section>

    <section v-if="page.alternatives.length" id="alternatives" class="tr-sec">
      <h2>Other {{ page.skill }} methods for these levels</h2>
      <table class="planner-table tr-table">
        <thead><tr><th>Method</th><th>Levels</th><th class="num">XP per hour</th><th class="num gp-figure">GP per hour</th></tr></thead>
        <tbody>
          <tr v-for="a in page.alternatives" :key="a.path">
            <td class="tr-name"><RouterLink :to="a.path">{{ a.name }}</RouterLink></td><td data-label="Levels">{{ a.levels }}</td><td class="num" data-label="XP/h">{{ a.rateText }}</td><td class="num gp-figure" data-label="GP/h">{{ a.gpText }}</td>
          </tr>
        </tbody>
      </table>
    </section>

    <section v-if="page.compare && page.compare.length" id="compare" class="tr-sec">
      <h2>Compare {{ page.name }}</h2>
      <ul class="tr-list">
        <li v-for="c in page.compare" :key="c.slug"><RouterLink :to="c.path"><span>{{ c.name }}</span><small>Which is better, {{ page.name }} or {{ c.other }}?</small></RouterLink></li>
      </ul>
    </section>

    <section id="questions" class="tr-sec goal-faq">
      <h2>Common questions</h2>
      <div v-for="f in page.faq" :key="f.q" class="goal-faq-item"><h3>{{ f.q }}</h3><p>{{ f.a }}</p></div>
    </section>

    <section class="tr-sec tr-about">
      <h2>About these figures</h2>
      <p>{{ RATE_NOTE }}</p>
      <p v-if="page.placesChecked">Places to train were checked against the OSRS Wiki on {{ page.placesChecked }}.</p>
      <p v-if="priceStatus.loaded && priceStatus.updatedAt">Gp worked out from Grand Exchange prices uses live prices, updated {{ ago(priceStatus.updatedAt) }}.</p>
      <p>
        <RouterLink :to="`/methods/${page.skillSlug}`">All {{ page.skill }} methods</RouterLink>
        <template v-if="page.hasCalc"> · <RouterLink :to="`/calculators/${page.skillSlug}`">{{ page.skill }} calculator</RouterLink></template>
        · <RouterLink to="/methods">Training methods</RouterLink> · <RouterLink to="/planner">Account Planner</RouterLink>
      </p>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, provide, ref } from 'vue'
import TrainingCalculator from '@/components/training/TrainingCalculator.vue'
import MethodPlaces from '@/components/planner/MethodPlaces.vue'
import RequirementList from '@/components/planner/RequirementList.vue'
import { plannerRequirementContext } from '@/composables/plannerRequirementContext'
import { useRequirements } from '@/composables/useRequirements'
import { useLivePrices } from '@/composables/useLivePrices'
import { slugOf } from '@/utils/priceBook'
import { getMethod, methodsForSkill } from '@/data/trainingMethods'
import { afkGuideFor } from '@/data/trainingLists'
import { guideBySlug } from '@/data/guides'
import { gpText as methodGpText, hasMethodPage, methodPath, RATE_NOTE } from '@/data/methodPages'
import { ECONOMY } from '@/data/methodEconomy'
import { economyFor } from '@/utils/methodPricing'
import { gpText as shortGp } from '@/utils/geFormat'
import { methodAvailability } from '@/utils/requirements'
import { coversLevel, eligibility, lastLevel } from '@/utils/trainingGuide'
import { rateAt, shortRate } from '@/utils/methodRates'
import { formatGp, formatNum } from '@/utils/planner'
import { skillIconSrc } from '@/utils/osrsSkills'
import { ago } from '@/components/admin/stats/statsFormat'
import { trackGuide } from '@/utils/guideTrack'

const props = defineProps({ page: { type: Object, required: true } })
const afkGuide = afkGuideFor(props.page.skill)
const method = computed(() => getMethod(props.page.id))
const { priceStatus } = useLivePrices()
// The figure follows the live prices (the page object was worked out before they loaded).
const gpNow = computed(() => methodGpText(method.value))
// A method that is bought and sold, priced at today's prices (a method whose recipe changes with level has no single table).
const market = computed(() => (ECONOMY[props.page.id] && !ECONOMY[props.page.id].tiers ? economyFor(props.page.id, method.value.xpPerHour) : null))
const gpPerXp = computed(() => (market.value ? shortGp(market.value.gpPerXp) : ''))
const { confirmations } = useRequirements()

// What the calculator knows (the level typed in, or the loaded player's skills), shared with the parts below it.
const context = ref({ levels: {}, level: props.page.minLevel, player: null })
const ctx = computed(() => ({ levels: context.value.levels, confirmations: confirmations.value }))
provide(plannerRequirementContext, computed(() => ({ levels: context.value.levels, planned: {}, confirmations: confirmations.value })))

const requirements = computed(() => methodAvailability(method.value, ctx.value).items.filter((i) => i.req.kind !== 'note'))
const guideMap = computed(() => guideBySlug(props.page.skill))

// What else the player could be doing: the fastest methods usable at the current level, then the next ones to unlock while this method still runs.
const compare = computed(() => {
  const level = context.value.level
  const rows = methodsForSkill(props.page.skill)
    .filter((m) => m.id !== props.page.id && hasMethodPage(m))
    .map((m) => {
      const now = coversLevel(m, level)
      const rate = rateAt(m, now ? level : m.minLevel)
      return { method: m, now, rate, rateText: shortRate(rate), status: eligibility(m, ctx.value) }
    })
  const usable = rows.filter((r) => r.now && r.status.state !== 'blocked').sort((a, b) => b.rate - a.rate).slice(0, 3)
  const next = rows.filter((r) => !r.now && r.method.minLevel > level && r.method.minLevel <= lastLevel(method.value)).sort((a, b) => a.method.minLevel - b.method.minLevel || b.rate - a.rate)
  return [...usable, ...next.slice(0, 4 - usable.length)]
})

const sections = computed(() =>
  [
    { id: 'where', label: 'Where to train', on: props.page.places.length || guideMap.value },
    { id: 'how', label: 'How to train', on: true },
    { id: 'requirements', label: 'Requirements', on: true },
    { id: 'supplies', label: 'What it uses', on: props.page.supplies.length },
    { id: 'prices', label: 'Cost', on: !!market.value },
    { id: 'rates', label: 'XP rates', on: true },
    { id: 'switch', label: 'When to switch', on: props.page.faster.length },
    { id: 'alternatives', label: 'Alternatives', on: props.page.alternatives.length },
    { id: 'questions', label: 'Questions', on: true },
  ].filter((s) => s.on),
)
const jump = (id) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })

onMounted(() => trackGuide('view', { template: 'method', skill: props.page.skill, method: props.page.id }))
</script>
