<template>
  <div v-if="page" class="calc-dir planner tr pg">
    <header class="tr-head">
      <nav class="calc-crumbs" aria-label="Breadcrumb"><RouterLink to="/plans">Plan guides</RouterLink> <span aria-hidden="true">/</span> <span>{{ page.name }}</span></nav>
      <h1>{{ page.h1 }}</h1>
      <p class="calc-lead">{{ page.lead }}</p>
    </header>

    <dl class="tr-figures tr-glance" aria-label="From a new account">
      <div><dt>XP to gain</dt><dd>{{ formatNum(page.totalXp) }}</dd></div>
      <div><dt>Training time</dt><dd>{{ page.hoursText }}</dd></div>
      <div><dt>At 2 h a day</dt><dd>{{ page.daysAt[0].days }} days</dd></div>
      <div class="gp-figure"><dt>Net GP</dt><dd :class="gpClass(page.netGp)">{{ page.gpText }}</dd></div>
    </dl>

    <div class="tr-split">
      <section class="card tr-calc" aria-labelledby="pg-you-h">
        <h2 id="pg-you-h" class="sec-title">How long will it take you?</h2>
        <CalcPlayerLookup skill="Overall" @loaded="onPlayer" @cleared="player = null" />

        <template v-if="mine">
          <div class="pg-progress">
            <p>
              <b>{{ player.displayName }}</b>
              <template v-if="mine.done"> has finished this plan.</template>
              <template v-else> is {{ mine.percent }}% of the way there by XP<template v-if="mine.finished.length">, with {{ mine.finished.length }} of {{ page.skillCount }} skills done</template>.</template>
            </p>
            <div class="pg-bar" role="progressbar" :aria-valuenow="mine.percent" aria-valuemin="0" aria-valuemax="100" aria-label="Progress through this plan"><span :style="{ width: `${mine.percent}%` }" /></div>
          </div>
          <dl v-if="!mine.done" class="tr-figures" aria-live="polite">
            <div><dt>Time left</dt><dd>{{ mine.hoursText }}</dd></div>
            <div><dt>XP left</dt><dd>{{ formatNum(mine.totalXp) }}</dd></div>
            <div class="gp-figure"><dt>Net GP</dt><dd :class="gpClass(mine.netGp)">{{ mine.gpText }}</dd></div>
          </dl>
        </template>
        <p v-else class="planner-hint">Load a name to count only what that account still needs. Without one, these are the figures for a new account.</p>

        <RouterLink v-if="!mine?.done" class="btn btn-primary tr-cta" :to="openHref" @click="openPlanner">{{ mine ? 'Open my version in the planner' : 'Open this plan in the planner' }} →</RouterLink>
        <p v-if="!mine?.done" class="planner-hint">Free, no sign-up.</p>
      </section>

      <aside class="pg-pace" aria-labelledby="pg-pace-h">
        <h2 id="pg-pace-h" class="sec-title">At your pace</h2>
        <p class="planner-hint">{{ mine && !mine.done ? `What ${player.displayName} has left.` : 'From a new account.' }} Pick your hours a day.</p>
        <ul>
          <li v-for="p in mine && !mine.done ? mine.pace : page.pace" :key="p.hoursPerDay">
            <button type="button" :class="{ on: p.hoursPerDay === hours }" :aria-pressed="p.hoursPerDay === hours" @click="setHours(p.hoursPerDay)">
              <span>{{ p.hoursPerDay }} h a day</span> <b>{{ p.days }} days</b>
            </button>
          </li>
        </ul>
      </aside>
    </div>

    <section v-if="rows.length" class="tr-sec" aria-labelledby="pg-skills-h">
      <h2 id="pg-skills-h">Skill by skill<template v-if="mine">, what you have left</template></h2>
      <p class="planner-hint">In training order, quickest wins first, with the methods the fastest route uses.</p>
      <table class="planner-table tr-table">
        <thead>
          <tr>
            <th v-for="c in COLUMNS" :key="c.key" :class="c.cls" :aria-sort="sort === c.key ? (c.key === 'order' ? 'ascending' : 'descending') : 'none'">
              <button type="button" @click="sortBy(c.key)">{{ c.label }}<span aria-hidden="true">{{ sort === c.key ? (c.key === 'order' ? ' ▲' : ' ▼') : '' }}</span></button>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="s in rows" :key="s.skill">
            <td class="tr-name">
              <span class="pg-skill"><img :src="skillIconSrc(s.skill)" alt="" width="20" height="20" /><RouterLink :to="s.calcPath">{{ s.skill }}</RouterLink></span>
              <small class="pg-methods">
                <span v-for="(m, i) in s.methods" :key="i">
                  <RouterLink v-if="m.path" :to="m.path">{{ m.name }}</RouterLink><template v-else>{{ m.name }}</template>
                  {{ m.from }}–{{ m.to }}
                </span>
              </small>
            </td>
            <td data-label="Levels">{{ s.from }} to {{ s.to }}</td>
            <td class="num" data-label="XP">{{ formatNum(s.xp) }}</td>
            <td class="num" data-label="Time">{{ s.hoursText }}</td>
            <td class="num gp-figure" data-label="Net GP">{{ s.gpText }}</td>
          </tr>
        </tbody>
      </table>
      <p v-if="mine?.finished.length" class="planner-hint">Already there: {{ mine.finished.join(', ') }}.</p>
    </section>

    <section class="tr-sec goal-faq">
      <h2>Common questions</h2>
      <div v-for="f in page.faq" :key="f.q" class="goal-faq-item"><h3>{{ f.q }}</h3><p>{{ f.a }}</p></div>
    </section>

    <section class="tr-sec">
      <h2>More plan guides</h2>
      <ul class="tr-list">
        <li v-for="g in others" :key="g.slug"><RouterLink :to="guidePath(g.slug)"><span>{{ g.name }}</span><small>{{ g.short }}</small></RouterLink></li>
      </ul>
    </section>

    <section class="tr-sec tr-about">
      <h2>About these figures</h2>
      <p>These are the Account Planner's own sums on its fastest routes. {{ RATE_NOTE }} Quest and diary rewards are not counted here.</p>
      <p v-if="priceStatus.loaded && priceStatus.updatedAt">Gp worked out from Grand Exchange prices uses live prices, updated {{ ago(priceStatus.updatedAt) }}.</p>
      <p><RouterLink to="/plans">All plan guides</RouterLink> · <RouterLink to="/osrs-xp-table">OSRS XP table</RouterLink> · <RouterLink to="/calculators">Skill calculators</RouterLink> · <RouterLink to="/methods">Training methods</RouterLink></p>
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
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CalcPlayerLookup from '@/components/calculators/CalcPlayerLookup.vue'
import { setPageMeta } from '@/utils/pageMeta'
import { track } from '@/utils/analytics'
import { trackGuide } from '@/utils/guideTrack'
import { GUIDE_DEFS, buildPlanGuide, buildPlayerPlan, guideDef, guidePath, planHref } from '@/data/planGuides'
import { RATE_NOTE } from '@/data/methodPages'
import { skillIconSrc } from '@/utils/osrsSkills'
import { formatNum } from '@/utils/planner'
import { useLivePrices } from '@/composables/useLivePrices'
import { useRequirements } from '@/composables/useRequirements'
import { useAccountType } from '@/composables/useAccountType'
import { playHours, usePlayHours } from '@/composables/usePlayHours'
import { ago } from '@/components/admin/stats/statsFormat'

// The Grand Exchange prices behind every gp figure on this page.
const { priceStatus } = useLivePrices()
const { confirmations } = useRequirements()
const { iron } = useAccountType()
const { setPlayHours } = usePlayHours()

const route = useRoute()
const router = useRouter()

const def = computed(() => guideDef(route.params.slug))
const page = computed(() => (def.value ? buildPlanGuide(def.value) : null))
const others = computed(() => GUIDE_DEFS.filter((g) => g.slug !== def.value?.slug))
const guide = () => ({ template: 'plan', method: def.value?.slug || '' })

const player = ref(null)
const mine = computed(() => (player.value?.latest?.skills && page.value ? buildPlayerPlan(def.value, page.value, { skills: player.value.latest.skills, confirmations: confirmations.value }) : null))
function onPlayer(p) {
  player.value = p
  trackGuide('account_loaded', guide())
}

const hours = ref(playHours())
function setHours(h) {
  hours.value = h
  setPlayHours(h)
  trackGuide('calc_used', guide())
}

const openHref = computed(() =>
  planHref(mine.value ? mine.value.goals : page.value.goals, { hoursPerDay: hours.value, username: mine.value ? player.value.username : '', iron: iron.value }),
)
function openPlanner() {
  track('plan_guide_open_planner', { guide: page.value.slug })
  trackGuide('planner_open', guide())
}

const sort = ref('order')
const COLUMNS = [
  { key: 'order', label: 'Skill' },
  { key: 'to', label: 'Levels' },
  { key: 'xp', label: 'XP', cls: 'num' },
  { key: 'hours', label: 'Time', cls: 'num' },
  { key: 'netGp', label: 'Net GP', cls: 'num gp-figure' },
]
function sortBy(key) {
  sort.value = sort.value === key ? 'order' : key
  trackGuide('calc_used', guide())
}
const rows = computed(() => {
  const list = [...(mine.value ? mine.value.skills : page.value.skills)]
  if (sort.value === 'order') return list
  const value = (s) => (sort.value === 'to' ? s.to - s.from : s[sort.value] ?? -Infinity)
  return list.sort((a, b) => value(b) - value(a))
})

const gpClass = (gp) => (gp == null ? '' : gp >= 0 ? 'planner-gain' : 'planner-cost')

watch(
  page,
  (p) => {
    if (!p) return router.replace('/plans')
    setPageMeta({ title: p.title.replace(' | TickGains', ''), description: p.description, path: p.path })
    trackGuide('view', guide())
  },
  { immediate: true },
)
</script>
