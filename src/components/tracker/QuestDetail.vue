<template>
  <div class="qd">
    <header class="qd-head">
      <h3>{{ r.name }}</h3>
      <label class="qd-done" :title="r.done ? 'Done. Click to undo' : 'Mark as done'">
        <input type="checkbox" :checked="r.done" :aria-label="`${r.name} done`" @change="$emit('toggle', $event.target.checked)" />
        <span class="trk-box" aria-hidden="true"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>
        <span>{{ r.done ? 'Done' : 'Mark done' }}</span>
      </label>
    </header>

    <p class="qd-status">
      <i v-if="r.done" class="trk-tag is-ready">Done</i>
      <i v-else-if="r.ready === 'ready'" class="trk-tag is-ready">Ready to start</i>
      <i v-else-if="r.ready === 'locked'" class="trk-tag is-locked">Not yet</i>
      <i v-else class="trk-tag">{{ QUEST_TYPES[r.type] }}</i>
      <span v-if="r.ready === 'locked' && !r.done" class="qd-why">{{ r.lockText }}</span>
      <span v-else-if="r.state === 'missing'" class="qd-why">You told the planner you have not done this one.</span>
    </p>

    <div class="trk-facts">
      <span v-if="r.info?.difficulty" class="trk-fact"><i class="trk-dot" :class="`d-${r.info.difficulty.toLowerCase()}`" aria-hidden="true" />{{ r.info.difficulty }}<small>Difficulty</small></span>
      <span v-if="r.info?.length" class="trk-fact"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></svg>{{ timeText }}<small>{{ r.info.length }}</small></span>
      <span v-if="r.info?.qp" class="trk-fact"><b class="trk-qp" aria-hidden="true">QP</b>{{ r.info.qp }}<small>Quest point{{ r.info.qp === 1 ? '' : 's' }}</small></span>
      <span class="trk-fact">{{ r.type === 'F' ? 'Free-to-play' : r.type === 'MQ' ? 'Miniquest' : 'Members' }}</span>
    </div>

    <section class="trk-block">
      <h4>You need</h4>
      <SkillReqGrid :skills="r.info?.reqs || {}" :levels="levels" :combat="r.info && !r.info.combatGuess ? r.info.combat : null" :qp="r.info?.qpReq || 0" />
      <div v-if="r.prereq.length" class="trk-chips"><span class="trk-lead">Finish first</span><QuestChip v-for="p in r.prereq" :key="p" :name="p" /></div>
      <p v-if="!r.done && hasNeeds" class="trk-plan">
        <button type="button" class="btn btn-ghost" @click="routeHere">
          <QuestScrollIcon :size="16" />{{ onPath ? 'Show the route' : 'Plan a route to this quest' }}
        </button>
      </p>
      <PlanLevels v-if="!r.done" :req="req" kind="quest" :name="`${r.name} levels`" />
      <p v-if="!hasNeeds" class="trk-none">{{ r.info ? 'Nothing to meet: you can start it now.' : 'Requirements are not listed yet.' }}</p>
    </section>

    <section class="trk-block">
      <h4>You get</h4>
      <ul v-if="r.xp" class="trk-gets">
        <li v-for="g in gets" :key="g.skill">
          <img :src="skillIconSrc(g.skill)" :alt="g.skill" width="22" height="22" />
          <span class="trk-gets-main"><b>{{ formatXp(g.xp) }} XP</b><small>{{ g.skill }}</small></span>
          <span class="trk-gets-right">
            <i class="trk-gets-bar" aria-hidden="true"><s :style="{ width: `${g.pct}%` }" /></i>
            <span v-if="g.change" class="trk-gets-lvl" :class="{ up: g.change.gain > 0 }">
              <template v-if="g.change.gain > 0">Level {{ g.change.from }} <span aria-hidden="true">→</span> <b>{{ g.change.to }}</b> <em>+{{ g.change.gain }} level{{ g.change.gain === 1 ? '' : 's' }}</em></template>
              <template v-else-if="g.change.to >= 99">Level {{ g.change.from }}, already maxed</template>
              <template v-else>Level {{ g.change.from }}, {{ g.change.pct }}% to {{ g.change.to + 1 }}</template>
            </span>
          </span>
        </li>
      </ul>
      <p v-if="r.info?.lamps?.length" class="trk-lamp"><span aria-hidden="true">✦</span> Also an XP lamp. Its skill is your choice, so it is not counted in plans.</p>
      <p v-if="!r.xp && !r.info?.lamps?.length" class="trk-lamp">No set XP reward.<template v-if="r.info?.qp"> Worth {{ r.info.qp }} quest point{{ r.info.qp === 1 ? '' : 's' }}.</template></p>
    </section>

    <section v-if="r.unlocks.length" class="trk-block">
      <h4>Opens in the planner</h4>
      <MethodCards :unlocks="r.unlocks" />
    </section>
    <p v-if="r.info?.url" class="trk-wiki"><a :href="r.info.url" target="_blank" rel="noopener">{{ r.name }} on the OSRS Wiki</a></p>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { QUEST_TYPES } from '@/data/questList'
import { LENGTH_MINUTES } from '@/data/quests'
import { useRequirements } from '@/composables/useRequirements'
import { useQuestRows } from '@/composables/useQuestRows'
import { questRequirements } from '@/utils/requirementPlan'
import { formatXp, skillIconSrc } from '@/utils/osrsSkills'
import QuestChip from '@/components/tracker/QuestChip.vue'
import SkillReqGrid from '@/components/tracker/SkillReqGrid.vue'
import QuestScrollIcon from '@/components/planner/QuestScrollIcon.vue'
import { useQuestPath } from '@/composables/useQuestPath'
import { track } from '@/utils/analytics'
import PlanLevels from '@/components/tracker/PlanLevels.vue'
import MethodCards from '@/components/tracker/MethodCards.vue'

// Everything about one quest: what it needs, what it gives and what it opens, with the way to mark it done. Beside the list on a wide screen, in a sheet on a phone.
const props = defineProps({ r: { type: Object, required: true } })
const emit = defineEmits(['toggle', 'route'])
const { confirmations } = useRequirements()
const { levels, levelChange } = useQuestRows()

const { target, setTarget } = useQuestPath()
const onPath = computed(() => target.value === props.r.slug)
// Makes this the quest the path above leads to, and brings the path into view.
async function routeHere() {
  if (!onPath.value) {
    setTarget(props.r.slug)
    track('quest_path_set', { from: 'detail' })
  }
  emit('route')
}
const req = computed(() => questRequirements(props.r.slug, confirmations.value))
const hasNeeds = computed(() => {
  const r = props.r
  return !!(r.info && (Object.keys(r.info.reqs).length || r.info.qpReq || r.prereq.length || (r.info.combat && !r.info.combatGuess)))
})
const timeText = computed(() => {
  const m = LENGTH_MINUTES[props.r.info.length]
  return m >= 60 ? `About ${m / 60 === Math.floor(m / 60) ? m / 60 : (m / 60).toFixed(1)} h` : `About ${m} min`
})
// The skills a quest gives XP in, biggest first, each with how big it is next to the biggest and (with a player) the level it takes them to.
const gets = computed(() => {
  const list = Object.entries(props.r.info.rewards).map(([skill, xp]) => ({ skill, xp })).sort((a, b) => b.xp - a.xp)
  const top = list[0]?.xp || 1
  return list.map((g) => ({ ...g, pct: Math.max(8, Math.round((g.xp / top) * 100)), change: levelChange(g.skill, g.xp) }))
})
</script>
