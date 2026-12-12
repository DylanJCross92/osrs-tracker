<template>
  <div class="trk-quests">
    <!-- The log's own summary: quest points and quests done, and what the colours of the names mean -->
    <header class="tq-log">
      <div class="tq-log-stats">
        <span class="tq-log-stat"><b>{{ points.have }}</b><i>/ {{ points.total }}</i><small>quest points</small></span>
        <span class="tq-log-stat"><b>{{ counts.done }}</b><i>/ {{ counts.total }}</i><small>quests done</small></span>
        <i class="qp-bar tq-log-bar" aria-hidden="true"><s :style="{ width: `${Math.round(counts.pct * 100)}%` }" /></i>
      </div>
      <ul class="tq-legend" aria-label="What the colours mean">
        <li class="is-done">Done</li>
        <li v-if="levels" class="is-ready">Ready to start</li>
        <li class="is-todo">{{ levels ? 'Not ready yet' : 'Not done' }}</li>
      </ul>
    </header>

    <!-- One row of controls that stays in view while the list scrolls -->
    <div class="tq-ctl">
      <div class="tq-ctl-top">
        <!-- Types straight into the list below: no suggestions, the list is the result. -->
        <div class="trk-search-wrap">
          <label class="trk-search">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
            <input v-model="search" type="search" placeholder="Search quests" aria-label="Search quests" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" data-1p-ignore data-lpignore="true" />
          </label>
        </div>
        <label class="tq-sel">
          <span class="sr-only">Sort</span>
          <select v-model="sort" aria-label="Sort quests">
            <option value="az">A to Z</option>
            <option value="useful">Most useful</option>
            <option value="short">Shortest first</option>
            <option value="long">Longest first</option>
            <option value="easy">Easiest first</option>
            <option value="hard">Hardest first</option>
            <option value="qp">Most quest points</option>
            <option value="xp">Most XP</option>
          </select>
        </label>
        <button type="button" class="tq-filter-btn" :class="{ on: filtersOpen || filterCount }" :aria-expanded="filtersOpen" aria-controls="tq-filters" @click="filtersOpen = !filtersOpen">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2M10 17h10" /><circle cx="16" cy="7" r="2" /><circle cx="8" cy="17" r="2" /></svg>
          Filters<small v-if="filterCount">{{ filterCount }}</small>
        </button>
      </div>
      <div class="tq-pills" role="group" aria-label="Show">
        <button v-for="t in statusTabs" :key="t.key" type="button" :class="{ on: status === t.key }" :aria-pressed="status === t.key" @click="status = t.key">{{ t.label }}<small>{{ t.count }}</small></button>
        <span class="tq-count" aria-live="polite">{{ shown.length }} {{ shown.length === 1 ? 'quest' : 'quests' }}</span>
      </div>
      <div v-if="filtersOpen" id="tq-filters" ref="filterBox" class="tq-filters" role="group" aria-label="Filter and group the quests">
        <label><span>Type</span>
          <select v-model="type"><option value="">All quests</option><option v-for="(label, key) in QUEST_TYPES" :key="key" :value="key">{{ label }}</option></select>
        </label>
        <label><span>Difficulty</span>
          <select v-model="difficulty"><option value="">Any</option><option v-for="d in DIFFICULTIES" :key="d" :value="d">{{ d }}</option></select>
        </label>
        <label><span>Length</span>
          <select v-model="length"><option value="">Any</option><option v-for="l in LENGTHS" :key="l" :value="l">{{ l }}</option></select>
        </label>
        <label><span>Gives XP in</span>
          <select v-model="skill"><option value="">Any skill</option><option v-for="k in rewardSkills" :key="k" :value="k">{{ k }}</option></select>
        </label>
        <label><span>Group by</span>
          <select v-model="groupBy"><option value="none">No groups (one list)</option><option value="type">Quest type</option><option value="difficulty">Difficulty</option><option value="status">Status</option></select>
        </label>
        <label class="tq-filters-check"><input v-model="opens" type="checkbox" /><span>Opens a training method</span></label>
        <div class="tq-filters-foot">
          <button class="btn-text" type="button" :disabled="!filterCount" @click="clearFilters">Clear filters</button>
          <button class="btn btn-ghost" type="button" @click="filtersOpen = false">Done</button>
        </div>
      </div>
    </div>

    <div class="tq-split">
      <div class="tq-main">
        <p v-if="!shown.length" class="acc-empty">No quests match. <button class="btn-text" type="button" @click="reset">Clear the filters</button></p>
        <template v-else>
        <section v-for="g in sections" :key="g.key" class="tq-sec">
          <h4 v-if="group !== 'none'" class="tq-sec-head">
            <button type="button" :aria-expanded="!collapsed.has(g.key)" @click="toggleSection(g.key)">
              <svg class="tq-chev" :class="{ open: !collapsed.has(g.key) }" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
              <span class="tq-sec-name">{{ g.label }}</span>
              <small>{{ g.note }}</small>
            </button>
          </h4>
          <ul v-if="!collapsed.has(g.key)" class="tq-list">
            <li v-for="r in g.rows" :id="`quest-${r.slug}`" :key="r.slug" class="tq-row" :class="[toneOf(r), { done: r.done, on: selected === r.slug, flash: flashSlug === r.slug }]">
              <label class="trk-check" :title="r.done ? 'Done. Click to undo' : 'Mark as done'">
                <input type="checkbox" :checked="r.done" :aria-label="`${r.name} done`" @change="toggle(r, $event.target.checked)" />
                <span class="trk-box" aria-hidden="true"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>
              </label>
              <button type="button" class="tq-open" :aria-label="`${r.name}: show details`" :aria-expanded="selected === r.slug" :aria-controls="`qd-${r.slug}`" @click="select(r.slug)">
                <span class="tq-name"><b>{{ r.name }}</b><NewTag :id="r.slug" /></span>
                <span class="tq-meta">
                  <span v-if="r.info?.difficulty" class="tq-diff"><i class="trk-dot" :class="`d-${r.info.difficulty.toLowerCase()}`" aria-hidden="true" />{{ r.info.difficulty }}</span>
                  <span v-if="r.info?.length">{{ r.info.length }}</span>
                  <span v-if="r.info?.qp">{{ r.info.qp }} QP</span>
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
              <!-- The details open in place, under the quest -->
              <div v-if="selected === r.slug" :id="`qd-${r.slug}`" class="tq-detail"><QuestDetail :r="r" inline /></div>
            </li>
          </ul>
        </section>
        </template>
        <div v-if="more > 0" class="tq-more">
          <button class="btn btn-ghost" type="button" @click="limit += PAGE">Show {{ Math.min(PAGE, more) }} more<small>{{ more }} left</small></button>
        </div>
        <div class="trk-bulk">
          <button class="btn-text" type="button" :disabled="!shown.length || allShownDone" @click="markShown(true)">Mark the {{ shown.length }} shown as done</button>
          <button class="btn-text" type="button" :disabled="!shown.some((r) => r.done)" @click="markShown(false)">Clear the shown</button>
        </div>
      </div>

    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { QUEST_TYPES } from '@/data/questList'
import { questStats } from '@/utils/questCounts'
import { questDonePatch, questPoints, questUndonePatch } from '@/utils/questProgress'
import { LENGTH_MINUTES } from '@/data/quests'
import { useRequirements } from '@/composables/useRequirements'
import { useAccountType } from '@/composables/useAccountType'
import { useQuestRows } from '@/composables/useQuestRows'
import { formatXp } from '@/utils/osrsSkills'
import { track } from '@/utils/analytics'
import QuestDetail from '@/components/tracker/QuestDetail.vue'
import NewTag from '@/components/NewTag.vue'

const props = defineProps({ focus: { type: Object, default: null } })
const emit = defineEmits(['focused'])
const { confirmations, setQuestDone, setMany } = useRequirements()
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
const difficulty = ref('')
const length = ref('')
const skill = ref('')
const opens = ref(false)
const groupBy = ref('none')
const filtersOpen = ref(false)
const filterBox = ref(null)
const collapsed = ref(new Set())
const selected = ref('')
const flashSlug = ref('')
const limit = ref(PAGE)

const DIFFICULTIES = ['Novice', 'Intermediate', 'Experienced', 'Master', 'Grandmaster', 'Special']
const LENGTHS = Object.keys(LENGTH_MINUTES)
const GROUP_LABELS = { F: 'Free quests', M: "Members' quests", MQ: 'Miniquests' }
// The quests with a reward worth filtering on, as the skills they give XP in.
const rewardSkills = computed(() => [...new Set(rows.value.flatMap((r) => (r.info ? Object.keys(r.info.rewards) : [])))].sort())
// What the log's header shows: quests done and quest points earned.
const counts = computed(() => questStats(confirmations.value))
const points = computed(() => questPoints(confirmations.value))
// The colour of a quest's name, as in the game's own log: green when done, yellow when it can be started, red when it cannot be yet (or, with no player, is not done).
const toneOf = (r) => (r.done ? 'is-done' : r.ready === 'ready' ? 'is-ready' : 'is-todo')

// The filter panel closes on a press anywhere else, and on Escape.
const onDown = (e) => {
  if (filtersOpen.value && !e.target.closest?.('.tq-ctl')) filtersOpen.value = false
}
const onKey = (e) => {
  if (e.key === 'Escape') filtersOpen.value = false
}
onMounted(() => {
  document.addEventListener('pointerdown', onDown)
  document.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onDown)
  document.removeEventListener('keydown', onKey)
})

const statusTabs = computed(() => {
  const list = rows.value.filter((r) => !type.value || r.type === type.value)
  const tabs = [
    { key: 'all', label: 'All', count: list.length },
    { key: 'todo', label: 'To do', count: list.filter((r) => !r.done).length },
  ]
  if (levels.value) tabs.push({ key: 'ready', label: 'Ready now', count: list.filter((r) => !r.done && r.ready === 'ready').length }, { key: 'locked', label: 'Not ready', count: list.filter((r) => !r.done && r.ready === 'locked').length })
  tabs.push({ key: 'done', label: 'Done', count: list.filter((r) => r.done).length })
  return tabs
})

// How useful a quest is for training: the methods it opens count most, then its XP.
const score = (r) => r.unlocks.length * 3 + Math.min(r.xp / 10000, 10)
const minutesOf = (r) => (r.info?.length ? LENGTH_MINUTES[r.info.length] : 9999)
const diffOf = (r) => {
  const at = DIFFICULTIES.indexOf(r.info?.difficulty)
  return at < 0 ? 99 : at
}
const byName = (a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' })

const shown = computed(() => {
  const term = search.value.trim().toLowerCase()
  const list = rows.value.filter((r) => {
    if (type.value && r.type !== type.value) return false
    if (term && !r.name.toLowerCase().includes(term)) return false
    if (status.value === 'done' && !r.done) return false
    if (status.value === 'todo' && r.done) return false
    if (status.value === 'ready' && (r.done || r.ready !== 'ready')) return false
    if (status.value === 'locked' && (r.done || r.ready !== 'locked')) return false
    if (difficulty.value && r.info?.difficulty !== difficulty.value) return false
    if (length.value && r.info?.length !== length.value) return false
    if (skill.value && !r.info?.rewards[skill.value]) return false
    if (opens.value && !r.unlocks.length) return false
    return true
  })
  const order = {
    useful: (x, y) => score(y) - score(x),
    short: (x, y) => minutesOf(x) - minutesOf(y),
    long: (x, y) => (minutesOf(y) === 9999 ? -1 : minutesOf(x) === 9999 ? 1 : minutesOf(y) - minutesOf(x)),
    easy: (x, y) => diffOf(x) - diffOf(y),
    hard: (x, y) => (diffOf(y) === 99 ? -1 : diffOf(x) === 99 ? 1 : diffOf(y) - diffOf(x)),
    qp: (x, y) => (y.info?.qp || 0) - (x.info?.qp || 0),
    xp: (x, y) => y.xp - x.xp,
  }[sort.value]
  return [...list].sort((x, y) => (order ? order(x, y) : 0) || byName(x, y))
})

// The log is in sections (free, members', miniquests by default), each of which can be folded away.
const keyOf = (r) => {
  if (group.value === 'type') return r.type
  if (group.value === 'difficulty') return r.info?.difficulty || 'Other'
  if (group.value === 'status') return r.done ? 'done' : r.ready === 'ready' ? 'ready' : 'todo'
  return 'all'
}
const group = groupBy
const STATUS_LABELS = computed(() => ({ ready: 'Ready to start', todo: levels.value ? 'Not ready yet' : 'Not done', done: 'Done' }))
const groupOrder = computed(() => {
  if (group.value === 'type') return ['F', 'M', 'MQ']
  if (group.value === 'difficulty') return sort.value === 'hard' ? [...DIFFICULTIES].reverse().concat('Other') : [...DIFFICULTIES, 'Other']
  if (group.value === 'status') return ['ready', 'todo', 'done']
  return ['all']
})
const labelOf = (key) => (group.value === 'type' ? GROUP_LABELS[key] : group.value === 'status' ? STATUS_LABELS.value[key] : group.value === 'difficulty' ? (key === 'Other' ? 'Other' : key) : '')
const allSections = computed(() => {
  const by = new Map()
  for (const r of shown.value) {
    const k = keyOf(r)
    if (!by.has(k)) by.set(k, [])
    by.get(k).push(r)
  }
  return groupOrder.value
    .filter((k) => by.has(k))
    .map((k) => {
      const list = by.get(k)
      const done = list.filter((r) => r.done).length
      return { key: k, label: labelOf(k), all: list, note: group.value === 'status' ? `${list.length}` : `${done} of ${list.length} done` }
    })
})
// What is on screen: the rows of the sections that are open, a page at a time.
const sections = computed(() => {
  let budget = limit.value
  return allSections.value.map((g) => {
    const rows = collapsed.value.has(g.key) ? [] : g.all.slice(0, budget)
    budget -= rows.length
    return { ...g, rows }
  })
})
const openTotal = computed(() => allSections.value.reduce((n, g) => n + (collapsed.value.has(g.key) ? 0 : g.all.length), 0))
const more = computed(() => openTotal.value - sections.value.reduce((n, g) => n + g.rows.length, 0))
function toggleSection(key) {
  const next = new Set(collapsed.value)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  collapsed.value = next
}
const filterCount = computed(() => [type.value, difficulty.value, length.value, skill.value, opens.value].filter(Boolean).length)
function clearFilters() {
  type.value = ''
  difficulty.value = ''
  length.value = ''
  skill.value = ''
  opens.value = false
}
// A new search or filter starts again from the top of the list.
watch([search, status, type, sort, difficulty, length, skill, opens, groupBy], () => (limit.value = PAGE))
watch(group, () => (collapsed.value = new Set()))
const allShownDone = computed(() => shown.value.every((r) => r.done))

// The biggest XP reward, as the one thing worth showing on the row.
const reward = (r) => {
  const top = r.info ? Object.entries(r.info.rewards).sort((a, b) => b[1] - a[1])[0] : null
  return top ? `${formatXp(top[1])} ${top[0]}` : ''
}

// Shows a quest: clears what would hide it, loads far enough down the list, opens its details and brings it into view.
async function reveal(slug, { flash = false } = {}) {
  status.value = 'all'
  clearFilters()
  search.value = ''
  selected.value = slug
  await nextTick()
  // Open the section it is in, and load far enough down for it to be there.
  const row = shown.value.find((r) => r.slug === slug)
  if (row && collapsed.value.has(keyOf(row))) toggleSection(keyOf(row))
  let before = 0
  for (const g of allSections.value) {
    const at = g.all.findIndex((r) => r.slug === slug)
    if (at >= 0) {
      before += at + 1
      break
    }
    before += collapsed.value.has(g.key) ? 0 : g.all.length
  }
  if (before > limit.value) limit.value = before
  await nextTick()
  document.getElementById(`quest-${slug}`)?.scrollIntoView({ block: 'center', behavior: 'smooth' })
  if (flash) {
    flashSlug.value = slug
    setTimeout(() => (flashSlug.value = ''), 1600)
  }
}
function select(slug) {
  selected.value = selected.value === slug ? '' : slug
}
function reset() {
  search.value = ''
  status.value = 'all'
  clearFilters()
  type.value = startType()
}
function toggle(r, checked) {
  setQuestDone(r.name, checked)
  track('quest_tracker_toggled', { enabled: checked })
}
function markShown(done) {
  // Each quest brings the ones around it along: what it needs when marked done, what needs it when cleared.
  const patch = {}
  for (const r of shown.value) if (r.done !== done) Object.assign(patch, done ? questDonePatch(r.name).patch : questUndonePatch(r.name).patch)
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
