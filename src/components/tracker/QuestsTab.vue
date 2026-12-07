<template>
  <div class="trk-quests">
    <!-- One row of controls that stays in view while the list scrolls -->
    <div class="tq-ctl">
      <div class="tq-ctl-top">
        <TrackerSearch v-model="search" :items="searchItems" placeholder="Search quests" aria-label="Search quests" @pick="pickQuest" />
        <label class="tq-sel">
          <span class="sr-only">Quest type</span>
          <select v-model="type" aria-label="Quest type">
            <option value="">All quests</option>
            <option v-for="(label, key) in QUEST_TYPES" :key="key" :value="key">{{ label }}</option>
          </select>
        </label>
        <label class="tq-sel">
          <span class="sr-only">Sort</span>
          <select v-model="sort" aria-label="Sort quests">
            <option value="az">A to Z</option>
            <option value="useful">Most useful</option>
            <option value="short">Shortest first</option>
          </select>
        </label>
      </div>
      <div class="tq-pills" role="group" aria-label="Show">
        <button v-for="t in statusTabs" :key="t.key" type="button" :class="{ on: status === t.key }" :aria-pressed="status === t.key" @click="status = t.key">{{ t.label }}<small>{{ t.count }}</small></button>
      </div>
    </div>

    <div class="tq-split">
      <div class="tq-main">
        <p v-if="!shown.length" class="acc-empty">No quests match. <button class="btn-text" type="button" @click="reset">Clear the filters</button></p>
        <ul v-else class="tq-list">
          <li v-for="r in visible" :id="`quest-${r.slug}`" :key="r.slug" class="tq-row" :class="{ done: r.done, on: selected === r.slug, flash: flashSlug === r.slug }">
            <label class="trk-check" :title="r.done ? 'Done. Click to undo' : 'Mark as done'">
              <input type="checkbox" :checked="r.done" :aria-label="`${r.name} done`" @change="toggle(r, $event.target.checked)" />
              <span class="trk-box" aria-hidden="true"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>
            </label>
            <button type="button" class="tq-open" :aria-label="`${r.name}: show details`" :aria-expanded="selected === r.slug" @click="select(r.slug)">
              <span class="tq-name"><b>{{ r.name }}</b><NewTag :id="r.slug" /></span>
              <span class="tq-meta">
                <span v-if="r.info?.difficulty">{{ r.info.difficulty }}</span>
                <span v-if="r.info?.length">{{ r.info.length }}</span>
                <span v-if="reward(r)">{{ reward(r) }}</span>
              </span>
              <span class="tq-state">
                <i v-if="r.done" class="trk-tag is-ready">Done</i>
                <i v-else-if="r.ready === 'ready'" class="trk-tag is-ready">Ready</i>
                <i v-else-if="r.ready === 'locked'" class="trk-tag is-locked" :title="r.lockText">Needs {{ r.lockShort }}</i>
                <i v-if="r.unlocks.length && !r.done" class="trk-tag is-unlock" :title="r.unlocks.map((u) => u.text).join(', ')">Opens {{ r.unlocks.length }}</i>
              </span>
              <svg class="tq-chev" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
            </button>
          </li>
        </ul>
        <div v-if="shown.length > visible.length" class="tq-more">
          <button class="btn btn-ghost" type="button" @click="limit += PAGE">Show {{ Math.min(PAGE, shown.length - visible.length) }} more<small>{{ shown.length - visible.length }} left</small></button>
        </div>
        <div class="trk-bulk">
          <button class="btn-text" type="button" :disabled="!shown.length || allShownDone" @click="markShown(true)">Mark the {{ shown.length }} shown as done</button>
          <button class="btn-text" type="button" :disabled="!shown.some((r) => r.done)" @click="markShown(false)">Clear the shown</button>
        </div>
      </div>

      <!-- A wide screen keeps the details beside the list -->
      <aside v-if="wide" class="tq-side" aria-label="Quest details">
        <QuestDetail v-if="current" :r="current" @toggle="(v) => toggle(current, v)" @route="route" />
        <div v-else class="tq-hint">
          <QuestScrollIcon :size="30" />
          <b>Pick a quest</b>
          <p>See what it needs, what it gives and what it opens up.</p>
        </div>
      </aside>
    </div>

    <!-- A phone shows them in a sheet over the list -->
    <Teleport v-if="!wide" to="body">
      <div v-if="current" class="modal-overlay tq-sheet" @pointerdown.self="selected = ''">
        <div class="modal-card tq-sheet-card" role="dialog" aria-modal="true" :aria-label="current.name">
          <div class="share-modal-header">
            <span class="tq-sheet-kicker">Quest</span>
            <button class="btn-text" type="button" aria-label="Close" @click="selected = ''">✕</button>
          </div>
          <QuestDetail :r="current" @toggle="(v) => toggle(current, v)" @route="route" />
        </div>
      </div>
    </Teleport>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { QUEST_TYPES } from '@/data/questList'
import { LENGTH_MINUTES } from '@/data/quests'
import { useRequirements } from '@/composables/useRequirements'
import { useAccountType } from '@/composables/useAccountType'
import { useQuestRows } from '@/composables/useQuestRows'
import { formatXp } from '@/utils/osrsSkills'
import { track } from '@/utils/analytics'
import TrackerSearch from '@/components/tracker/TrackerSearch.vue'
import QuestDetail from '@/components/tracker/QuestDetail.vue'
import QuestScrollIcon from '@/components/planner/QuestScrollIcon.vue'
import NewTag from '@/components/NewTag.vue'

const props = defineProps({ focus: { type: Object, default: null } })
const emit = defineEmits(['focused', 'route'])
const { setQuestDone, setMany } = useRequirements()
const { rows, levels } = useQuestRows()

const PAGE = 40
const search = ref('')
const status = ref('all')
// Free-to-play accounts start on the free quests; members see every quest. Changing membership (here or in the account settings) resets it.
const { members } = useAccountType()
const startType = () => (members.value ? '' : 'F')
const type = ref(startType())
watch(members, () => (type.value = startType()))
const sort = ref('az')
const selected = ref('')
const flashSlug = ref('')
const limit = ref(PAGE)

// Beside the list on a wide screen, in a sheet below that.
const wide = ref(true)
let query = null
const onQuery = () => (wide.value = query.matches)
onMounted(() => {
  if (typeof window === 'undefined' || !window.matchMedia) return
  query = window.matchMedia('(min-width: 960px)')
  onQuery()
  query.addEventListener('change', onQuery)
})
onBeforeUnmount(() => query?.removeEventListener('change', onQuery))

const current = computed(() => rows.value.find((r) => r.slug === selected.value) || null)

const statusTabs = computed(() => {
  const list = rows.value.filter((r) => !type.value || r.type === type.value)
  const tabs = [
    { key: 'all', label: 'All', count: list.length },
    { key: 'todo', label: 'To do', count: list.filter((r) => !r.done).length },
  ]
  if (levels.value) tabs.push({ key: 'ready', label: 'Ready now', count: list.filter((r) => !r.done && r.ready === 'ready').length })
  tabs.push({ key: 'done', label: 'Done', count: list.filter((r) => r.done).length })
  return tabs
})

// How useful a quest is for training: the methods it opens count most, then its XP.
const score = (r) => r.unlocks.length * 3 + Math.min(r.xp / 10000, 10)
const minutesOf = (r) => (r.info?.length ? LENGTH_MINUTES[r.info.length] : 9999)

const shown = computed(() => {
  const term = search.value.trim().toLowerCase()
  const list = rows.value.filter((r) => {
    if (type.value && r.type !== type.value) return false
    if (term && !r.name.toLowerCase().includes(term)) return false
    if (status.value === 'done' && !r.done) return false
    if (status.value === 'todo' && r.done) return false
    if (status.value === 'ready' && (r.done || r.ready !== 'ready')) return false
    return true
  })
  if (sort.value === 'useful') return [...list].sort((a, b) => score(b) - score(a) || a.name.localeCompare(b.name))
  if (sort.value === 'short') return [...list].sort((a, b) => minutesOf(a) - minutesOf(b) || a.name.localeCompare(b.name))
  return [...list].sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }))
})
const visible = computed(() => shown.value.slice(0, limit.value))
// A new search or filter starts again from the top of the list.
watch([search, status, type, sort], () => (limit.value = PAGE))
const allShownDone = computed(() => shown.value.every((r) => r.done))

// The biggest XP reward, as the one thing worth showing on the row.
const reward = (r) => {
  const top = r.info ? Object.entries(r.info.rewards).sort((a, b) => b[1] - a[1])[0] : null
  return top ? `${formatXp(top[1])} ${top[0]}` : ''
}

// What the search box suggests: every quest by name, with its type and difficulty, whether it is done, and (with a player) whether their levels are enough.
const searchItems = computed(() =>
  rows.value.map((r) => ({
    label: r.name,
    value: r.slug,
    sub: [QUEST_TYPES[r.type], r.info?.difficulty].filter(Boolean).join(' · '),
    badges: [
      r.done ? { text: '✓ Done', kind: 'done' } : { text: 'Not done', kind: 'todo' },
      ...(!r.done && r.ready === 'ready' ? [{ text: 'Levels met', kind: 'ready' }] : []),
      ...(!r.done && r.ready === 'locked' ? [{ text: `Needs ${r.lockShort}`, kind: 'locked', title: r.lockText }] : []),
    ],
  })),
)

// Shows a quest: clears what would hide it, loads far enough down the list, opens its details and brings it into view.
async function reveal(slug, { flash = false } = {}) {
  status.value = 'all'
  type.value = ''
  search.value = ''
  selected.value = slug
  await nextTick()
  const at = shown.value.findIndex((r) => r.slug === slug)
  if (at >= limit.value) limit.value = at + 1
  await nextTick()
  document.getElementById(`quest-${slug}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  if (flash) {
    flashSlug.value = slug
    setTimeout(() => (flashSlug.value = ''), 1600)
  }
}
function pickQuest(item) {
  reveal(item.value)
  track('tracker_search_pick', { kind: 'quest' })
}
function select(slug) {
  selected.value = selected.value === slug && wide.value ? '' : slug
}
// "Plan a route" in the details: the path lives on Next up, so go there.
function route() {
  selected.value = ''
  emit('route')
}
function reset() {
  search.value = ''
  status.value = 'all'
  type.value = startType()
}
function toggle(r, checked) {
  setQuestDone(r.name, checked)
  track('quest_tracker_toggled', { enabled: checked })
}
function markShown(done) {
  const patch = {}
  for (const r of shown.value) if (r.done !== done) patch[r.id] = done ? 'have' : null
  setMany(patch)
  track('quest_tracker_bulk', { done, count: shown.value.length })
}

// A suggestion's "Details" (or a link from the dashboard): open that quest and bring it into view.
watch(
  () => props.focus,
  async (f) => {
    if (!f || f.kind !== 'quest') return
    await reveal(f.id.replace(/^quest:/, ''), { flash: true })
    emit('focused')
  },
  { immediate: true },
)
</script>
