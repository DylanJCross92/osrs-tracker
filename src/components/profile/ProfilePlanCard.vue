<template>
  <li class="po-card pp-card">
    <button class="po-main" type="button" :aria-label="`Open ${plan.name}`" @click="$emit('open', plan.planId)">
      <span class="po-head">
        <span class="po-title">
          <b>{{ plan.name }}<span v-if="plan.inHeader" class="po-onprofile" title="Your most active plan: it is the goal in the profile header">Profile goal</span></b>
          <span class="po-sub">
            <small>{{ sub }}</small>
            <span class="po-icons" aria-hidden="true">
              <img v-for="s in icons" :key="s" :src="skillIconSrc(s)" alt="" width="20" height="20" />
              <em v-if="more">+{{ more }}</em>
            </span>
          </span>
        </span>
      </span>

      <span class="po-prog" :class="{ done: pct >= 100 }">
        <span class="po-prog-top">
          <span class="po-prog-label">{{ pct >= 100 ? 'Completed' : `${done} of ${total} done` }}</span>
          <span v-if="badge" class="dash-badge po-badge" :class="`is-${badge.kind}`">{{ badge.text }}</span>
          <b>{{ pctText }}</b>
        </span>
        <span class="po-bar" role="progressbar" :aria-valuenow="Math.round(pct)" aria-valuemin="0" aria-valuemax="100" :aria-label="`${plan.name} progress`"><i :style="{ width: pct + '%' }" /></span>
      </span>

      <dl v-if="stats" class="po-stats">
        <div><dt>Time</dt><dd>{{ formatHours(stats.hours) }}<small v-if="stats.hoursLeft != null" class="po-left">{{ stats.hoursLeft > 0 ? `${formatHours(stats.hoursLeft)} left` : 'Nothing left' }}</small></dd></div>
        <div><dt>At {{ stats.perDay }} h/day</dt><dd>{{ stats.days == null ? '-' : formatDays(stats.days) }}<small v-if="stats.daysLeft != null" class="po-left">{{ stats.hoursLeft > 0 ? `${stats.daysLeft.toLocaleString('en-US')} ${stats.daysLeft === 1 ? 'day' : 'days'} left` : 'Nothing left' }}</small></dd></div>
        <div v-if="stats.netGp != null" class="gp-figure"><dt>{{ stats.netGp >= 0 ? 'Profit' : 'GP cost' }}</dt><dd :class="stats.netGp >= 0 ? 'planner-gain' : 'planner-cost'">{{ formatGp(stats.netGp) }}</dd></div>
      </dl>
      <dl v-else-if="plan.usage" class="po-stats pp-usage">
        <div><dt>Using it</dt><dd>{{ plan.usage.using }}</dd></div>
        <div><dt>Finished it</dt><dd>{{ plan.usage.completed }}</dd></div>
      </dl>
    </button>
    <div class="po-foot">
      <small>Updated {{ updated }}</small>
      <small v-if="plan.usage && stats" class="pp-foot-use">{{ plan.usage.using }} using · {{ plan.usage.completed }} finished</small>
    </div>
  </li>
</template>

<script setup>
import { computed } from 'vue'
import { skillIconSrc } from '@/utils/osrsSkills'
import { formatDays, formatGp, formatHours } from '@/utils/planner'
import { profilePlanProgress } from '@/utils/profilePlans'

// One plan shown on a profile, as a card like the planner's own list: its skills, progress and badge, and the time, days and profit. When the owner has not
// shared the plan itself only the name, skills and progress show. Opening it shows the whole plan (see ProfilePlanView).
const props = defineProps({
  plan: { type: Object, required: true },
  username: { type: String, required: true },
  // The profile player's newest snapshot and snapshots (oldest first), to measure the plan against.
  latest: { type: Object, default: null },
  history: { type: Array, default: null },
})
defineEmits(['open'])

const MAX_ICONS = 5
const skills = computed(() => props.plan.skills || [])
const icons = computed(() => skills.value.slice(0, MAX_ICONS))
const more = computed(() => Math.max(skills.value.length - MAX_ICONS, 0))
const sub = computed(() => [props.username, `${props.plan.count} ${props.plan.count === 1 ? 'skill' : 'skills'}`].filter(Boolean).join(' · '))

const progress = computed(() => profilePlanProgress(props.plan, props.latest, props.history))
const badge = computed(() => progress.value.badge)
const pct = computed(() => progress.value.pct)
const pctText = computed(() => progress.value.pctText)
const done = computed(() => progress.value.done)
const total = computed(() => progress.value.total)
const stats = computed(() => progress.value.stats)
const updated = computed(() => new Date(props.plan.updatedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }))
</script>
