<template>
  <section class="gd-detail" aria-live="polite">
    <header class="gd-detail-head">
      <h3>{{ view.spot.name }}</h3>
      <span class="gd-region-tag">{{ view.spot.region }}</span>
      <span class="gd-state" :class="`is-${tooLow ? 'locked' : view.state}`">{{ tooLow ? `Needs ${tooLow} Farming` : stateText }}</span>
    </header>

    <ul v-if="grown.length" class="gd-grows" aria-label="What grows here">
      <li v-for="p in grown" :key="p.kind">
        <b>{{ p.count > 1 ? `${p.count} ` : '' }}{{ p.name }}</b>
        <span v-if="p.crop">{{ p.crop.name }} at level {{ level }}, {{ formatNum(Math.round(p.crop.xp * p.count)) }} XP a run</span>
        <span v-else>Plant from {{ p.from }} Farming</span>
      </li>
    </ul>

    <ul v-if="view.ways.some((w) => w.method)" class="gd-ways" aria-label="What you can train here">
      <li v-for="w in view.ways" :key="w.method.id" :class="`is-${w.state}`">
        <b>{{ w.method.name }}</b>
        <span>Levels {{ w.method.minLevel }}{{ w.method.maxLevel == null ? '+' : ` to ${w.method.maxLevel}` }}</span>
        <span>{{ formatNum(rateAt(w.method, rateLevel(w.method))) }} XP/hr</span>
        <span class="gd-gp" :class="gpClass(gp(w.method))">{{ gp(w.method) == null ? 'No GP data' : `${formatGp(gp(w.method)).replace(' gp', '')} gp/hr` }}</span>
        <span v-if="w.method.intensity" class="gd-intensity">{{ w.method.intensity }}</span>
        <RouterLink v-if="planTo(w.method)" class="gd-plan-link" :to="planTo(w.method)" @click="track('guide_plan_open', { method: w.method.id, skill: w.method.skill })">Plan this</RouterLink>
      </li>
    </ul>

    <p v-if="view.spot.note" class="gd-note">{{ view.spot.note }}</p>

    <div v-if="view.items.length" class="gd-needs">
      <h4>What it needs</h4>
      <RequirementList :items="view.items" :method-name="view.spot.name" />
    </div>

    <div v-if="view.spot.reach?.length" class="gd-reach">
      <h4>Getting there</h4>
      <ul>
        <li v-for="r in view.spot.reach" :key="r">{{ r }}</li>
      </ul>
    </div>

    <a class="gd-wiki" :href="wikiUrl(view.spot.name)" target="_blank" rel="noopener noreferrer">{{ view.spot.name }} on the OSRS Wiki ↗</a>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import RequirementList from '@/components/planner/RequirementList.vue'
import { wikiUrl } from '@/data/methodLocations'
import { patchesAt } from '@/utils/guides'
import { rateAt } from '@/utils/methodRates'
import { gpPerHourAt } from '@/utils/methodPricing'
import { formatGp, formatNum } from '@/utils/planner'
import { planHref } from '@/utils/guideHub'
import { track } from '@/utils/analytics'
import { useTrackerPlayer } from '@/composables/useTrackerPlayer'

// One spot in full: what it grows or trains at the player's level, what it needs (with the same "I have this" buttons as the planner), and how to get there.
const props = defineProps({
  view: { type: Object, required: true },
  level: { type: Number, default: 1 },
})

const tracker = useTrackerPlayer()
// "Plan this": the planner opened on this method from the player's level, as a new plan that is kept only if they save it.
const planTo = (m) => planHref(m, { level: tracker.levels.value?.[m.skill] ?? props.level, username: tracker.player.value?.username || '' })
const gpClass = (v) => (v == null ? '' : v >= 0 ? 'planner-gain' : 'planner-cost')
const STATE = { open: 'You can use this', unconfirmed: 'Check what it needs', locked: 'Not open to you yet' }
const stateText = computed(() => STATE[props.view.state])
const grown = computed(() => (props.view.spot.patches ? patchesAt(props.view.spot, props.level) : []))
// Open to the player, but their level is too low to plant anything there yet: say so instead of "you can use this".
const tooLow = computed(() => (grown.value.length && grown.value.every((p) => !p.crop) ? Math.min(...grown.value.map((p) => p.from)) : 0))
// A method's rate at the player's level, or at its first level when they are below it.
const rateLevel = (m) => Math.min(Math.max(props.level, m.minLevel), m.maxLevel ?? 99)
const gp = (m) => gpPerHourAt(m, rateLevel(m))
</script>
