<template>
  <div v-if="page" class="calc-dir planner tr pg">
    <header class="tr-head">
      <nav class="calc-crumbs" aria-label="Breadcrumb"><RouterLink to="/plans">Plan guides</RouterLink> <span aria-hidden="true">/</span> <span>{{ page.name }}</span></nav>
      <h1>{{ page.h1 }}</h1>
      <p class="calc-lead">{{ page.lead }}</p>
    </header>

    <section v-for="s in page.sections" :key="s.id" class="tr-sec" :aria-labelledby="`rk-${s.id}`">
      <h2 :id="`rk-${s.id}`">{{ s.heading }}</h2>
      <p class="planner-hint">{{ s.note }}</p>
      <table class="planner-table tr-table">
        <thead>
          <tr><th v-for="(c, i) in s.columns" :key="i" :class="c.cls">{{ c.label }}</th></tr>
        </thead>
        <tbody>
          <tr v-for="(row, ri) in s.rows" :key="ri">
            <td v-for="(cell, ci) in row" :key="ci" :class="[s.columns[ci].cls, { 'tr-name': cell.skill || cell.small }, cell.tone ? `planner-${cell.tone === 'cost' ? 'cost' : 'gain'}` : '']" :data-label="cell.label || undefined">
              <template v-if="cell.skill">
                <span class="pg-skill"><img :src="skillIconSrc(cell.skill)" alt="" width="20" height="20" /><RouterLink :to="cell.href" @click="track('ranking_click', { ranking: page.slug, target: 'skill' })">{{ cell.text }}</RouterLink></span>
                <small class="pg-methods">
                  <span v-for="(m, i) in cell.links" :key="i"><RouterLink v-if="m.href" :to="m.href">{{ m.text }}</RouterLink><template v-else>{{ m.text }}</template></span>
                </small>
              </template>
              <template v-else-if="cell.href">
                <RouterLink :to="cell.href" @click="track('ranking_click', { ranking: page.slug, target: 'plan' })">{{ cell.text }}</RouterLink>
                <small v-if="cell.small">{{ cell.small }}</small>
              </template>
              <template v-else>{{ cell.text }}</template>
            </td>
          </tr>
        </tbody>
      </table>
    </section>

    <section class="tr-sec">
      <RouterLink class="btn btn-primary tr-cta" to="/planner" @click="track('ranking_click', { ranking: page.slug, target: 'planner' })">Plan it for your own account →</RouterLink>
      <p class="planner-hint">Enter your name and the Account Planner recalculates all of this from your own stats. Free, no sign-up.</p>
    </section>

    <section class="tr-sec goal-faq">
      <h2>Common questions</h2>
      <div v-for="f in page.faq" :key="f.q" class="goal-faq-item"><h3>{{ f.q }}</h3><p>{{ f.a }}</p></div>
    </section>

    <section class="tr-sec">
      <h2>More rankings and plans</h2>
      <ul class="tr-list">
        <li v-for="g in others" :key="g.slug"><RouterLink :to="g.path"><span>{{ g.name }}</span><small>{{ g.short }}</small></RouterLink></li>
        <li><RouterLink to="/plans/max-cape"><span>Max cape calculator</span><small>Every skill to 99, quickest wins first.</small></RouterLink></li>
      </ul>
    </section>

    <section class="tr-sec tr-about">
      <h2>About these figures</h2>
      <p>These are the Account Planner's own sums for a brand new account. {{ RATE_NOTE }} Quest and diary rewards are not counted here.</p>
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
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { setPageMeta } from '@/utils/pageMeta'
import { track } from '@/utils/analytics'
import { trackGuide } from '@/utils/guideTrack'
import { RANKING_DEFS, buildRanking, rankingDef } from '@/data/rankings'
import { RATE_NOTE } from '@/data/methodPages'
import { skillIconSrc } from '@/utils/osrsSkills'
import { useLivePrices } from '@/composables/useLivePrices'
import { ago } from '@/components/admin/stats/statsFormat'

// The Grand Exchange prices behind every gp figure on this page.
const { priceStatus } = useLivePrices()

const route = useRoute()
const router = useRouter()

const def = computed(() => rankingDef(route.params.slug))
const page = computed(() => (def.value ? buildRanking(def.value) : null))
const others = computed(() => RANKING_DEFS.filter((r) => r.slug !== def.value?.slug).map((r) => ({ ...r, path: `/rankings/${r.slug}` })))

watch(
  page,
  (p) => {
    if (!p) return router.replace('/plans')
    setPageMeta({ title: p.title.replace(' | TickGains', ''), description: p.description, path: p.path })
    trackGuide('view', { template: 'ranking', method: p.slug })
  },
  { immediate: true },
)
</script>
