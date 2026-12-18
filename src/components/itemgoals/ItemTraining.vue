<template>
  <!-- What the training to use an item would take: the planner's fastest way there, from your own XP (or from level 1 with no player) -->
  <div v-if="routes.length" class="ip-train">
    <h3>The fastest way there<template v-if="!xp"> from level 1</template></h3>
    <ul>
      <li v-for="s in steps" :key="`${s.skill}-${s.from}`">
        <span class="ip-lv">{{ s.skill }} {{ s.from }}–{{ s.to }}</span>
        <span class="ip-how">{{ s.name }}</span>
        <span class="ip-hrs">{{ formatSkillHours(s.hours) }}</span>
      </li>
    </ul>
    <p class="ip-total">
      About <b>{{ formatSkillHours(totals.hours) }}</b> of training<template v-if="totals.gp != null"> · <span :class="totals.gp < 0 ? 'is-cost' : 'is-gain'">{{ formatGp(totals.gp) }}</span></template>
    </p>
    <RouterLink class="btn btn-ghost ip-plan" :to="{ name: 'plannerNew', query: { q: needsQuery(needs) } }">Plan the training</RouterLink>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { useLivePrices } from '@/composables/useLivePrices'
import { goalsForLevels } from '@/utils/requirementPlan'
import { resolveGoal } from '@/utils/plannerTools'
import { AUTO_FAST, DEFAULT_GP_VALUE, formatGp, planGoal } from '@/utils/planner'
import { priceVersion } from '@/utils/priceBook'
import { formatSkillHours } from '@/utils/skillingTime'
import { needsQuery } from '@/utils/itemNeeds'

const props = defineProps({
  // The levels still wanted: [{ skill, level }].
  needs: { type: Array, required: true },
  // { Skill: xp } of the chosen player, or null with no player.
  xp: { type: Object, default: null },
})

useLivePrices()
const routes = computed(() => {
  void priceVersion.value // worked out again when the live prices arrive
  const levels = Object.fromEntries(props.needs.map((n) => [n.skill, n.level]))
  return goalsForLevels(levels, props.xp).map((g) => planGoal(resolveGoal(g, AUTO_FAST, DEFAULT_GP_VALUE)))
})
// One line for each stretch on one method (neighbouring pieces on the same method are read as one).
const steps = computed(() =>
  routes.value.flatMap((r) => {
    const out = []
    for (const seg of r.segments) {
      const name = seg.method?.name || 'No method listed'
      const last = out.at(-1)
      if (last?.name === name) {
        last.to = seg.endLevel
        last.hours += seg.hours || 0
      } else out.push({ skill: r.skill, name, from: seg.startLevel, to: seg.endLevel, hours: seg.hours || 0 })
    }
    return out
  }),
)
const totals = computed(() => ({
  hours: routes.value.reduce((n, r) => n + (r.hours || 0), 0),
  gp: routes.value.some((r) => r.netGp != null) ? routes.value.reduce((n, r) => n + (r.netGp || 0), 0) : null,
}))
</script>
