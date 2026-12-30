<template>
  <section class="pp" :class="{ complete: progress.complete, 'is-fresh': fresh }" aria-label="Plan progress">
    <!-- Share the pace chart as a picture (the same window as sharing a route) -->
    <button v-if="exportInfo && series" class="btn btn-ghost pp-share" type="button" aria-haspopup="dialog" @click="sharing = true"><ShareIcon name="share" :size="15" />Share</button>
    <SharePaceModal v-if="sharing" :series="series" :info="exportInfo" :link="shareLink" @close="sharing = false" />
    <!-- The finish line and how it is going, together -->
    <div class="pp-top" :class="{ 'has-finish': !!finish }">
      <div v-if="finish" class="pp-finish">
        <span class="fl-kicker">
          <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 21V4M5 4h11l-2 4 2 4H5" /></svg>
          Finish line
        </span>
        <b>{{ finish.dateText }}</b>
        <small>{{ finish.untilText }}</small>
      </div>
      <div class="pp-head">
        <b v-if="!fresh" class="pp-pct">
          <template v-if="focusPer"><img :src="skillIconSrc(focusPer.skill)" alt="" width="20" height="20" />{{ view.complete ? `${focusPer.skill} complete` : `${focusPer.skill} ${pctText} complete` }}</template>
          <template v-else>{{ view.complete ? 'Plan complete' : `${pctText} complete` }}</template>
        </b>
        <span v-if="badge && !view.complete && !fresh" class="pp-badge" :class="`is-${badge.kind}`">{{ badge.text }}</span>
        <button v-if="focusPer" class="pp-focus" type="button" @click="$emit('focus', '')">Show all skills</button>
        <span class="pp-xp">{{ fresh ? `${formatNum(view.remainingXp)} XP to go` : `${formatNum(view.gainedXp)} XP gained · ${formatNum(view.remainingXp)} left` }}</span>
      </div>
    </div>

    <!-- Your pace in the skill being trained, against what the plan needs -->
    <div v-if="series && !view.complete" class="pc-glance">
      <div v-if="gauge" class="pc-g">
        <div class="pc-g-head">
          <span>{{ gauge.skill }} pace</span>
          <b v-if="gauge.pace != null">{{ formatXp(gauge.pace) }}<template v-if="gauge.need">{{ ' ' }}<i>of</i>{{ ' ' }}{{ formatXp(gauge.need) }}</template>{{ ' ' }}<small>XP/day</small></b>
          <b v-else>needs {{ formatXp(gauge.need) }} <small>XP/day</small></b>
        </div>
        <div class="pc-gauge" :class="`is-${gauge.kind}`" role="img" :aria-label="gauge.note">
          <i v-if="gauge.pacePct != null" class="pc-gauge-fill" :style="{ width: gauge.pacePct + '%' }" />
          <i v-if="gauge.needPct != null" class="pc-gauge-need" :style="{ left: gauge.needPct + '%' }" title="What the plan needs each day" />
        </div>
        <p class="pc-g-note" :class="`is-${gauge.kind}`">{{ gauge.note }}</p>
      </div>
    </div>

    <PlannerPaceChart v-if="series" :series="series" :goals="goalLevels" />

    <!-- One slice per skill, as wide as it takes to train, filled as it gets done -->
    <div class="pc-seg-wrap">
      <div class="pc-segs" role="group" aria-label="Progress by skill">
        <component
          :is="canFocus ? 'button' : 'span'"
          v-for="s in segments"
          :key="s.skill"
          class="pc-seg"
          :class="{ done: s.done, clickable: canFocus, active: focus === s.skill, dim: focus && focus !== s.skill }"
          :style="{ flexGrow: s.share }"
          :type="canFocus ? 'button' : null"
          :aria-pressed="canFocus ? focus === s.skill : null"
          :aria-label="canFocus ? `${s.label}. ${focus === s.skill ? 'Show every skill' : `Show only ${s.skill}`}` : s.label"
          :title="canFocus ? `${s.label}. ${focus === s.skill ? 'Click to show every skill' : `Click to show only ${s.skill}`}` : s.label"
          @click="canFocus && $emit('focus', focus === s.skill ? '' : s.skill)"
        >
          <i :style="{ width: s.pct * 100 + '%' }" />
          <img :src="skillIconSrc(s.skill)" alt="" width="16" height="16" />
        </component>
      </div>
      <p class="pp-meta">
        <span v-if="!fresh">{{ progress.completedGoals }} of {{ progress.goalCount }} goal{{ progress.goalCount === 1 ? '' : 's' }} complete</span>
        <span v-if="baselineAt && !fresh">{{ start?.state === 'not-started' ? `Made ${fmtDate(baselineAt)}` : `Started ${fmtDate(start?.startedAt || baselineAt)}` }}</span>
        <span v-if="gpMade != null && !readonly && !fresh">Made so far <b :class="gpMade >= 0 ? 'planner-gain' : 'planner-cost'">{{ formatGp(gpMade) }}</b></span>
        <span v-if="updatedAt">Stats updated {{ formatRelative(updatedAt) }}</span>
      </p>
    </div>

    <p v-if="todayView" class="pp-since">
      <b>XP today</b> +{{ formatNum(todayView.total) }} XP
      <span v-for="s in todayView.skills.slice(0, 4)" :key="s.skill" class="pp-chip"><img :src="skillIconSrc(s.skill)" :alt="s.skill" width="14" height="14" />+{{ formatXp(s.gained) }}</span>
      <span v-if="todayView.skills.length > 4" class="pp-more">and {{ todayView.skills.length - 4 }} more</span>
    </p>
    <!-- A plan that has not started, or is paused, says so and how to change it -->
    <div v-if="!readonly && start && start.state === 'not-started' && !view.complete" class="pp-start" role="status">
      <p><b>Not started.</b> It starts by itself when you gain XP in {{ skillText }}.</p>
      <span v-if="canStart" class="pp-start-actions">
        <button v-if="start.manual" class="btn-text" type="button" @click="$emit('start', 'auto')">Start automatically</button>
        <button class="btn-text" type="button" :aria-expanded="editingDate" @click="openDate">Started earlier?</button>
        <button class="btn btn-ghost" type="button" @click="$emit('start', 'now')">Start now</button>
      </span>
    </div>
    <div v-else-if="!readonly && start && start.state === 'paused' && !view.complete" class="pp-start" role="status">
      <p><b>Paused.</b> No XP in {{ skillText }} since {{ start.lastGainAt ? shortDate(start.lastGainAt, true) : shortDate(start.startedAt, true) }}. It carries on when you train again, and time off does not count against the schedule.</p>
    </div>
    <p v-if="!readonly && !fresh" class="pp-foot">
      Progress is measured from the stats this plan started with.
      <button class="btn-text" type="button" @click="$emit('rebase')">Restart from today's stats</button>
      <button v-if="canStart && start && start.state !== 'not-started'" class="btn-text" type="button" @click="$emit('start', 'hold')">Mark as not started</button>
      <button v-if="canStart" class="btn-text" type="button" :aria-expanded="editingDate" @click="openDate">Change start date</button>
    </p>
    <!-- Set the day the plan really began, in the past: the starting XP is taken from the tracked history of that day -->
    <form v-if="!readonly && canStart && editingDate" class="pp-date" @submit.prevent="saveDate">
      <label>
        <span>Plan started on</span>
        <input v-model="dateValue" type="date" :max="todayValue" required />
      </label>
      <button class="btn btn-primary" type="submit" :disabled="!dateValue || dateValue > todayValue">Save</button>
      <button v-if="start?.manual && start?.state !== 'not-started'" class="btn-text" type="button" @click="useDetected">Use the date it was found</button>
      <button class="btn-text" type="button" @click="editingDate = false">Cancel</button>
      <p class="pp-date-note">Your progress counts from the XP you had in {{ skillText }} on that day, taken from your tracked history. If there is nothing that early, the oldest record is used.</p>
    </form>
  </section>
</template>

<script setup>
import { computed, ref } from 'vue'
import PlannerPaceChart from '@/components/planner/PlannerPaceChart.vue'
import SharePaceModal from '@/components/planner/SharePaceModal.vue'
import ShareIcon from '@/components/ShareIcon.vue'
import { formatNum, formatGp } from '@/utils/planner'
import { planBadge } from '@/utils/dashboard'
import { formatXp, skillIconSrc } from '@/utils/osrsSkills'
import { formatRelative } from '@/utils/time'

const props = defineProps({
  // When the plan will be finished, shown at the top: { dateText, untilText }.
  finish: { type: Object, default: null },
  progress: { type: Object, required: true },
  updatedAt: { type: String, default: '' },
  baselineAt: { type: String, default: '' },
  // XP the goal skills have gained today (null when none).
  today: { type: Object, default: null },
  hoursPerDay: { type: Number, default: 2 },
  // Where the player's real pace says the plan will finish (null on a public plan page).
  projection: { type: Object, default: null },
  // The plan against the real history, for the chart and the daily numbers (null on a public plan page).
  series: { type: Object, default: null },
  // On a public plan page: no restart link and no personal notes.
  readonly: { type: Boolean, default: false },
  // The skill being looked at on its own ('' for the whole plan).
  focus: { type: String, default: '' },
  // The plan's name and the player it is for, for the heading of the saved picture of the chart.
  planName: { type: String, default: '' },
  playerName: { type: String, default: '' },
  // The address that opens this plan (without the player's name), for sharing the chart.
  shareLink: { type: String, default: '' },
  // Whether the plan has really started (see utils/planStart.js): { state, startedAt, lastGainAt, manual } or null, the skills it trains, and whether it is saved (so a start can be kept).
  start: { type: Object, default: null },
  goalSkills: { type: Array, default: () => [] },
  canStart: { type: Boolean, default: false },
  // What the levels gained since the plan started made, in gp (null when unknown).
  gpMade: { type: Number, default: null },
})
const sharing = ref(false)
// A plan that has not started: nothing to report yet, so the top says only when it ends and how far it is, in a quiet line
const fresh = computed(() => !props.readonly && props.start?.state === 'not-started' && !props.progress.complete && !props.focus)
const emit = defineEmits(['rebase', 'focus', 'start'])

// --- the start date ---
const editingDate = ref(false)
const dateOf = (d) => {
  const t = new Date(d)
  return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`
}
const todayValue = computed(() => dateOf(new Date()))
const dateValue = ref('')
function openDate() {
  dateValue.value = dateOf(props.start?.startedAt || props.baselineAt || new Date())
  editingDate.value = !editingDate.value
}
function saveDate() {
  if (!dateValue.value || dateValue.value > todayValue.value) return
  const [y, m, d] = dateValue.value.split('-').map(Number)
  // The start of that day, in the player's own time.
  emit('start', 'date', new Date(y, m - 1, d, 0, 0, 0).toISOString())
  editingDate.value = false
}
function useDetected() {
  emit('start', 'auto')
  editingDate.value = false
}
// "Cooking", "Prayer, Attack or Defence", "any of its 7 skills".
const skillText = computed(() => {
  const n = props.goalSkills.length
  if (n === 0) return 'its skills'
  if (n === 1) return props.goalSkills[0]
  if (n <= 3) return `${props.goalSkills.slice(0, -1).join(', ')} or ${props.goalSkills[n - 1]}`
  return `any of its ${n} skills`
})

// Each skill is as wide as it takes to train, so the bar reads like the plan's timeline. Very short ones keep a sliver of room.
const segments = computed(() => {
  const per = props.progress.per
  const total = per.reduce((a, p) => a + p.hours, 0)
  return per.map((p) => {
    const share = total > 0 ? Math.max(p.hours / total, 0.045) : 1 / per.length
    const label = p.done ? `${p.skill}: level ${p.targetLevel} reached` : `${p.skill}: level ${p.liveLevel} of ${p.targetLevel}, ${Math.floor(p.pct * 100)}% done`
    return { skill: p.skill, share, pct: p.pct, done: p.done, label }
  })
})

// Looking at one skill: the header numbers are that skill's own.
const canFocus = computed(() => !props.readonly && props.progress.per.length > 1)
const focusPer = computed(() => (props.focus ? props.progress.per.find((p) => p.skill === props.focus) || null : null))
// The XP figures for the whole plan take in the Hitpoints that comes with its combat goals (see buildProgress).
const whole = computed(() => ({
  ...props.progress,
  gainedXp: props.progress.gainedXp + (props.progress.hitpointsGained || 0),
  remainingXp: props.progress.remainingXp + (props.progress.hitpointsLeft || 0),
}))
const view = computed(() => {
  const f = focusPer.value
  if (!f) return whole.value
  return { gainedXp: f.gained, remainingXp: f.remaining, complete: f.done, timePct: f.hours > 0 ? Math.min(1, Math.max(0, (f.hours - f.hoursLeft) / f.hours)) : f.pct }
})
const todayView = computed(() => {
  if (!props.today || !focusPer.value) return props.today
  const skills = props.today.skills.filter((x) => x.skill === focusPer.value.skill)
  return skills.length ? { total: skills.reduce((a, x) => a + x.gained, 0), skills } : null
})
const pctText = computed(() => {
  const p = view.value.timePct * 100
  return `${p > 0 && p < 10 ? p.toFixed(1) : Math.floor(p)}%`
})
const fmtDate = (d) => new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
const shortDate = (d, withYear = false) => new Date(d).toLocaleDateString(undefined, withYear ? { month: 'short', day: 'numeric', year: 'numeric' } : { month: 'short', day: 'numeric' })
const plannedDate = computed(() => new Date(props.series.baseline.getTime() + props.series.plannedDays * 86_400_000))
function untilText(d) {
  const days = Math.ceil((new Date(d) - Date.now()) / 86_400_000)
  if (days < 0) return `${amountText(days)} ago`
  if (days < 1) return 'today'
  if (days < 60) return `in ${days} day${days === 1 ? '' : 's'}`
  if (days < 730) return `in about ${Math.round(days / 30)} months`
  return `in about ${(days / 365).toFixed(1)} years`
}
const amountText = (days) => {
  const d = Math.abs(days)
  return d < 1 ? `${Math.max(1, Math.round(d * 24))} hour${Math.max(1, Math.round(d * 24)) === 1 ? '' : 's'}` : d < 60 ? `${Math.round(d)} day${Math.round(d) === 1 ? '' : 's'}` : `about ${Math.round(d / 30)} months`
}

// Your XP a day in the skill being trained against what the plan asks of it.
const gauge = computed(() => {
  const c = cur.value
  if (!c) return null
  const pr = props.projection
  const need = c.neededPerDay
  const pace = pr && pr.status !== 'none' ? c.paceXpPerDay || 0 : null
  const max = Math.max(need || 0, pace || 0) * 1.12 || 1
  const ratio = need && pace != null ? Math.round((pace / need) * 100) : null
  const kind = ratio == null ? 'none' : ratio >= 97 ? 'ok' : 'low'
  let note
  if (!need) note = `Past its planned date (${shortDate(curEndDate.value)})`
  else if (pace == null) note = `To finish ${c.skill} by ${shortDate(curEndDate.value)}`
  else if (pace === 0) note = `No ${c.skill} XP lately. The plan needs this much to finish by ${shortDate(curEndDate.value)}`
  else note = ratio >= 97 ? `${ratio}% of what it needs: on track for ${shortDate(curEndDate.value)}` : `${ratio}% of what it needs to finish by ${shortDate(curEndDate.value)}`
  return { skill: c.skill, need, pace, pacePct: pace != null ? (pace / max) * 100 : null, needPct: need ? (need / max) * 100 : null, kind, note }
})

// The skill being trained now, and when the plan meant to be done with it.
const cur = computed(() => props.series?.current || null)
const curEndDate = computed(() => new Date(props.series.baseline.getTime() + cur.value.endDay * 86_400_000))
// Your XP a day in that skill against what the plan needs of it: the quickest way to see if you are keeping up.
const paceVs = computed(() => {
  const need = cur.value?.neededPerDay
  const pr = props.projection
  if (!need || !pr || pr.status === 'none') return null
  const diff = Math.round(((cur.value.paceXpPerDay || 0) / need - 1) * 100)
  if (Math.abs(diff) < 3) return { kind: 'on', text: 'right on what the plan needs' }
  return diff > 0 ? { kind: 'ahead', text: `${diff}% more than the plan needs` } : { kind: 'behind', text: `${Math.abs(diff)}% less than the plan needs` }
})
const projectedText = computed(() => {
  const pr = props.projection
  if (!pr || pr.status === 'none') return ''
  return shortDate(pr.projected, true)
})
const verdict = computed(() => {
  const pr = props.projection
  if (!pr || pr.status === 'none') return ''
  if (pr.status === 'on') return 'right on the planned date'
  return `${amountText(pr.diffDays)} ${pr.status === 'early' ? 'earlier' : 'later'} than planned`
})

// The badge goes by the real pace when there is history to measure it from, and by the plan's own schedule until then. It is the same one the plan
// cards and the dashboard show (utils/dashboard.js), so a plan reads the same everywhere.
const badge = computed(() => planBadge({ tracked: true, progress: props.progress, projection: props.projection, start: props.start }))

// Each goal with where the player is now and where it goes: shown on the chart and in the picture.
const goalLevels = computed(() => props.progress.per.map((p) => ({ skill: p.skill, from: p.liveLevel, to: p.targetLevel, done: !!p.done })))

// The heading and numbers of the picture the chart can be saved as: the same ones shown above the chart, for the whole plan.
const exportInfo = computed(() => {
  if (props.readonly || !props.series) return null
  const p = props.progress.timePct * 100
  const done = !!props.series.completed
  const endDate = new Date(props.series.baseline.getTime() + props.series.nowDay * 86_400_000)
  return {
    title: props.planName || 'Training plan',
    subtitle: [props.playerName, `${props.hoursPerDay} h/day`].filter(Boolean).join('  ·  '),
    // A finished plan says when it was finished and how long it took, instead of a finish line still to come.
    finishLabel: done ? 'Finished' : 'Finish line',
    finishText: done ? fmtDate(endDate) : props.finish?.dateText || '',
    untilText: done ? `Took ${Math.max(1, Math.round(props.series.nowDay))} day${Math.max(1, Math.round(props.series.nowDay)) === 1 ? '' : 's'}, from ${fmtDate(props.series.baseline)}` : props.finish?.untilText || '',
    pctText: done ? '100%' : `${p > 0 && p < 10 ? p.toFixed(1) : Math.floor(p)}%`,
    badge: done ? null : badge.value,
    range: done && props.series.startXp > 0 ? { name: goalLevels.value.length === 1 ? `${goalLevels.value[0].skill} XP` : 'XP in the plan\'s skills', from: formatXp(props.series.startXp), to: formatXp(props.series.startXp + props.series.totalXp), gain: formatXp(props.series.totalXp) } : null,
    xpText: done && props.series.startXp > 0 ? `${formatNum(props.series.startXp)} → ${formatNum(props.series.startXp + props.series.totalXp)} XP · ${formatNum(whole.value.gainedXp)} gained` : `${formatNum(whole.value.gainedXp)} XP gained · ${formatNum(whole.value.remainingXp)} left`,
    goals: goalLevels.value,
  }
})
</script>
