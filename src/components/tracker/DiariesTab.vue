<template>
  <div class="trk-diaries">
    <div class="trk-cape">
      <div>
        <b>Achievement diary cape</b>
        <span v-if="stats.cape">All 12 Elite diaries are done.</span>
        <span v-else>Needs all 12 Elite diaries.</span>
      </div>
      <!-- One circle for each region: it fills as its tiers are done (a quarter for each), and is solid once the Elite tier is. -->
      <ol class="trk-cape-dots" :aria-label="`${stats.elites} of 12 Elite diaries done, ${started} more regions started`">
        <li v-for="d in dots" :key="d.slug" :class="{ on: d.elite, part: d.done > 0 && !d.elite }" :style="{ '--p': d.done / 4 }" :title="`${d.name}: ${d.done} of 4 tiers done`" />
      </ol>
    </div>
    <p class="trk-hint">Tick the tiers you have finished. Ticking Hard also ticks Easy and Medium.</p>
    <div class="trk-ctl">
      <TrackerSearch v-model="search" :items="searchItems" placeholder="Search diaries" aria-label="Search diaries" @pick="pickDiary" />
    </div>
    <p v-if="!regions.length" class="acc-empty">No diary matches. <button class="btn-text" type="button" @click="search = ''">Clear the search</button></p>
    <DiaryRegion v-for="d in regions" :key="d.slug" :region="d" :focus="local || focus" @focused="onFocused" />
    <div class="trk-bulk">
      <button class="btn-text" type="button" :disabled="stats.done === 0" @click="clearAll">Clear every diary tier</button>
    </div>
  </div>
</template>

<script setup>
import { DIARIES, ALL_DIARY_TIERS } from '@/data/diaries'
import { useRequirements } from '@/composables/useRequirements'
import { track } from '@/utils/analytics'
import { tierDone } from '@/utils/diaryProgress'
import { useTrackerPlayer } from '@/composables/useTrackerPlayer'
import { shortfalls } from '@/utils/trackerSuggestions'
import { computed, ref } from 'vue'
import TrackerSearch from '@/components/tracker/TrackerSearch.vue'
import DiaryRegion from '@/components/tracker/DiaryRegion.vue'

defineProps({ focus: { type: Object, default: null } })
const emit = defineEmits(['focused'])
const { diaryStats: stats, setMany, confirmations } = useRequirements()
// Each region for the cape's circles: how many of its four tiers are done, and whether the Elite one is.
const dots = computed(() => DIARIES.map((d) => ({ slug: d.slug, name: d.name, done: d.tiers.filter((t) => tierDone(t.id, confirmations.value)).length, elite: tierDone(d.tiers[3].id, confirmations.value) })))
const started = computed(() => dots.value.filter((d) => d.done > 0 && !d.elite).length)

const { levels } = useTrackerPlayer()
const search = ref('')
const local = ref(null)
// Every region and every tier by name ("Karamja", "Hard Karamja Diary"), with whether it is done and, with a player, whether their levels are enough.
const searchItems = computed(() =>
  DIARIES.flatMap((d) => {
    const doneCount = d.tiers.filter((t) => tierDone(t.id, confirmations.value)).length
    return [
      { label: d.name, value: d.slug, sub: 'Region', tier: null, badges: [{ text: `${doneCount} of 4 done`, kind: doneCount === 4 ? 'done' : 'todo' }] },
      ...d.tiers.map((t) => {
        const done = tierDone(t.id, confirmations.value)
        const gaps = levels.value ? shortfalls(t.skills, levels.value) : null
        return {
          label: t.name,
          value: t.id,
          sub: 'Tier',
          tier: t,
          badges: [
            done ? { text: '✓ Done', kind: 'done' } : { text: 'Not done', kind: 'todo' },
            ...(!done && gaps ? [gaps.length ? { text: `Needs ${gaps[0].need} ${gaps[0].skill}${gaps.length > 1 ? ` +${gaps.length - 1}` : ''}`, kind: 'locked', title: gaps.map((g) => `${g.need} ${g.skill} (you are ${g.have})`).join(', ') } : { text: 'Levels met', kind: 'ready' }] : []),
          ],
        }
      }),
    ]
  }),
)
// A region shows when what is typed is in its name or in the name of one of its tiers.
const regions = computed(() => {
  const term = search.value.trim().toLowerCase()
  if (!term) return DIARIES
  return DIARIES.filter((d) => d.name.toLowerCase().includes(term) || d.tiers.some((t) => t.name.toLowerCase().includes(term)))
})
// Picking a suggestion opens that region (on that tier) and brings it into view.
function pickDiary(item) {
  const region = DIARIES.find((d) => d.slug === item.value || d.tiers.some((t) => t.id === item.value))
  const tier = item.tier || region.tiers.find((t) => !tierDone(t.id, confirmations.value)) || region.tiers[3]
  local.value = { kind: 'diary', id: tier.id, at: Date.now() }
  track('tracker_search_pick', { kind: 'diary' })
}
function onFocused() {
  local.value = null
  emit('focused')
}

function clearAll() {
  if (!window.confirm('Clear all your diary answers?')) return
  setMany(Object.fromEntries(ALL_DIARY_TIERS.map((t) => [t.id, null])))
  track('diary_tracker_bulk', { done: false })
}
</script>
