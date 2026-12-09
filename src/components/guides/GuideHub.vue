<template>
  <div class="gh">
    <!-- The same header on every guides page: crumbs, the title, and the player at the right -->
    <nav class="calc-crumbs" aria-label="Breadcrumb"><span>Guides</span></nav>
    <div class="gd-top">
      <h1 class="gd-title">Find your next <span class="gd-accent">training spot</span></h1>
      <GuideWho />
    </div>
    <p class="calc-lead gh-lead-top">OSRS skill guide maps for {{ GUIDES.length }} skills: explore locations, compare methods and discover your next unlock, on a map of the game's own world.</p>
    <!-- A guest sees the guides as they are, with nothing marked open or locked. -->
    <p v-if="!hasPlayer" class="gd-fine">Add your player and every spot is marked open, locked or still to check, and your plans' training methods show up here.</p>

    <div class="gh-top">
      <section class="gh-reco" :aria-label="recoHeading">
        <span class="gh-eyebrow">{{ recoHeading }}</span>

        <template v-if="reco">
          <h2 class="gh-reco-name">{{ reco.name }}</h2>
          <p class="gh-reco-facts">
            <span class="gh-state" :class="`is-${reco.state}`"><i aria-hidden="true">{{ reco.state === 'open' ? '✓' : '?' }}</i>{{ reco.state === 'open' ? 'Available' : 'Check what it needs' }}</span>
            <span v-for="f in reco.facts" :key="f">{{ f }}</span>
          </p>
          <p class="gh-why">{{ reco.why }}</p>
          <p v-if="reco.secondary" class="gh-second"><small>Also good</small>{{ reco.secondary.name }}<span>{{ reco.secondary.method.name === reco.secondary.name ? '' : `${reco.secondary.method.name} · ` }}{{ formatNum(Math.round(reco.secondary.xpPerHour)) }} XP/hr</span></p>
          <RouterLink class="gh-go" :to="{ path: guidePath(reco.guide), query: { spot: reco.spotId } }" @click="track('guide_hub_reco_open', { guide: reco.guide.slug, source: goal && goal.skill === reco.guide.skill ? 'goal' : 'picked' })">
            Explore {{ reco.guide.skill }} locations <i aria-hidden="true">→</i>
          </RouterLink>
        </template>
        <p v-else-if="!hasPlayer" class="gh-empty">Add your player above and we will pick the best spot for your levels.</p>
        <p v-else-if="!goal && !pickedGuide" class="gh-empty">You have no goal in a saved plan yet. Pick a skill below and we will find the best spot at your level.</p>
        <p v-else class="gh-empty">Nothing open for {{ goal ? goal.skill : pickedGuide.skill }} at your level yet.</p>

        <!-- No goal in a plan: choose a skill instead -->
        <div v-if="hasPlayer && !goal" class="gh-pick" role="group" aria-label="Pick a skill for a recommendation">
          <span class="gh-pick-label">Pick a skill</span>
          <button v-for="s in summaries" :key="s.guide.slug" type="button" :class="{ on: picked === s.guide.slug }" :aria-pressed="picked === s.guide.slug" @click="pick(s.guide.slug)">{{ s.guide.skill }}</button>
        </div>
      </section>

      <RouterLink class="gh-world" to="/guides/all" @click="track('guide_hub_world_open')">
        <img class="gh-world-img" src="/maps/cards/world.webp" alt="" width="760" height="380" loading="eager" decoding="async" />
        <span class="gh-world-body">
          <b>The whole world</b>
          <span>Every spot from every skill on one map, with filters.</span>
          <span class="gh-go">Explore all locations <i aria-hidden="true">→</i></span>
        </span>
      </RouterLink>
    </div>

    <div class="gh-head">
      <h2>Explore by skill</h2>
      <div class="gh-filter" role="group" aria-label="Which skills to show">
        <button v-for="g in FILTERS" :key="g" type="button" :class="{ on: filter === g }" :aria-pressed="filter === g" @click="filter = g">{{ g }}</button>
      </div>
    </div>

    <ul class="gh-grid">
      <li v-for="s in shown" :key="s.guide.slug">
        <RouterLink :to="guidePath(s.guide)" class="gh-card" :style="{ '--accent': s.guide.accent }" @click="track('guide_hub_card_open', { guide: s.guide.slug })">
          <span class="gh-card-head">
            <img :src="skillIconSrc(s.guide.skill)" alt="" width="26" height="26" />
            <b>{{ s.guide.skill }}</b>
            <small v-if="s.level != null">Level {{ s.level }}</small>
          </span>
          <template v-if="s.level != null">
            <span class="gh-count"><b>{{ s.counts.open }}</b> of {{ s.counts.total }} available<template v-if="s.counts.unconfirmed"> · {{ s.counts.unconfirmed }} to check</template></span>
            <span class="gh-bar" aria-hidden="true"><i :style="{ width: `${(s.counts.open / s.counts.total) * 100}%` }" /><i class="is-check" :style="{ width: `${(s.counts.unconfirmed / s.counts.total) * 100}%` }" /></span>
            <span v-if="s.recommend" class="gh-line"><small>{{ s.recommend.source === 'plan' ? 'Your plan' : 'Best now' }}</small>{{ s.recommend.name }}<em v-if="s.recommend.method && s.recommend.method.name !== s.recommend.name">{{ s.recommend.method.name }}</em></span>
            <span v-if="s.recommend?.secondary" class="gh-line"><small>Also</small>{{ s.recommend.secondary.name }}</span>
            <span v-if="s.unlock" class="gh-line"><small>Next unlock</small>{{ s.unlock.spot.name }} · {{ s.unlock.needs.join(', ') }}</span>
            <span v-else-if="s.counts.unconfirmed" class="gh-line"><small>Next unlock</small>Nothing locked: confirm quests to open the rest</span>
            <span v-else class="gh-line"><small>Next unlock</small>Everything here is open to you</span>
          </template>
          <template v-else>
            <span class="gh-count"><b>{{ s.counts.total }}</b> spots<template v-if="s.guide.routes.length"> · {{ s.guide.routes.length }} runs</template></span>
            <span class="gh-lead">{{ s.guide.short || s.guide.lead }}</span>
          </template>
          <span class="gh-more">View skill map <i aria-hidden="true">→</i></span>
        </RouterLink>
      </li>
    </ul>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import GuideWho from '@/components/guides/GuideWho.vue'
import { GUIDES, guidePath } from '@/data/guides'
import { SKILL_GROUPS, activeGoal, groupOf, hubSummary, recommendFor } from '@/utils/guideHub'
import { listSavedPlans } from '@/utils/plannerTools'
import { formatNum } from '@/utils/planner'
import { skillIconSrc } from '@/utils/osrsSkills'
import { track } from '@/utils/analytics'
import { useRequirements } from '@/composables/useRequirements'
import { useTrackerPlayer } from '@/composables/useTrackerPlayer'

// The guides page: whose account it is, the one place to look first, and a compact card per skill (how much of it is open to them, the best spot now and what
// opens next). Everything comes from the guides' own data and the planner's requirement rules, so a guest sees plain guides and nothing is guessed.
const tracker = useTrackerPlayer()
const { confirmations } = useRequirements()
const FILTERS = ['All skills', ...Object.keys(SKILL_GROUPS), 'Other']
const filter = ref(FILTERS[0])

const ctx = computed(() => ({ levels: tracker.levels.value || {}, confirmations: confirmations.value }))
const hasPlayer = computed(() => !!tracker.player.value && GUIDES.some((g) => Number.isFinite(tracker.levels.value?.[g.skill])))
// The plans they have saved: the method each uses for a skill at their level is what is recommended here.
const plans = listSavedPlans()
const summaries = computed(() => hubSummary(GUIDES, ctx.value, plans))
const shown = computed(() => summaries.value.filter((s) => filter.value === FILTERS[0] || groupOf(s.guide.skill) === filter.value))

// The skill of a goal still being worked on in a saved plan; without one, the visitor picks.
const goal = computed(() => (hasPlayer.value ? activeGoal(plans, GUIDES) : null))
const picked = ref('')
const pickedGuide = computed(() => GUIDES.find((g) => g.slug === picked.value) || null)
const reco = computed(() => {
  if (!hasPlayer.value) return null
  const g = goal.value ? GUIDES.find((x) => x.skill === goal.value.skill) : pickedGuide.value
  return g ? recommendFor(g, ctx.value, plans) : null
})
const recoHeading = computed(() => {
  if (goal.value) return `Recommended for your ${goal.value.skill} goal`
  return pickedGuide.value ? `Recommended for ${pickedGuide.value.skill}` : 'Where to train next'
})
function pick(slug) {
  picked.value = slug
  track('guide_hub_skill_pick', { guide: slug })
}
</script>
