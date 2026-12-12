<template>
  <section class="qp" aria-label="Add a quest goal">
  <div class="qp-pick">
      <span class="qp-pick-text"><span class="qp-badge" aria-hidden="true"><QuestScrollIcon :size="20" /></span><span><b>Add a quest goal</b><small>The quests and levels to do first, in order.</small></span></span>
      <TrackerSearch v-model="search" :items="items" placeholder="Pick the quest you want" aria-label="Pick a quest to add as a goal" @pick="(item) => choose(item.value)" />
      <!-- Ways in, set apart by hairlines rather than boxes: the whole cape, then a few popular quests with their size. -->
      <div v-if="capeLeft && cape" class="qp-cape">
        <span class="qp-badge" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M7 4h10v5a5 5 0 0 1-10 0V4z" /><path d="M7 6H4.5a2.5 2.5 0 0 0 2.6 3.4M17 6h2.5a2.5 2.5 0 0 1-2.6 3.4M12 14v3M8.5 20h7M10 17h4" /></svg>
        </span>
        <span class="qp-cape-text">
          <b>Plan the whole quest cape</b>
          <small>Every quest in one route, easiest first.</small>
          <i class="qp-bar" aria-hidden="true"><s :style="{ width: `${Math.max(pct(cape.questsDone, cape.questsTotal), cape.questsDone ? 2 : 0)}%` }" /></i>
          <span class="qp-facts">
            <span class="qp-fact"><small>Quests</small><span class="qp-fact-v"><b>{{ cape.questsDone }}</b> of {{ cape.questsTotal }} done</span></span>
            <span class="qp-fact"><small>Questing time</small><span class="qp-fact-v"><b>{{ formatTimeRange(cape.timeLeft, { round: true }) }}</b> left</span></span>
            <span v-if="capeSkilling" class="qp-fact"><small>Skilling first{{ player ? '' : ' (from level 1)' }}</small><span class="qp-fact-v">{{ skillingText(capeSkilling) }}</span></span>
          </span>
        </span>
        <button type="button" class="btn btn-ghost qp-cape-go" @click="choose(QUEST_CAPE)">Plan the cape<span aria-hidden="true">→</span></button>
      </div>
      <div v-if="popular.length" class="qp-pop">
        <p class="qp-pop-h">Or start with a popular quest<span v-if="!player"> · skilling counted from level 1</span></p>
        <ul>
          <li v-for="p in popular" :key="p.slug">
            <button type="button" @click="choose(p.slug)">
              <b>{{ p.name }}</b>
              <small>{{ p.todo }} {{ p.todo === 1 ? 'quest' : 'quests' }} · {{ p.time }}</small>
              <small class="qp-pop-time">{{ skillingText(p.skilling) }}</small>
              <span class="qp-pop-go" aria-hidden="true">→</span>
            </button>
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRequirements } from '@/composables/useRequirements'
import { useQuestRows } from '@/composables/useQuestRows'
import { useQuestPath } from '@/composables/useQuestPath'
import { QUEST_TYPES } from '@/data/questList'
import { QUEST_CAPE } from '@/data/quests'
import { buildQuestPath, formatTimeRange } from '@/utils/questPath'
import { formatSkillHours, skillingFor } from '@/utils/skillingTime'
import { useTrackerPlayer } from '@/composables/useTrackerPlayer'
import { questRequirements } from '@/utils/requirementPlan'
import TrackerSearch from '@/components/tracker/TrackerSearch.vue'
import QuestScrollIcon from '@/components/planner/QuestScrollIcon.vue'

// Ways to add a quest goal: search for any quest, the whole quest cape, or one of a few popular quests with how big each is. A quest that is already a
// goal is left out. Emits the quest's address.
const emit = defineEmits(['pick'])
const { confirmations } = useRequirements()
const { rows } = useQuestRows()
const { player, xp } = useTrackerPlayer()
const { has } = useQuestPath()

const search = ref('')
const pct = (n, of) => (of ? Math.round((n / of) * 100) : 0)
const doneSet = computed(() => new Set(rows.value.filter((r) => r.done).map((r) => r.slug)))

// The whole cape as a route, for its size and time.
const cape = computed(() => (has(QUEST_CAPE) ? null : buildQuestPath(QUEST_CAPE, { done: doneSet.value })))
// A few well-known quests as one-click goals, each with how much it is: the quests still to do and about how long.
const POPULAR = ['Dragon Slayer II', 'Song of the Elves', 'Monkey Madness II', 'Recipe for Disaster', 'Desert Treasure II - The Fallen Empire', 'Dragon Slayer I']
const popular = computed(() => {
  const out = []
  for (const name of POPULAR) {
    const r = rows.value.find((x) => x.name === name)
    if (!r || r.done || has(r.slug)) continue
    const p = buildQuestPath(r.slug, { done: doneSet.value })
    const todo = p ? p.questsTotal - p.questsDone : 0
    if (todo > 1) out.push({ slug: r.slug, name: r.name, todo, time: formatTimeRange(p.timeLeft, { round: true }), skilling: skillingFor(questRequirements(r.slug, confirmations.value).skills, xp.value) })
  }
  return out.slice(0, 4)
})
// The skilling before the whole cape, from the loaded player's levels (or level 1 with none, which the line says).
const capeSkilling = computed(() => (cape.value ? skillingFor(questRequirements(QUEST_CAPE, confirmations.value).skills, xp.value) : null))
const skillingText = (k) => (k.skills ? `${k.skills} ${k.skills === 1 ? 'skill' : 'skills'} to train · about ${formatSkillHours(k.hours).replace(' h', '\u00a0h')}` : 'No skilling needed')
const capeLeft = computed(() => rows.value.some((r) => !r.done && r.type !== 'MQ'))
// Any quest that has something to do first is worth a goal; one with nothing before it is not.
const items = computed(() => [
  ...(capeLeft.value && !has(QUEST_CAPE) ? [{ label: 'Quest cape', value: QUEST_CAPE, sub: 'Every quest' }] : []),
  ...rows.value
    .filter((r) => !r.done && !has(r.slug) && r.info && (r.prereq.length || Object.keys(r.info.reqs || {}).length))
    .map((r) => ({ label: r.name, value: r.slug, sub: [QUEST_TYPES[r.type], r.info?.difficulty].filter(Boolean).join(' · ') })),
])

function choose(slug) {
  search.value = ''
  emit('pick', slug)
}
</script>
