<template>
  <section class="mp" aria-labelledby="po-h">
    <header class="mp-head">
      <div>
        <h1 id="po-h">My plan</h1>
        <p>Your training plans and item goals.</p>
      </div>
      <PlansPlayerFilter :model-value="filter" :players="players" :viewer="viewer" @update:model-value="(v) => emit('update:filter', v)" />
    </header>

    <div class="mp-main">
      <template v-for="sec in sections" :key="sec.id">
        <h2 class="sec-title" :class="{ 'mp-next': sec.id !== 'active' }">{{ sec.title }} <span v-if="sec.count">({{ sec.count }})</span></h2>
        <ul class="mp-grid">
          <li v-for="p in sec.rows" :key="p.id" class="mc" :class="{ 'is-done': sec.id === 'done' }">
            <div class="mc-top">
              <!-- How far along it is, or a medal once it is finished -->
              <span v-if="sec.id === 'done'" class="mc-ring" style="--p: 100" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4h8v5a4 4 0 0 1-8 0V4z" /><path d="M8 6H5v1a3 3 0 0 0 3 3M16 6h3v1a3 3 0 0 1-3 3" /><path d="M12 13v4M9 20h6M10 17h4" /></svg>
              </span>
              <span v-else class="mc-ring" :style="{ '--p': progress[p.id] ? progress[p.id].pct * 100 : 0 }" role="progressbar" :aria-valuenow="progress[p.id] ? Math.round(progress[p.id].pct * 100) : 0" aria-valuemin="0" aria-valuemax="100" :aria-label="`${p.name} progress`">
                <b>{{ progress[p.id] ? pctText(progress[p.id].pct) : '–' }}</b>
              </span>
              <div class="mc-title">
                <h3><RouterLink class="mc-open" :to="{ name: 'plannerPlan', params: { id: p.id } }">{{ p.name }}</RouterLink></h3>
                <p>{{ p.sub }}<template v-if="sec.id !== 'done' && progress[p.id]"> · {{ progress[p.id].done }} of {{ progress[p.id].total }} done</template></p>
              </div>
              <div class="po-menu" :class="{ open: menuFor === p.id }">
                <button class="po-dots" type="button" aria-haspopup="menu" :aria-expanded="menuFor === p.id" :aria-label="`Options for ${p.name}`" @click.stop="toggleMenu(p.id)">
                  <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><circle cx="12" cy="5" r="1.9" /><circle cx="12" cy="12" r="1.9" /><circle cx="12" cy="19" r="1.9" /></svg>
                </button>
                <div v-if="menuFor === p.id" class="po-menu-list" role="menu" :aria-label="`Options for ${p.name}`" @click.stop>
                  <RouterLink class="po-item" role="menuitem" :to="{ name: 'plannerEdit', params: { id: p.id } }">Edit</RouterLink>
                  <template v-if="progress[p.id]">
                    <button v-if="progress[p.id].start === 'not-started'" class="po-item" role="menuitem" type="button" @click="setStart(p.id, 'now')">Start now</button>
                    <button v-else class="po-item" role="menuitem" type="button" @click="setStart(p.id, 'hold')">Mark as not started</button>
                    <button v-if="progress[p.id].startManual" class="po-item" role="menuitem" type="button" @click="setStart(p.id, 'auto')">Start automatically</button>
                  </template>
                  <button class="po-item" role="menuitem" type="button" @click="duplicate(p.id)">Duplicate</button>
                  <button v-if="onProfile.available(p.id)" class="po-item" role="menuitem" type="button" :disabled="onProfile.busy.value" @click="profileToggle(p.id)">{{ onProfile.isOn(p.id) ? 'Hide from profile' : 'Show on profile' }}</button>
                  <button class="po-item po-item-danger" role="menuitem" type="button" @click="askDelete(p)">Delete</button>
                </div>
              </div>
            </div>

            <span class="mc-icons" aria-hidden="true">
              <img v-for="s in p.icons" :key="s" :src="skillIconSrc(s)" alt="" width="20" height="20" />
              <em v-if="p.more">+{{ p.more }}</em>
            </span>

            <div class="mc-figs">
              <p>
                <b>{{ sec.id === 'done' ? tookText(p) : timeText(p) }}</b>
                <small>{{ sec.id === 'done' ? `${formatHours(p.summary.totalHours)} of training` : daysText(p) }}</small>
              </p>
              <p v-if="p.summary.netGp != null" class="mc-gp">
                <b :class="p.summary.netGp >= 0 ? 'profit' : 'cost'">{{ formatGp(p.summary.netGp) }}</b>
                <small>{{ p.summary.netGp >= 0 ? 'Profit' : 'GP cost' }}</small>
              </p>
            </div>

            <div class="mc-foot">
              <template v-if="sec.id === 'done'">
                <span class="mc-finished">{{ progress[p.id]?.completedAt ? `Completed ${fmtDate(progress[p.id].completedAt)}` : 'Completed' }}<template v-if="aheadDays(p) >= 1"> · {{ aheadDays(p) }} {{ aheadDays(p) === 1 ? 'day' : 'days' }} early</template></span>
              </template>
              <!-- (under "Upcoming" a plan does not also need to say it has not started) -->
              <span v-else-if="progress[p.id]?.badge && !(sec.id === 'upcoming' && progress[p.id].start === 'not-started')" class="dash-badge" :class="`is-${progress[p.id].badge.kind}`">{{ progress[p.id].badge.text }}</span>
              <span v-else-if="!progress[p.id]">{{ progressLoading && p.hasPlayer ? 'Checking progress…' : p.hasPlayer ? 'This player is not tracked yet' : 'No player linked, so progress is not tracked' }}</span>
              <span v-if="onProfile.isOn(p.id)" class="po-onprofile" title="This plan is the goal on your profile">On profile</span>
              <span v-if="sec.id !== 'done' && p.updated" class="mc-updated">Updated {{ p.updated }}</span>
            </div>
          </li>
          <!-- Item goals sit among the plans, in their own colour -->
          <ItemGoalCard v-for="r in sec.items" :key="r.item.id" :row="r" :levels="levels" :anchor="r.item.id === firstItem" :open="menuFor === `item-${r.item.id}`" @menu="toggleMenu(`item-${r.item.id}`)" @got="setGot(r.item.id, true)" @undo="setGot(r.item.id, false)" @remove="removeItem(r.item.id)" @kills="(v) => setKills(r.item.id, v)" :can-share="!!itemProfile" @hide="toggleHidden(r.item.id)" />
          <!-- Starting another one is the next card along -->
          <li v-if="sec.id === 'active'" class="mp-add">
            <RouterLink :to="{ name: 'plannerNew' }">
              <span class="mp-plus" aria-hidden="true">+</span>
              <b>New plan</b>
              <small>A skill, quest, item or ready-made plan</small>
            </RouterLink>
          </li>
        </ul>
      </template>
    </div>

    <ItemGoalsOptions />

    <!-- Deleting asks first, in a window -->
    <Teleport to="body">
      <div v-if="pending" class="modal-overlay" @click.self="pending = null">
        <div class="modal-card save-plan" role="alertdialog" aria-modal="true" aria-labelledby="po-del-h" aria-describedby="po-del-d">
          <div class="share-modal-header">
            <h2 id="po-del-h">Delete this plan?</h2>
            <button class="btn-text" type="button" aria-label="Close" @click="pending = null">✕</button>
          </div>
          <p id="po-del-d" class="save-plan-note"><b class="po-del-name">{{ pending.name }}</b> will be deleted. This cannot be undone, and its link will stop working.</p>
          <div class="save-plan-actions po-del-actions">
            <button ref="cancelBtn" class="btn btn-ghost" type="button" @click="pending = null">Keep plan</button>
            <button class="btn po-delete" type="button" @click="confirmDelete">Delete plan</button>
          </div>
        </div>
      </div>
    </Teleport>
  </section>
</template>

<script setup>
import '@/assets/css/plan-mine.css'
import '@/assets/css/item-goals.css'
import ItemGoalCard from '@/components/itemgoals/ItemGoalCard.vue'
import ItemGoalsOptions from '@/components/itemgoals/ItemGoalsOptions.vue'
import { useMyItemGoals } from '@/composables/useMyItemGoals'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { skillIconSrc } from '@/utils/osrsSkills'
import { formatDays, formatGp, formatHours } from '@/utils/planner'
import { summarizePlan } from '@/utils/plannerTools'
import PlansPlayerFilter from '@/components/planner/PlansPlayerFilter.vue'
import { useProfilePlansFor } from '@/composables/useProfilePlan'

// Every saved plan as a card, each linking to the plan's own address, and every item goal as a card beside them: active, upcoming and completed.
const props = defineProps({
  plans: { type: Array, required: true },
  // { [planId]: { pct (0 to 1), done, total } } for the plans whose player is tracked.
  progress: { type: Object, default: () => ({}) },
  progressLoading: { type: Boolean, default: false },
  // { [planId]: totals } worked out the way the plan page does (methods the player cannot use are skipped); a card without one works out its own.
  summaries: { type: Object, default: () => ({}) },
  // The players that have plans (for the dropdown), whose are listed ('' for the selected profile's), and the selected profile.
  players: { type: Array, default: () => [] },
  filter: { type: String, default: '' },
  viewer: { type: String, default: '' },
})
const emit = defineEmits(['duplicate', 'delete', 'start', 'update:filter'])

// Which plan is the goal on your profile, and showing or removing one from the card's menu.
const onProfile = useProfilePlansFor(computed(() => props.plans))
function profileToggle(id) {
  menuFor.value = ''
  onProfile.toggle(id)
}

const { rows: itemRows, levels, profile: itemProfile, remove: removeItem, setGot, setKills, toggleHidden } = useMyItemGoals()
// The item card that "#items" scrolls to.
const firstItem = computed(() => sections.value.flatMap((s) => s.items)[0]?.item.id)

const MAX_ICONS = 8
// The three-dot menu that is open (a plan id), closed by a click anywhere else or Escape.
const menuFor = ref('')
function toggleMenu(id) {
  menuFor.value = menuFor.value === id ? '' : id
}
// Starting a plan (or holding it back) from the card's menu: see utils/planStart.js. 'now', 'hold' (not started yet) or 'auto' (starts by itself on the first XP).
function setStart(id, mode) {
  menuFor.value = ''
  emit('start', id, mode)
}
function duplicate(id) {
  menuFor.value = ''
  emit('duplicate', id)
}
// The plan waiting for a yes or a no.
const pending = ref(null)
const cancelBtn = ref(null)
function askDelete(p) {
  menuFor.value = ''
  pending.value = { id: p.id, name: p.name }
}
function confirmDelete() {
  const id = pending.value?.id
  pending.value = null
  if (id) emit('delete', id)
}
// The safe choice has focus, and Escape closes the window.
watch(pending, async (p) => {
  if (!p) return
  await nextTick()
  cancelBtn.value?.focus()
})
const onKey = (e) => {
  if (e.key !== 'Escape') return
  if (pending.value) pending.value = null
  else menuFor.value = ''
}
const onDoc = () => (menuFor.value = '')
onMounted(() => {
  document.addEventListener('keydown', onKey)
  document.addEventListener('click', onDoc)
})
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey)
  document.removeEventListener('click', onDoc)
})
// 0 to 1 as a percentage; a few percent keep a decimal so early progress is visible.
const pctText = (v) => {
  const p = v * 100
  return `${p > 0 && p < 10 ? p.toFixed(1) : Math.floor(p)}%`
}
const fmtDate = (iso) => {
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}
// How many days a finished plan took, from its start to the day it was completed (null when either is unknown), and how many days
// sooner than the plan said it would take at its hours a day.
const tookDays = (r) => {
  const done = Date.parse(props.progress[r.id]?.completedAt || '')
  // From the day the person said it started (a start date set in Plan settings), otherwise from the day it was made.
  const made = Date.parse(props.progress[r.id]?.startedAt || r.created || '')
  return done && made ? Math.max(0, Math.round((done - made) / 86_400_000)) : null
}
const tookText = (r) => {
  const took = tookDays(r)
  if (took == null) return 'Done'
  return took < 1 ? 'Same day' : `Took ${took.toLocaleString('en-US')} ${took === 1 ? 'day' : 'days'}`
}
// What is left once a plan is under way, and the whole of it before that.
const underWay = (r) => !!props.progress[r.id] && props.progress[r.id].start !== 'not-started'
const timeText = (r) => {
  if (!underWay(r)) return formatHours(r.summary.totalHours)
  const left = props.progress[r.id].hoursLeft
  return left > 0 ? `${formatHours(left)} left` : 'Nothing left'
}
const daysText = (r) => {
  if (underWay(r) && !(props.progress[r.id].hoursLeft > 0)) return ''
  const days = underWay(r) ? props.progress[r.id].daysLeft : r.summary.days
  if (days == null) return ''
  const words = underWay(r) ? `${days.toLocaleString('en-US')} ${days === 1 ? 'day' : 'days'}` : formatDays(days)
  return `${words} at ${r.hours} h/day`
}
const aheadDays = (r) => {
  const took = tookDays(r)
  const planned = r.summary?.days
  return took != null && planned != null ? Math.round(planned - took) : 0
}
// A plan whose every skill has reached its goal moves out of the way into the history below the active ones (nothing is deleted); raising a goal brings it back.
const isDone = (id) => (props.progress[id]?.pct ?? 0) >= 1
const whenDone = (r) => Date.parse(props.progress[r.id]?.completedAt || '') || 0
// Plans run from the furthest along to the least; one whose progress is not known goes last.
const pctOf = (r) => props.progress[r.id]?.pct ?? -1
// Not started: nothing gained in its skills yet, or held back from the card's menu. A plan whose player is not tracked counts as upcoming unless it
// was started by hand; while the players are still being looked up it is left with the active ones, where most end up.
const isUpcoming = (r) => {
  const known = props.progress[r.id]
  if (known) return known.start === 'not-started'
  if (r.held) return true
  return !r.startedAt && !(props.progressLoading && r.hasPlayer)
}
const sections = computed(() => {
  const done = rows.value.filter((r) => isDone(r.id)).sort((a, b) => whenDone(b) - whenDone(a))
  const open = rows.value.filter((r) => !isDone(r.id)).sort((a, b) => pctOf(b) - pctOf(a))
  // An item still being gone after is active; one got is completed.
  return [
    { id: 'active', title: 'Active Plans', rows: open.filter((r) => !isUpcoming(r)), items: itemRows.value.filter((r) => !r.got) },
    { id: 'upcoming', title: 'Upcoming Plans', rows: open.filter(isUpcoming), items: [] },
    { id: 'done', title: 'Completed Plans', rows: done, items: itemRows.value.filter((r) => r.got) },
  ]
    .map((sec) => ({ ...sec, count: sec.rows.length + sec.items.length }))
    .filter((sec) => sec.id === 'active' || sec.count)
})
const rows = computed(() =>
  props.plans.map((p) => {
    const goals = p.goals || []
    const skills = goals.map((g) => g.skill)
    return {
      id: p.id,
      name: p.name,
      created: p.createdAt,
      hasPlayer: !!p.player?.rsn,
      startedAt: p.startedAt,
      held: p.startHold === true,
      // (whose it is only needs saying when there is more than one player to be)
      sub: [props.players.length > 1 ? p.player?.rsn : '', `${goals.length} skill${goals.length === 1 ? '' : 's'}`].filter(Boolean).join(' · '),
      icons: skills.slice(0, MAX_ICONS),
      more: Math.max(skills.length - MAX_ICONS, 0),
      hours: p.hoursPerDay,
      summary: props.summaries[p.id] || summarizePlan(p),
      updated: fmtDate(p.updatedAt),
    }
  }),
)
</script>
