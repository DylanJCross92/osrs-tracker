<template>
  <section class="path" aria-labelledby="path-h">
    <header class="path-head-main">
      <div class="path-head-row">
        <h2 id="path-h" class="sec-title">Training path</h2>
        <div class="path-tools">
        <button v-if="canSuggest" class="btn-text path-smart" type="button" @click="openSuggestion">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" /><path d="M19 17l.7 1.8L21.5 19.5l-1.8.7L19 22l-.7-1.8-1.8-.7 1.8-.7z" /></svg>
          {{ fits ? 'Why this order?' : 'Smart order' }}
        </button>
        <button v-if="surprises.length > 1" class="btn-text path-surprise" type="button" :disabled="spinning" @click="surprise">
          <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3" /><circle cx="9" cy="9" r="1" fill="currentColor" /><circle cx="15" cy="15" r="1" fill="currentColor" /><circle cx="15" cy="9" r="1" fill="currentColor" /><circle cx="9" cy="15" r="1" fill="currentColor" /></svg>
          Surprise me
        </button>
        </div>
      </div>
      <!-- One skill picked at random from the ones with something left, and the step it is on: for when the order is not deciding for you -->
      <div v-if="spun" class="path-pick" role="status" aria-live="polite">
        <img :src="skillIconSrc(spun.skill)" alt="" width="28" height="28" />
        <span class="path-pick-text">
          <template v-if="spinning"><b>{{ spun.skill }}</b></template>
          <template v-else>
            <b>Try {{ spun.skill }} now</b>
            <small>Levels {{ spun.fromLevel }} to {{ spun.toLevel }}: {{ spun.method.name }}<template v-if="spun.hours"> · about {{ formatHours(spun.hours) }}</template></small>
          </template>
        </span>
        <span v-if="!spinning" class="path-pick-actions">
          <button class="btn-text" type="button" @click="showPicked">See its steps</button>
          <button class="btn-text" type="button" @click="surprise">Spin again</button>
          <button class="btn-text" type="button" aria-label="Close" @click="spun = null">✕</button>
        </span>
      </div>
      <p v-if="dragging" class="path-reorder-hint" role="status">Drop <b>{{ dragging }}</b> where it should be trained.</p>
      <p v-else>Your skills in the order the plan trains them, with every step.<template v-if="goals.length > 1">{{ fits ? ' Ordered to suit your levels.' : '' }}{{ ' ' }}Drag a skill, or use the arrow beside its Edit button (Train earlier / Train later), to change the order.</template></p>
    </header>

    <!-- Attack, Strength and Defence are raised together, not one skill after another -->
    <section v-if="melee" class="path-melee" aria-labelledby="path-melee-h">
      <button class="path-melee-bar" type="button" :aria-expanded="meleeOpen" aria-controls="path-melee-body" @click="meleeOpen = !meleeOpen">
        <span id="path-melee-h" class="path-melee-title">Train {{ meleeNames }} together</span>
        <span class="path-melee-sub">Not one skill after another: see which levels to train first</span>
        <svg class="pd-chev" :class="{ open: meleeOpen }" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </button>
      <div v-if="meleeOpen" id="path-melee-body" class="path-melee-body">
        <p>
          Keep these levels close until {{ melee.balancedTo }}, where the weapons worth having open up ({{ melee.balancedTo === 40 ? 'rune weapons need 40 Attack' : 'dragon weapons need 60 Attack' }}). After that, finish Strength first, then Attack<template v-if="meleeHasDefence">, then Defence, which can lag behind (bring more food)</template>.
          <template v-if="melee.hitpoints"> Hitpoints gets XP from every hit too.</template>
          Each skill keeps its own goal and its own time here, so this changes the order, not the total.
        </p>
        <ol class="path-melee-stages">
          <li v-for="(st, k) in melee.stages" :key="k"><b>{{ st.skill }}</b> <span>{{ st.from }} → {{ st.to }}</span></li>
        </ol>
      </div>
    </section>

    <ol class="path-list" :class="{ reordering: !!dragging }">
      <li
        v-for="(g, i) in goals"
        :id="`path-${g.skill.toLowerCase()}`"
        :key="g.skill"
        :ref="(el) => setItemRef(el, i)"
        class="path-card"
        :class="[`cat-${entries[i]?.category}`, { done: isDone(i), hl: highlight === g.skill, 'can-drag': canDrag(i), dragging: dragging === g.skill }]"
        :style="itemStyle(i)"
        @pointerdown="onDown($event, i)"
      >
        <header class="path-head">
          <span class="path-n" aria-hidden="true">{{ shownNumber(i) }}</span>
          <img :src="skillIconSrc(g.skill)" :alt="g.skill" width="30" height="30" />
          <span class="path-title">
            <RouterLink v-if="planId" class="path-name" :to="{ name: 'plannerSkill', params: { id: planId, skill: g.skill.toLowerCase() } }" :title="`Link to ${g.skill} in this plan`"><b>{{ g.skill }}</b></RouterLink>
            <b v-else class="path-name">{{ g.skill }}</b>
            <em>{{ levelAtXp(g.currentXp, true) }} → {{ levelAtXp(g.targetXp, true) }}</em>
            <span v-if="i === nextIndex && !dragging" class="path-next">Up next</span>
          </span>
          <span class="path-when">
            <template v-if="isDone(i)"><b class="path-ok">✓ Done</b></template>
            <template v-else>
              <b>{{ formatHours(plans[i].hours) }}</b>
              <small v-if="entries[i] && !entries[i].done">by {{ fmtShort(entries[i].endDate) }}</small>
            </template>
          </span>
          <!-- Edit is the main action; the arrow beside it opens the rest (share, delete) -->
          <div class="path-menu path-split" :class="{ open: menuFor === g.skill }">
            <!-- While this skill is being edited the same button cancels (the editor's own Save keeps the changes) -->
            <button v-if="editSkill !== g.skill" class="path-edit" type="button" :aria-label="`Edit ${g.skill}: levels, training methods and quests`" title="Change the levels, training methods and quests" @click.stop="editFromMenu(g.skill)">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" /></svg>
              Edit
            </button>
            <button v-else class="path-edit is-cancel" type="button" :aria-label="`Cancel editing ${g.skill}`" title="Close the editor and undo what you changed" @click.stop="emit('cancel')">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
              Cancel
            </button>
            <button class="path-edit-more" type="button" aria-haspopup="menu" :aria-expanded="menuFor === g.skill" :aria-label="`More options for ${g.skill}`" @click.stop="toggleMenu(g.skill)">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
            </button>
            <div v-if="menuFor === g.skill" class="po-menu-list" role="menu" :aria-label="`Options for ${g.skill}`" @click.stop>
              <button v-if="i > 0" class="po-item" role="menuitem" type="button" @click="moveFromMenu(i, i - 1)">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg>
                Train earlier
              </button>
              <button v-if="i < goals.length - 1" class="po-item" role="menuitem" type="button" @click="moveFromMenu(i, i + 1)">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6" /></svg>
                Train later
              </button>
              <button v-if="canShare(i)" class="po-item" role="menuitem" type="button" @click="shareFromMenu(i)">
                <ShareIcon name="share" />
                Share
              </button>
              <button class="po-item po-item-danger" role="menuitem" type="button" @click="removeFromMenu(i)">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 002 2h6a2 2 0 002-2l1-12M9 7V4h6v3" /></svg>
                Delete from plan
              </button>
            </div>
          </div>
        </header>

        <div v-if="progress?.per?.[i]" class="path-prog">
          <span class="path-prog-top">
            <span>{{ progress.per[i].done ? 'Complete' : `Level ${progress.per[i].liveLevel} of ${progress.per[i].targetLevel}` }}</span>
            <b>{{ pctText(progress.per[i].pct) }}</b>
          </span>
          <span class="path-bar" role="progressbar" :aria-valuenow="Math.round(progress.per[i].pct * 100)" aria-valuemin="0" aria-valuemax="100" :aria-label="`${g.skill} progress`"><i :style="{ width: progress.per[i].pct * 100 + '%' }" /></span>
        </div>

        <!-- Being edited: the editor takes the place of the route (the route is inside it, and changes as you edit) -->
        <slot v-if="editSkill === g.skill" name="editor" :goal="g" :index="i" />
        <template v-else-if="!isDone(i)">
          <PlannerRoute :segments="plans[i].segments" :quests="plans[i].questList" :quest-goal="{ quests: g.quests || [], currentXp: plans[i].currentXp, targetXp: plans[i].targetXp }" :skill="g.skill" :farm-runs="g.farmRuns || null" edit-runs @farm-runs="(v) => emit('patch', g.skill, { farmRuns: v })" @quests="(ids) => emit('patch', g.skill, { quests: ids })" @set="(r) => setStep(g, plans[i], r)" />
          <PlannerPathDetails :plan="plans[i]" :goal="g" @patch="(patch) => emit('patch', g.skill, patch)" />
        </template>
        <!-- A skill that is done: the steps it was trained with, from where it started, kept to look back on -->
        <template v-else-if="doneRoutes[i]?.segments?.length">
          <button class="btn-text path-done-toggle" type="button" :aria-expanded="isOpen(g.skill)" @click="toggleDone(g.skill)">
            {{ isOpen(g.skill) ? 'Hide the path you trained' : 'Show the path you trained' }}
            <svg class="pd-chev" :class="{ open: isOpen(g.skill) }" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
          </button>
          <PlannerRoute v-if="isOpen(g.skill)" :segments="doneRoutes[i].segments.map((seg) => ({ ...seg, done: true }))" :quests="[]" :skill="g.skill" />
        </template>
      </li>
    </ol>
    <button class="path-add" type="button" @click="$emit('add')">+ Add a skill</button>

    <ShareRouteModal
      v-if="sharing >= 0 && goals[sharing]"
      :skill="goals[sharing].skill"
      :start-level="levelAtXp(goals[sharing].currentXp, true)"
      :end-level="levelAtXp(goals[sharing].targetXp, true)"
      :segments="plans[sharing].segments"
      :hours="plans[sharing].hours"
      :net-gp="plans[sharing].netGp"
      :label="`${strategyOf(goals[sharing])} route`"
      @close="sharing = -1"
    />
    <SmartOrderModal v-if="suggestion" :suggestion="suggestion" :goals="goals" :has-player="hasPlayer" :player-label="playerLabel" @close="suggestionOpen = false" @apply="applySuggestion">
      <template #name-box><slot name="name-box" /></template>
    </SmartOrderModal>
  </section>
</template>

<script setup>
import { computed, inject, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import PlannerRoute from '@/components/planner/PlannerRoute.vue'
import PlannerPathDetails from '@/components/planner/PlannerPathDetails.vue'
import ShareIcon from '@/components/ShareIcon.vue'
import ShareRouteModal from '@/components/planner/ShareRouteModal.vue'
import SmartOrderModal from '@/components/planner/SmartOrderModal.vue'
import { smartOrder } from '@/utils/smartOrder'
import { pickSurprise, surpriseCandidates } from '@/utils/surprisePick'
import { plannerRequirementContext } from '@/composables/plannerRequirementContext'
import { routeFlag } from '@/utils/requirements'
import { MELEE, meleeOrder } from '@/utils/meleeOrder'
import { plannerAccountContext } from '@/composables/plannerAccountContext'
import { track } from '@/utils/analytics'
import { skillIconSrc } from '@/utils/osrsSkills'
import { formatHours, isAuto, levelAtXp, setOverrideRange, xpAtLevel } from '@/utils/planner'
import { STRATEGY_LABELS } from '@/utils/plannerTools'

// A read-only view of the plan: each skill in training order as a card with its route, nothing to type into.
const props = defineProps({
  goals: { type: Array, required: true },
  plans: { type: Array, required: true },
  entries: { type: Array, default: () => [] },
  progress: { type: Object, default: null },
  strategyLabel: { type: String, default: 'Fastest' },
  // The saved plan's id, so each skill can link to itself (/planner/<id>/<skill>). Empty for a plan that is not saved.
  planId: { type: String, default: '' },
  // The skill named in the address: scrolled to and outlined.
  highlight: { type: String, default: '' },
  // The skill whose editor is open.
  editSkill: { type: String, default: '' },
  // Whether the plan is worked out from a player's real stats (without one, every skill starts at level 1).
  hasPlayer: { type: Boolean, default: true },
  playerLabel: { type: String, default: '' },
  // For each goal, the route of the levels already trained (null when there is none): shown on a skill that is done.
  doneRoutes: { type: Array, default: () => [] },
})
const emit = defineEmits(['edit', 'cancel', 'add', 'reorder', 'remove', 'patch', 'reorder-all'])
// A step's method for a set of levels. A range that goes past the goal (a method of your own that needs a high level) raises the goal to its last level.
function setStep(g, plan, r) {
  const patch = { overrides: setOverrideRange(g.overrides, r.fromLevel, r.toLevel, r.methodId, r.custom) }
  if (r.toLevel > levelAtXp(plan.targetXp)) patch.targetXp = xpAtLevel(r.toLevel)
  emit('patch', g.skill, patch)
}

// --- Attack, Strength and Defence together (utils/meleeOrder.js) ---------------------------------------------------------------------
// Left out for what the account never trains (Defence for a 1 Defence pure, every combat skill for a skiller) and for goals already done.
const account = inject(plannerAccountContext, null)
const melee = computed(() => meleeOrder(props.goals.filter((_, i) => !isDone(i)), account?.value || {}))
const meleeNames = computed(() => {
  const names = [...new Set(melee.value?.stages.map((st) => st.skill))].sort((a, b) => MELEE.indexOf(a) - MELEE.indexOf(b))
  return names.length === 3 ? 'Attack, Strength and Defence' : names.sort().join(' and ')
})
const meleeHasDefence = computed(() => !!melee.value?.stages.some((st) => st.skill === 'Defence'))
const meleeOpen = ref(false)

// --- The suggested order (utils/smartOrder.js): a window with the reasons, and a button to use it --------------------------------------
const suggestionOpen = ref(false)
// Worked out again whenever the goals change, so the window updates when a name is added and the plan is rebuilt from the real levels.
const suggestion = computed(() => (suggestionOpen.value ? smartOrder(props.goals, props.plans) : null))
// Whether the plan is already in the suggested order, so the button can explain it instead of offering a change.
const fits = computed(() => canSuggest.value && !smartOrder(props.goals, props.plans).changed)
const canSuggest = computed(() => props.goals.length >= 2 && props.goals.filter((_, i) => !isDone(i)).length >= 2)
function openSuggestion() {
  suggestionOpen.value = true
  track('planner_smart_order_opened', { skills: props.goals.length, changed: !fits.value })
}
// Opened from outside too (the plan settings have a link to it).
defineExpose({ openSuggestion })
function applySuggestion(order) {
  suggestionOpen.value = false
  track('planner_smart_order_used', { skills: order.length })
  emit('reorder-all', order)
}

// --- Surprise me: one skill picked at random from the ones with something left, and the step it is on ---------------------------------
const reqCtx = inject(plannerRequirementContext, null)
// Skills the player could start today: a step with a requirement they are missing is left out.
const surprises = computed(() => surpriseCandidates(props.goals, props.plans, { isDone, blocked: (m) => routeFlag(m, reqCtx?.value)?.state === 'blocked' }))
const spun = ref(null)
const spinning = ref(false)
let spinTimer = null
// A short spin through the skills before it settles, unless the person has asked for less motion.
function surprise() {
  const list = surprises.value
  const choice = pickSurprise(list, spun.value?.skill || '')
  if (!choice || spinning.value) return
  track('planner_surprise_me', { skills: list.length })
  clearInterval(spinTimer)
  if (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) {
    spun.value = choice
    return
  }
  spinning.value = true
  let n = 0
  spinTimer = setInterval(() => {
    n += 1
    if (n >= 10) {
      clearInterval(spinTimer)
      spun.value = choice
      spinning.value = false
    } else spun.value = list[n % list.length]
  }, 90)
}
// Opens the picked skill's card, in view.
function showPicked() {
  const skill = spun.value?.skill
  if (skill) document.getElementById(`path-${skill.toLowerCase()}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

// Done when nothing is left to train. A goal whose XP all comes from quests still has those quests to do, so it is not done yet.
const isDone = (i) => (props.plans[i]?.remainingXp === 0 && !props.plans[i]?.questList?.length) || !!props.progress?.per?.[i]?.done
// A finished skill shows the path it was trained with, open; the person can fold it away.
const doneClosed = ref(new Set())
const isOpen = (skill) => !doneClosed.value.has(skill)
function toggleDone(skill) {
  const next = new Set(doneClosed.value)
  if (!next.delete(skill)) next.add(skill)
  doneClosed.value = next
}
// The first skill with something left to train.
const nextIndex = computed(() => props.goals.findIndex((_, i) => !isDone(i)))
const fmtShort = (d) => (d ? d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }) : '')
const pctText = (v) => {
  const p = v * 100
  return `${p > 0 && p < 10 ? p.toFixed(1) : Math.floor(p)}%`
}

// The strategy a skill's route is made with: its own when it has picked one (Low effort for this skill), else the plan's.
const strategyOf = (goal) => (goal && isAuto(goal.methodId) && STRATEGY_LABELS[goal.methodId]) || props.strategyLabel

// --- The menu on each card: Edit, Train earlier / later, Share and Delete from plan ------------------------------------------------------------------
// The skill whose menu is open, closed by a click anywhere else or Escape.
const menuFor = ref('')
const sharing = ref(-1)
const toggleMenu = (skill) => (menuFor.value = menuFor.value === skill ? '' : skill)
const canShare = (i) => !isDone(i) && !!props.plans[i]?.segments?.length
function editFromMenu(skill) {
  menuFor.value = ''
  emit('edit', skill)
}
// One place up or down the training order, for when dragging is awkward (a touch screen, a long plan) or not obvious.
function moveFromMenu(from, to) {
  menuFor.value = ''
  emit('reorder', from, to)
}
function removeFromMenu(i) {
  menuFor.value = ''
  emit('remove', props.goals[i].skill)
}
function shareFromMenu(i) {
  menuFor.value = ''
  sharing.value = i
}
const closeMenu = () => (menuFor.value = '')
const onMenuKey = (e) => e.key === 'Escape' && closeMenu()
onMounted(() => {
  document.addEventListener('click', closeMenu)
  document.addEventListener('keydown', onMenuKey)
})
onBeforeUnmount(() => {
  clearInterval(spinTimer)
  document.removeEventListener('click', closeMenu)
  document.removeEventListener('keydown', onMenuKey)
})

// --- Drag a skill card to change the order it is trained in --------------------------------------------------------------
// Press on the top of a card (its title row or progress bar, not a button or link) and drag. While you drag, every card folds down to its title
// row so the whole order is in view, the others slide aside to make room, and letting go drops the card there. A touch screen
// needs a short press first, so scrolling still works.
const GAP = 14
const dragging = ref('')
const drag = reactive({ from: -1, to: -1, dy: 0, h: 0 })
const items = []
const setItemRef = (el, i) => {
  if (el) items[i] = el
}
let st = null
let raf = 0
const canDrag = (i) => props.goals.length > 1 && props.editSkill !== props.goals[i]?.skill

function onDown(e, i) {
  if (st || (e.pointerType === 'mouse' && e.button !== 0) || !canDrag(i)) return
  // Only the top of the card picks it up: the title row and the progress bar above the route. The route rows and the details underneath are left alone.
  if (!e.target.closest('.path-head, .path-prog')) return
  if (e.target.closest('button, a, input, select, textarea, label, .se, .planner-route')) return
  st = { id: e.pointerId, type: e.pointerType, x: e.clientX, y: e.clientY, from: i, active: false, timer: 0 }
  // Touch and pen: hold for a moment first, so a swipe is still a scroll.
  if (e.pointerType !== 'mouse') st.timer = setTimeout(begin, 260)
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
  window.addEventListener('pointercancel', stop)
  window.addEventListener('keydown', onKey)
  window.addEventListener('touchmove', holdScroll, { passive: false })
}
function holdScroll(e) {
  if (st?.active) e.preventDefault()
}
async function begin() {
  if (!st || st.active) return
  st.active = true
  const el = items[st.from]
  const r = el.getBoundingClientRect()
  st.grab = Math.max(8, Math.min(st.y - r.top, 36))
  dragging.value = props.goals[st.from].skill
  document.body.style.userSelect = 'none'
  window.getSelection()?.removeAllRanges()
  // Every card is folded now: measure where they sit.
  await nextTick()
  if (!st) return
  const top = (n) => n.getBoundingClientRect().top + window.scrollY
  st.tops = props.goals.map((_, j) => top(items[j]))
  st.heights = props.goals.map((_, j) => items[j].getBoundingClientRect().height)
  drag.from = st.from
  drag.to = st.from
  drag.h = st.heights[st.from]
  update()
  loop()
}
function onMove(e) {
  if (!st || e.pointerId !== st.id) return
  if (!st.active) {
    const moved = Math.hypot(e.clientX - st.x, e.clientY - st.y)
    if (st.type === 'mouse') {
      if (moved > 6) {
        st.y = e.clientY
        begin()
      }
    } else if (moved > 10) stop()
    return
  }
  st.y = e.clientY
  update()
}
function update() {
  if (!st?.tops) return
  const desired = st.y + window.scrollY - st.grab
  drag.dy = desired - st.tops[st.from]
  const center = desired + st.heights[st.from] / 2
  let to = 0
  for (let j = 0; j < props.goals.length; j++) if (j !== st.from && st.tops[j] + st.heights[j] / 2 < center) to++
  drag.to = to
}
// Near the top or bottom edge of the screen the page scrolls on its own.
function loop() {
  if (!st?.active) return
  const edge = 90
  if (st.y < edge) window.scrollBy(0, -Math.ceil((edge - st.y) / 6))
  else if (st.y > window.innerHeight - edge) window.scrollBy(0, Math.ceil((st.y - (window.innerHeight - edge)) / 6))
  update()
  raf = requestAnimationFrame(loop)
}
async function onUp(e) {
  if (!st || e.pointerId !== st.id) return
  const moved = st.active && drag.to !== drag.from
  const { from, to } = drag
  if (moved) emit('reorder', from, to)
  await nextTick()
  stop()
}
function onKey(e) {
  if (e.key === 'Escape') stop()
}
function stop() {
  if (!st) return
  clearTimeout(st.timer)
  cancelAnimationFrame(raf)
  window.removeEventListener('pointermove', onMove)
  window.removeEventListener('pointerup', onUp)
  window.removeEventListener('pointercancel', stop)
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('touchmove', holdScroll)
  document.body.style.userSelect = ''
  st = null
  dragging.value = ''
  drag.from = -1
  drag.to = -1
  drag.dy = 0
}
// The card being dragged follows the pointer; the cards between its old and new place slide out of the way.
function itemStyle(i) {
  if (!dragging.value || drag.from < 0) return null
  if (i === drag.from) return { transform: `translateY(${drag.dy}px)`, transition: 'none' }
  const step = drag.h + GAP
  if (drag.from < i && i <= drag.to) return { transform: `translateY(${-step}px)` }
  if (drag.to <= i && i < drag.from) return { transform: `translateY(${step}px)` }
  return null
}
// While dragging, the numbers show the order the cards would have if dropped now.
function shownNumber(i) {
  if (!dragging.value || drag.from < 0) return i + 1
  if (i === drag.from) return drag.to + 1
  if (drag.from < i && i <= drag.to) return i
  if (drag.to <= i && i < drag.from) return i + 2
  return i + 1
}
onBeforeUnmount(stop)
</script>
