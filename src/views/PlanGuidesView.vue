<template>
  <div class="calc-dir planner tr pg">
    <header class="tr-head">
      <h1>OSRS <span class="home-accent">Plan</span> Guides</h1>
      <p class="calc-lead">How long and how much XP the big account goals take, worked out skill by skill on the fastest routes. Open any plan in the Account Planner and it is recalculated from your own stats.</p>
    </header>

    <section class="tr-account" aria-label="Your account">
      <h2 class="sec-title">See how far along you are <small>optional</small></h2>
      <CalcPlayerLookup skill="Overall" @loaded="onPlayer" @cleared="player = null" />
    </section>

    <section v-for="group in groups" :key="group.label" class="tr-sec">
      <h2>{{ group.label }}</h2>
      <table class="planner-table tr-table">
        <thead>
          <tr><th>Plan</th><th class="num">XP</th><th class="num">Training time</th><th class="num">At 2 h a day</th><th v-if="player">You</th></tr>
        </thead>
        <tbody>
          <tr v-for="g in group.rows" :key="g.slug">
            <td class="tr-name">
              <RouterLink :to="g.path" @click="track('plan_guide_click', { guide: g.slug, source: 'index' })">{{ g.name }}</RouterLink>
              <small>{{ g.short }}</small>
            </td>
            <td class="num" data-label="XP">{{ formatNum(g.totalXp) }}</td>
            <td class="num" data-label="Time">{{ g.hoursText }}</td>
            <td class="num" data-label="At 2 h a day">{{ g.daysAt[0].days }} days</td>
            <td v-if="player" data-label="You">
              <span v-if="!mine[g.slug]">Not worked out</span>
              <span v-else-if="mine[g.slug].done" class="planner-gain">Done ✓</span>
              <span v-else>{{ mine[g.slug].percent }}% · {{ mine[g.slug].hoursText }} left</span>
            </td>
          </tr>
        </tbody>
      </table>
    </section>

    <section class="tr-sec">
      <h2>Rankings</h2>
      <ul class="tr-list">
        <li v-for="r in RANKING_DEFS" :key="r.slug"><RouterLink :to="rankingPath(r.slug)"><span>{{ r.name }}</span><small>{{ r.short }}</small></RouterLink></li>
      </ul>
    </section>

    <section class="tr-sec">
      <h2>Prefer one skill at a time?</h2>
      <p>Every skill has its own <RouterLink to="/calculators">calculator</RouterLink>, with routes and <RouterLink to="/methods">training methods</RouterLink> for goals like 1 to 99. The <RouterLink to="/osrs-xp-table">XP table</RouterLink> lists the XP for every level.</p>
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
import { computed, onMounted, ref } from 'vue'
import CalcPlayerLookup from '@/components/calculators/CalcPlayerLookup.vue'
import { setPageMeta } from '@/utils/pageMeta'
import { track } from '@/utils/analytics'
import { trackGuide } from '@/utils/guideTrack'
import { GUIDE_DEFS, buildPlanGuide, buildPlayerPlan } from '@/data/planGuides'
import { RANKING_DEFS, rankingPath } from '@/data/rankings'
import { formatNum } from '@/utils/planner'
import { useLivePrices } from '@/composables/useLivePrices'
import { useRequirements } from '@/composables/useRequirements'

useLivePrices()
const { confirmations } = useRequirements()

setPageMeta({
  title: 'OSRS Plan Guides: Max Cape, All 90s, Total Level',
  description: 'OSRS plan guides: how long and how much XP a max cape, all 90s, all 70s or a total level goal takes, ready to open in the Account Planner.',
  path: '/plans',
})

const guides = computed(() => GUIDE_DEFS.map((def) => ({ def, page: buildPlanGuide(def) })).filter((g) => g.page))
const GROUPS = [
  { label: 'Every skill to one level', test: (id) => id.startsWith('all-') },
  { label: 'Combat', test: (id) => id.startsWith('combat') },
  { label: 'Total level', test: (id) => id.startsWith('total-') },
]
const groups = computed(() => GROUPS.map((group) => ({ label: group.label, rows: guides.value.filter((g) => group.test(g.def.planId)).map((g) => g.page) })).filter((g) => g.rows.length))

const player = ref(null)
const mine = computed(() => {
  const skills = player.value?.latest?.skills
  if (!skills) return {}
  return Object.fromEntries(guides.value.map((g) => [g.def.slug, buildPlayerPlan(g.def, g.page, { skills, confirmations: confirmations.value })]))
})
function onPlayer(p) {
  player.value = p
  trackGuide('account_loaded', { template: 'plans' })
}

onMounted(() => trackGuide('view', { template: 'plans' }))
</script>
