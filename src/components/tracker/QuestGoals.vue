<template>
  <section class="qg" aria-label="Quest goals">
    <template v-if="paths.length">
      <header class="qg-head">
        <div>
          <h3>Quest goals</h3>
          <p>Quests you are working towards. Open one to see its plan.</p>
        </div>
        <button v-if="!full" type="button" class="btn btn-ghost" :aria-expanded="adding" @click="adding = !adding">{{ adding ? 'Close' : 'Add a goal' }}</button>
      </header>
      <QuestGoalPicker v-if="adding" @pick="addGoal" />
      <!-- An accordion: each goal is one line, and opens into its whole plan. -->
      <ul class="qg-list">
        <li v-for="p in paths" :key="p.target" class="qg-item" :class="{ open: isOpen(p.target), 'is-done': p.complete }">
          <button type="button" class="qg-row" :aria-expanded="isOpen(p.target)" :aria-controls="`qg-${p.target}`" @click="toggle(p.target)">
            <span class="qp-badge" aria-hidden="true">
              <svg v-if="p.target === QUEST_CAPE" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4h10v5a5 5 0 0 1-10 0V4z" /><path d="M7 6H4.5a2.5 2.5 0 0 0 2.6 3.4M17 6h2.5a2.5 2.5 0 0 1-2.6 3.4M12 14v3M8.5 20h7M10 17h4" /></svg>
              <QuestScrollIcon v-else :size="20" />
            </span>
            <span class="qg-main">
              <b class="qg-name">{{ p.name }}</b>
              <small v-if="p.complete" class="qg-sum is-done">✓ Every quest on this route is done</small>
              <small v-else class="qg-sum">
                <span><b>{{ p.questsDone }}</b> of {{ p.questsTotal }} quests</span>
                <span v-if="p.timeLeft.avg">about {{ formatTimeRange(p.timeLeft, { round: true }) }} left</span>
                <span v-if="levelsLeft(p)">{{ levelsLeft(p) }} {{ levelsLeft(p) === 1 ? 'skill' : 'skills' }} to train</span>
              </small>
            </span>
            <span class="qg-bar" aria-hidden="true"><i class="qp-bar"><s :style="{ width: `${pct(p.questsDone, p.questsTotal)}%` }" /></i></span>
            <svg class="qpl-chev" :class="{ open: isOpen(p.target) }" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
          </button>
          <div v-if="isOpen(p.target)" :id="`qg-${p.target}`" class="qg-body"><QuestRoute :target="p.target" embedded /></div>
        </li>
      </ul>
    </template>
    <QuestGoalPicker v-else @pick="addGoal" />
  </section>
</template>

<script setup>
import { ref } from 'vue'
import { QUEST_CAPE } from '@/data/quests'
import { formatTimeRange, outstandingLevels } from '@/utils/questPath'
import { useQuestPath } from '@/composables/useQuestPath'
import { useQuestPathState } from '@/composables/useQuestPathState'
import { track } from '@/utils/analytics'
import { useToast } from '@/composables/useToast'
import QuestGoalPicker from '@/components/tracker/QuestGoalPicker.vue'
import QuestRoute from '@/components/tracker/QuestRoute.vue'
import QuestScrollIcon from '@/components/planner/QuestScrollIcon.vue'

// The quest goals on the tracker's Next up tab, as an accordion: a line for each (how far on, what is left) that opens into its full plan. With none
// yet, the picker is shown on its own.
const { add, full } = useQuestPath()
const { paths } = useQuestPathState()
const { showToast } = useToast()
const adding = ref(false)
// Which goals are open. A lone goal starts open; a new one opens as it is added.
const open = ref(new Set(paths.value.length === 1 ? [paths.value[0].target] : []))
const isOpen = (slug) => open.value.has(slug)
function toggle(slug) {
  const next = new Set(open.value)
  if (next.has(slug)) next.delete(slug)
  else next.add(slug)
  open.value = next
}
const levelsLeft = (p) => outstandingLevels(p).length
const pct = (n, of) => (of ? Math.round((n / of) * 100) : 0)

function addGoal(slug) {
  if (add(slug)) {
    adding.value = false
    open.value = new Set([...open.value, slug])
    track('quest_goal_added', { from: 'picker' })
    showToast('Added to your quest goals.')
  }
}
</script>
