<template>
  <div class="pqp">
    <!-- The results drop down over the page below: typing never pushes anything around -->
    <div class="pqp-find" @focusin="focused = true" @focusout="leave">
      <label class="pqp-search">
        <span class="sr-only">Search quests</span>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
        <input v-model="query" type="search" autocomplete="off" placeholder="Search a quest, like Dragon Slayer II" :aria-expanded="showList" @keydown.esc="query = ''" />
      </label>
      <ul v-if="showList" class="pqp-list" role="listbox" aria-label="Quests" @mousedown.prevent>
        <li v-for="q in matches" :key="q.slug" role="option" :aria-selected="picked?.slug === q.slug">
          <button type="button" @click="choose(q)">{{ q.name }}<small>{{ QUEST_TYPES[q.type] }}</small></button>
        </li>
      </ul>
      <p v-else-if="focused && query.trim() && !picked" class="pqp-none">No quest matches "{{ query.trim() }}"{{ members ? '' : ' on a free-to-play account' }}.</p>
    </div>

    <!-- Nothing picked yet: a few of the big ones to try (they stay while typing, under the dropdown), with what each asks for -->
    <div v-if="!picked && quick.length" class="pqp-quick">
      <p class="pqp-quick-h">Popular quests</p>
      <ul class="pqp-pop" :style="{ '--pqp-n': Math.min(quick.length, 4) }">
        <li v-for="q in quick" :key="q.slug">
          <button type="button" @click="choose(q)">
            <span class="pqp-scroll" aria-hidden="true"><QuestScrollIcon :size="18" /></span>
            <b>{{ q.name }}</b>
            <small>{{ QUEST_TYPES[q.type] }}</small>
            <small class="pqp-count">{{ levelCount(q) }}</small>
            <span class="pqp-go" aria-hidden="true">→</span>
          </button>
        </li>
      </ul>
    </div>

    <!-- What the chosen quest asks for -->
    <section v-if="picked" class="pqp-need" aria-live="polite">
      <h3><QuestScrollIcon :size="20" />{{ picked.name }}<small>{{ QUEST_TYPES[picked.type] }}</small></h3>
      <template v-if="rows.length">
        <p class="pqp-lead">
          <span class="pqp-req">Requirements</span>
          <template v-if="isCape">To finish every quest you still need {{ rows.length === 1 ? 'this level' : `these ${rows.length} levels` }}:</template>
          <template v-else>To start it you still need {{ rows.length === 1 ? 'this level' : `these ${rows.length} levels` }}<template v-if="req.quests.length">, with what {{ req.quests.length === 1 ? 'one quest' : `${req.quests.length} quests` }} first {{ req.quests.length === 1 ? 'asks' : 'ask' }} included</template>:</template>
        </p>
        <ul class="pqp-rows">
          <li v-for="r in rows" :key="r.skill" :title="r.have != null ? `You are level ${r.have}` : ''">
            <i class="pqp-lvl">{{ r.level }}</i>
            <img :src="skillIconSrc(r.skill)" alt="" width="26" height="26" />
            <span class="pqp-skill">{{ r.skill }}</span>
            <small v-if="r.have != null">you: {{ r.have }}</small>
          </li>
        </ul>
      </template>
      <p v-else class="pqp-lead pqp-clear"><span aria-hidden="true">✓</span> You already have every level this needs<template v-if="!hasPlayer"> (or it needs none).</template><template v-else>.</template></p>
      <p v-if="isCape && req.quests.length" class="pqp-first"><b>{{ req.quests.length }} quests</b> still to do. The route to them is in the quest tracker.</p>
      <p v-else-if="req.quests.length" class="pqp-first"><b>Quests first:</b> {{ req.quests.join(', ') }}.</p>
      <p v-if="req.qp && !isCape" class="pqp-first">Needs {{ req.qp }} quest points to start.</p>
      <p v-if="!hasPlayer && rows.length" class="pqp-hint">No player loaded, so every level is counted from level 1. Add your name for your own numbers.</p>
      <div class="pqp-actions">
        <button class="btn btn-primary" type="button" :disabled="!rows.length" @click="$emit('plan', picked.slug)">{{ actionLabel }}</button>
        <button class="btn-text" type="button" @click="clear">Pick another</button>
      </div>
    </section>
  </div>
</template>

<script setup>
import QuestScrollIcon from '@/components/planner/QuestScrollIcon.vue'
import { computed, ref } from 'vue'
import { QUEST_LIST, QUEST_TYPES as QUEST_KINDS } from '@/data/questList'
import { QUEST_CAPE, getQuest } from '@/data/quests'
import { useRequirements } from '@/composables/useRequirements'
import { goalsForLevels, questRequirements } from '@/utils/requirementPlan'
import { levelAtXp } from '@/utils/planner'
import { skillIconSrc } from '@/utils/osrsSkills'

// Pick a quest and see the levels it needs (with the quests it needs first, minus the ones already finished). `plan` hands the quest on to the
// planner, which turns those levels into goals. `skills` is the player's hiscores ({ Mining: { xp, level } }) or null.
defineEmits(['plan'])
const props = defineProps({
  skills: { type: Object, default: null },
  members: { type: Boolean, default: true },
  actionLabel: { type: String, default: 'Make a plan from these levels' },
})
const { confirmations } = useRequirements()

const query = ref('')
// The results only show while the search has the focus (or something in the list does).
const focused = ref(false)
const picked = ref(null)
const hasPlayer = computed(() => !!props.skills)
const isCape = computed(() => picked.value?.slug === QUEST_CAPE)

// Only quests the Wiki data covers, and only the free ones on a free-to-play account.
const QUEST_TYPES = { ...QUEST_KINDS, C: 'Every quest' }
// Every quest at once, first in the list: the quest cape needs members.
const CAPE = { name: 'Quest cape', type: 'C', slug: QUEST_CAPE }
const pool = computed(() => [...(props.members ? [CAPE] : []), ...QUEST_LIST.filter((q) => getQuest(q.slug) && (props.members || q.type === 'F'))])
const POPULAR = ['Dragon Slayer II', 'Song of the Elves', 'Monkey Madness II', 'Recipe for Disaster', 'Desert Treasure II - The Fallen Empire', 'Dragon Slayer I']
const quick = computed(() => [...(props.members ? [CAPE] : []), ...POPULAR.map((n) => pool.value.find((q) => q.name === n)).filter(Boolean)].slice(0, 4))
// "18 levels" to train for a quest, from level 1 or from the player's own levels.
function levelCount(q) {
  const n = goalsForLevels(questRequirements(q.slug, confirmations.value).skills, xp.value).length
  return n ? `${n} level${n === 1 ? '' : 's'} to train` : 'no levels needed'
}
const matches = computed(() => {
  const t = query.value.trim().toLowerCase()
  if (!t || (picked.value && picked.value.name.toLowerCase() === t)) return []
  const starts = pool.value.filter((q) => q.name.toLowerCase().startsWith(t))
  const inside = pool.value.filter((q) => !q.name.toLowerCase().startsWith(t) && q.name.toLowerCase().includes(t))
  return [...starts, ...inside].slice(0, 6)
})

const showList = computed(() => focused.value && matches.value.length > 0)
function leave(e) {
  if (!e.currentTarget.contains(e.relatedTarget)) focused.value = false
}
function choose(q) {
  picked.value = q
  query.value = q.name
}
function clear() {
  picked.value = null
  query.value = ''
}

const req = computed(() => (picked.value ? questRequirements(picked.value.slug, confirmations.value) : { skills: {}, quests: [], qp: 0 }))
const xp = computed(() => (props.skills ? Object.fromEntries(Object.entries(props.skills).map(([k, v]) => [k, v.xp])) : null))
// The levels still to train, biggest jump first, each with the player's own level when known.
const rows = computed(() =>
  goalsForLevels(req.value.skills, xp.value).map((g) => ({
    skill: g.skill,
    level: levelAtXp(g.targetXp, true),
    have: props.skills?.[g.skill] ? levelAtXp(props.skills[g.skill].xp, true) : null,
  })),
)
</script>
