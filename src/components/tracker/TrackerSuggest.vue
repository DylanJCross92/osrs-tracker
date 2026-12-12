<template>
  <section class="trk-start" aria-labelledby="trk-smart-h">
    <header class="trk-start-head">
      <span class="trk-start-ico" aria-hidden="true"><QuestScrollIcon :size="22" /></span>
      <div>
        <span class="trk-start-eyebrow">Start here</span>
        <h2 id="trk-smart-h" class="trk-start-h">{{ tab === 'diaries' ? 'Diary tiers to do next' : 'Do these next' }}</h2>
      </div>
    </header>

    <!-- The same name box as everywhere else on the site: your own player is one quiet line, anyone else is a full card. -->
    <div class="trk-who">
      <PlannerPlayerBox
        v-model:username="typed"
        :player="player"
        :editing="false"
        :looking-up="loading"
        :lookup-error="error"
        :suggestions="suggestions"
        :show-recent="focused && !typed.trim()"
        @submit="submit"
        @change="change"
        @pick="pick"
        @focus="focused = true"
        @blur="onBlur"
      >
        <template #hint>
          <p v-if="loading" class="pt-hint">Reading stats…</p>
          <p v-else class="pt-hint">Add your name and the quests you can start now come first. Press Enter to load.</p>
        </template>
      </PlannerPlayerBox>
    </div>

    <div v-if="thinking" class="trk-think" aria-live="polite" aria-label="Working out what to suggest">
      <i v-for="n in 3" :key="n" class="spl-skel" :style="{ '--d': `${n * 120}ms` }" />
    </div>
    <ol v-else-if="list.length" class="trk-picks">
      <li v-for="(s, i) in list" :key="s.key" class="trk-pick" :class="[`is-${s.status}`, { first: i === 0 }]" :style="{ '--i': i }">
        <p class="trk-pick-title">
          <button type="button" class="trk-pick-open" :aria-label="`${s.name}: open the details`" @click="open(s)"><b>{{ s.name }}</b></button>
          <i class="trk-kind" :class="[`is-${s.kind}`, { 'is-path': s.onPath }]">{{ s.onPath ? 'On your route' : s.kind === 'diary' ? 'Diary' : 'Quest' }}</i>
        </p>
        <p class="trk-pick-why"><template v-for="(part, n) in highlightParts(s.why, s.bold)" :key="n"><b v-if="part.b">{{ part.t }}</b><template v-else>{{ part.t }}</template></template></p>
        <p class="trk-pick-note"><span aria-hidden="true">{{ s.status === 'ready' ? '✓' : s.status === 'almost' ? '↗' : '•' }}</span> <template v-for="(part, n) in highlightParts(s.note, s.noteBold)" :key="n"><b v-if="part.b">{{ part.t }}</b><template v-else>{{ part.t }}</template></template></p>
        <div class="trk-pick-actions">
          <button class="btn" :class="{ 'btn-primary': i === 0 }" type="button" :title="`Mark ${s.name} as done`" @click="done(s)">I have done this</button>
          <button class="btn-text trk-pick-more" type="button" @click="open(s)">Details <span aria-hidden="true">→</span></button>
        </div>
      </li>
    </ol>
    <p v-else class="trk-picks-none">Nothing more to suggest right now. {{ levels ? 'What is left needs more levels first.' : 'Everything you can start is ticked off.' }}</p>

    <!-- A quest's details over the page, from its card -->
    <QuestDetailModal v-if="detail" :r="detail" @close="detailName = ''" @toggle="(v) => setQuestDone(detail.name, v)" />
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import PlannerPlayerBox from '@/components/planner/PlannerPlayerBox.vue'
import QuestScrollIcon from '@/components/planner/QuestScrollIcon.vue'
import { playersApi } from '@/api/players'
import { useRequirements } from '@/composables/useRequirements'
import { useAccountType } from '@/composables/useAccountType'
import { useTrackerPlayer } from '@/composables/useTrackerPlayer'
import { highlightParts, suggestNext } from '@/utils/trackerSuggestions'
import { pathSuggestion } from '@/utils/questPath'
import { useQuestPathState } from '@/composables/useQuestPathState'
import { useQuestRows } from '@/composables/useQuestRows'
import QuestDetailModal from '@/components/tracker/QuestDetailModal.vue'
import { track } from '@/utils/analytics'

// The tracker's "smart" part: the next few things worth doing, picked from what is left (see utils/trackerSuggestions.js), each with a sentence
// saying why. With a player it checks their levels; without one it still ranks, and says it cannot check levels.
const emit = defineEmits(['focus'])
const props = defineProps({ tab: { type: String, default: 'next' } })
const { confirmations, setQuestDone, setDiaryDone } = useRequirements()
const { player, levels, loading, error, load, clear } = useTrackerPlayer()

const typed = ref('')
const focused = ref(false)
const suggestions = ref([])
const submit = () => {
  suggestions.value = []
  load(typed.value, { typed: true })
}
// Typeahead among tracked players, the same as the planner's name box.
let suggestTimer = null
watch(typed, (q) => {
  clearTimeout(suggestTimer)
  const term = (q || '').trim()
  if (term.length < 2 || (player.value && term.toLowerCase() === player.value.displayName.toLowerCase())) {
    suggestions.value = []
    return
  }
  suggestTimer = setTimeout(async () => {
    try {
      const rows = await playersApi.search(term)
      if ((typed.value || '').trim() === term) suggestions.value = rows
    } catch {
      suggestions.value = []
    }
  }, 250)
})
function change() {
  clear()
  typed.value = ''
}
// A name picked from the list (or the recent players) loads straight away.
function pick(p) {
  suggestions.value = []
  typed.value = p.displayName || p.username
  load(typed.value, { typed: true })
}
// Leaving the box with a name typed loads it, so stats arrive without a button (unless a suggestion is about to be clicked).
function onBlur() {
  focused.value = false
  if (!player.value && typed.value.trim().length > 1 && !suggestions.value.length) setTimeout(() => !suggestions.value.length && !player.value && load(typed.value, { typed: true }), 150)
}

const { members, build } = useAccountType()
const { path } = useQuestPathState()
// With a route chosen, its next quest comes first and the rest are the usual picks.
const list = computed(() => {
  const lead = props.tab === 'diaries' ? null : pathSuggestion(path.value)
  const picks = suggestNext(confirmations.value, levels.value, { limit: 3, only: props.tab === 'diaries' ? 'diary' : null, members: members.value, build: build.value })
  return lead ? [lead, ...picks.filter((s) => s.name !== lead.name).slice(0, 2)] : picks
})

// A short "thinking" beat when the page opens and when the player changes, like the Smart Planner.
const thinking = ref(true)
let timer = null
function think() {
  thinking.value = true
  clearTimeout(timer)
  timer = setTimeout(() => (thinking.value = false), 450)
}
think()
watch(levels, think)
onBeforeUnmount(() => {
  clearTimeout(timer)
  clearTimeout(suggestTimer)
})

// A quest opens in a modal over this page; a diary tier goes to its place in the Diaries tab, as before.
const { rows } = useQuestRows()
const detailName = ref('')
const detail = computed(() => (detailName.value ? rows.value.find((r) => r.name === detailName.value) || null : null))
function open(s) {
  if (s.kind === 'diary' || !rows.value.some((r) => r.name === s.name)) return emit('focus', s)
  track('tracker_suggestion_details', { kind: s.kind })
  detailName.value = s.name
}
function done(s) {
  if (s.kind === 'diary') setDiaryDone(s.id, true)
  else setQuestDone(s.name, true)
  track('tracker_suggestion_done', { kind: s.kind })
}
</script>
