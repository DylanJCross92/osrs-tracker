<template>
  <section class="po" aria-labelledby="po-h">
    <header class="pgh">
      <div class="pgh-title">
        <h1 id="po-h">My plan</h1>
        <p class="pgh-sub">Your training plans and the items you are chasing.</p>
      </div>
      <PlansPlayerFilter :model-value="filter" :players="players" :viewer="viewer" @update:model-value="(v) => emit('update:filter', v)" />
    </header>

    <h2 class="sec-title po-plans-h">Training plans <span v-if="plans.length">({{ plans.length }})</span></h2>
    <template v-for="sec in sections" :key="sec.id">
    <header v-if="sec.id === 'done'" class="po-hist-head">
      <h2 class="sec-title">Completed <span>{{ sec.rows.length }}</span></h2>
      <p>Plans you have finished. They stay here to look back on, to duplicate or to delete.</p>
    </header>
    <ul class="po-grid" :class="{ 'po-grid-done': sec.id === 'done' }">
      <li v-if="sec.id === 'active'" class="po-new">
        <RouterLink class="po-new-link" :to="{ name: 'plannerNew' }">
          <span class="po-new-plus" aria-hidden="true"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14" /></svg></span>
          <b>New plan</b>
          <small>A skill, a quest, an item or a personalized plan</small>
        </RouterLink>
      </li>
      <li v-for="p in sec.rows" :key="p.id" class="po-card" :class="{ 'is-done': sec.id === 'done' }">
        <RouterLink class="po-main" :to="{ name: 'plannerPlan', params: { id: p.id } }" :aria-label="`Open ${p.name}`">
          <span class="po-head">
          <!-- A finished plan wears a medal -->
          <span v-if="sec.id === 'done'" class="po-medal" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M8 4h8v5a4 4 0 0 1-8 0V4z" /><path d="M8 6H5v1a3 3 0 0 0 3 3M16 6h3v1a3 3 0 0 1-3 3" /><path d="M12 13v4M9 20h6M10 17h4" /></svg>
          </span>
          <span class="po-title">
            <b>{{ p.name }}<span v-if="sec.id !== 'done' && onProfile.isOn(p.id)" class="po-onprofile" title="This plan is the goal on your profile">On profile</span></b>
            <span class="po-sub">
              <small>{{ p.sub }}</small>
              <span class="po-icons" aria-hidden="true">
                <img v-for="s in p.icons" :key="s" :src="skillIconSrc(s)" alt="" width="20" height="20" />
                <em v-if="p.more">+{{ p.more }}</em>
              </span>
              <span v-if="sec.id === 'done' && onProfile.isOn(p.id)" class="po-onprofile" title="This plan is the goal on your profile">On profile</span>
            </span>
          </span>
          </span>
          <!-- Finished: when, and how it went against the plan -->
          <template v-if="sec.id === 'done'">
            <span class="po-achieved">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
              <span>{{ progress[p.id]?.completedAt ? `Completed ${fmtDate(progress[p.id].completedAt)}` : 'Completed' }}</span>
              <em v-if="aheadDays(p) >= 1" class="po-ahead">{{ aheadDays(p) }} {{ aheadDays(p) === 1 ? 'day' : 'days' }} ahead of plan</em>
            </span>
            <dl class="po-stats po-won">
              <div v-if="tookDays(p) != null"><dt>Took</dt><dd>{{ tookDays(p) < 1 ? 'Same day' : `${tookDays(p).toLocaleString('en-US')} ${tookDays(p) === 1 ? 'day' : 'days'}` }}</dd></div>
              <div><dt>Training</dt><dd>{{ formatHours(p.summary.totalHours) }}</dd></div>
              <div v-if="p.summary.netGp != null" class="gp-figure"><dt>{{ p.summary.netGp >= 0 ? 'Profit' : 'GP cost' }}</dt><dd :class="p.summary.netGp >= 0 ? 'planner-gain' : 'planner-cost'">{{ formatGp(p.summary.netGp) }}</dd></div>
            </dl>
          </template>
          <template v-else>
          <span v-if="progress[p.id]" class="po-prog" :class="{ done: progress[p.id].pct >= 1 }">
            <span class="po-prog-top"><span class="po-prog-label">{{ progress[p.id].pct >= 1 ? (progress[p.id].completedAt ? `Completed ${fmtDate(progress[p.id].completedAt)}` : 'Completed') : `${progress[p.id].done} of ${progress[p.id].total} done` }}</span><span v-if="progress[p.id].badge" class="dash-badge po-badge" :class="`is-${progress[p.id].badge.kind}`">{{ progress[p.id].badge.text }}</span><b>{{ pctText(progress[p.id].pct) }}</b></span>
            <span class="po-bar" role="progressbar" :aria-valuenow="Math.round(progress[p.id].pct * 100)" aria-valuemin="0" aria-valuemax="100" :aria-label="`${p.name} progress`"><i :style="{ width: progress[p.id].pct * 100 + '%' }" /></span>
          </span>
          <span v-else class="po-prog po-prog-none"><small>{{ progressLoading && p.hasPlayer ? 'Checking progress…' : p.hasPlayer ? 'This player is not tracked yet' : 'No player linked, so progress is not tracked' }}</small></span>
          <dl class="po-stats">
            <div><dt>Time</dt><dd>{{ formatHours(p.summary.totalHours) }}<small v-if="progress[p.id] && progress[p.id].start !== 'not-started'" class="po-left">{{ progress[p.id].hoursLeft > 0 ? `${formatHours(progress[p.id].hoursLeft)} left` : 'Nothing left' }}</small></dd></div>
            <div><dt>At {{ p.hours }} h/day</dt><dd>{{ p.summary.days == null ? '-' : formatDays(p.summary.days) }}<small v-if="progress[p.id] && progress[p.id].start !== 'not-started' && progress[p.id].daysLeft != null" class="po-left">{{ progress[p.id].hoursLeft > 0 ? `${progress[p.id].daysLeft.toLocaleString('en-US')} ${progress[p.id].daysLeft === 1 ? 'day' : 'days'} left` : 'Nothing left' }}</small></dd></div>
            <div v-if="p.summary.netGp != null" class="gp-figure"><dt>{{ p.summary.netGp >= 0 ? 'Profit' : 'GP cost' }}</dt><dd :class="p.summary.netGp >= 0 ? 'planner-gain' : 'planner-cost'">{{ formatGp(p.summary.netGp) }}</dd></div>
          </dl>
          </template>
        </RouterLink>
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
        <div v-if="sec.id !== 'done'" class="po-foot"><small>Updated {{ p.updated }}</small></div>
      </li>
    </ul>
    </template>

    <ItemGoalsSection />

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
import ItemGoalsSection from '@/components/itemgoals/ItemGoalsSection.vue'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { skillIconSrc } from '@/utils/osrsSkills'
import { formatDays, formatGp, formatHours } from '@/utils/planner'
import { summarizePlan } from '@/utils/plannerTools'
import PlansPlayerFilter from '@/components/planner/PlansPlayerFilter.vue'
import { useProfilePlansFor } from '@/composables/useProfilePlan'

// Every saved plan as a card, each linking to the plan's own address.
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

const MAX_ICONS = 5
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
// How many days a finished plan took, from the day it was made to the day it was completed (null when either is unknown), and how many days
// sooner than the plan said it would take at its hours a day.
const tookDays = (r) => {
  const done = Date.parse(props.progress[r.id]?.completedAt || '')
  const made = Date.parse(r.created || '')
  return done && made ? Math.max(0, Math.round((done - made) / 86_400_000)) : null
}
const aheadDays = (r) => {
  const took = tookDays(r)
  const planned = r.summary?.days
  return took != null && planned != null ? Math.round(planned - took) : 0
}
// A plan whose every skill has reached its goal moves out of the way into the history below the active ones (nothing is deleted); raising a goal brings it back.
const isDone = (id) => (props.progress[id]?.pct ?? 0) >= 1
const whenDone = (r) => Date.parse(props.progress[r.id]?.completedAt || '') || 0
const sections = computed(() => {
  const active = rows.value.filter((r) => !isDone(r.id))
  const done = rows.value.filter((r) => isDone(r.id)).sort((a, b) => whenDone(b) - whenDone(a))
  return [{ id: 'active', rows: active }, ...(done.length ? [{ id: 'done', rows: done }] : [])]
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
      sub: [p.player?.rsn, `${goals.length} skill${goals.length === 1 ? '' : 's'}`].filter(Boolean).join(' · '),
      icons: skills.slice(0, MAX_ICONS),
      more: Math.max(skills.length - MAX_ICONS, 0),
      hours: p.hoursPerDay,
      summary: props.summaries[p.id] || summarizePlan(p),
      updated: fmtDate(p.updatedAt),
    }
  }),
)
</script>
