<template>
  <details class="tpre" :open="openAtStart" @toggle="onToggle">
    <summary>
      <span class="tpre-ico" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2L4 14h7l-1 8 9-12h-7z" /></svg>
      </span>
      <span class="tpre-text">
        <span class="tpre-title">Quick set-up</span>
        <span class="tpre-sub">Done a lot already? Mark a whole group at once.</span>
      </span>
      <span class="tpre-cta">
        <span class="tpre-cta-t">{{ isOpen ? 'Hide' : 'Choose' }}</span>
        <svg class="tpre-chev" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
      </span>
    </summary>

    <div class="tpre-body">
      <p class="tpre-note">Shortcuts only add ticks, and a quest brings the quests before it. Fix anything that is not right below.</p>

      <div v-for="g in groups" :key="g.id" class="tpre-group">
        <h3>{{ g.label }}</h3>
        <div class="tpre-chips" role="group" :aria-label="g.label">
          <button
            v-for="p in g.presets"
            :key="p.id"
            type="button"
            class="tpre-chip"
            :class="{ on: picked === p.id, done: plans[p.id].add === 0 }"
            :aria-pressed="picked === p.id"
            @click="pick(p.id)"
          >
            {{ p.label }}<small>{{ plans[p.id].total }}</small>
          </button>
        </div>
      </div>

      <!-- What the chosen shortcut would do, before it does it -->
      <div v-if="current" class="tpre-confirm" role="status">
        <p v-if="current.add > 0">
          Marks <b>{{ current.add }}</b> {{ current.add === 1 ? singular(current.unit) : current.unit }} as done<span v-if="current.already > 0"> ({{ current.already }} already ticked)</span>.
        </p>
        <p v-else>Everything in this group is already ticked, so there is nothing to add.</p>
        <div class="tpre-actions">
          <button v-if="current.add > 0" class="btn btn-primary" type="button" @click="apply">Mark them done</button>
          <button class="btn btn-ghost" type="button" @click="picked = null">{{ current.add > 0 ? 'Cancel' : 'Close' }}</button>
        </div>
      </div>

      <!-- Not needed: hide it for good (kept with the account when signed in; there is a way back at the foot of the page) -->
      <div v-if="canDismiss" class="tpre-dismiss">
        <span>Already set up, or not for you?</span>
        <button class="btn-text" type="button" @click="$emit('dismiss')">Don't show this again</button>
      </div>

      <!-- Done: say what happened, with a way back -->
      <div v-if="last" class="tpre-done" role="status">
        <span><span aria-hidden="true">✓</span> Marked {{ last.add }} {{ last.add === 1 ? singular(last.unit) : last.unit }} as done ({{ last.label }}).</span>
        <button class="btn-text" type="button" @click="undo">Undo</button>
      </div>
    </div>
  </details>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useRequirements } from '@/composables/useRequirements'
import { PRESET_GROUPS, presetPlan, undoPatch } from '@/utils/trackerPresets'
import { track } from '@/utils/analytics'

// A few one-click shortcuts for the quest and diary tracker (see utils/trackerPresets.js). Nothing is changed until "Mark them done", and the
// last one can be undone. A free-to-play account only gets the free quests, since it has no diaries or members areas.
defineEmits(['dismiss'])
const props = defineProps({ members: { type: Boolean, default: true }, startOpen: { type: Boolean, default: false }, tab: { type: String, default: 'quests' }, canDismiss: { type: Boolean, default: true } })

// Whether it starts open is decided once, on load: ticking quests must not close it under the person's hands.
const openAtStart = props.startOpen
const isOpen = ref(openAtStart)

const { confirmations, setMany } = useRequirements()

const groups = computed(() =>
  PRESET_GROUPS.filter((g) => !props.tab || (props.tab === 'diaries' ? g.id === 'diaries' : g.id !== 'diaries'))
    .map((g) => ({ ...g, presets: props.members ? g.presets : g.presets.filter((p) => p.id === 'quests-f2p') }))
    .filter((g) => g.presets.length),
)
// Every preset's plan against the current answers (so a group that is already all ticked says so).
const plans = computed(() => Object.fromEntries(PRESET_GROUPS.flatMap((g) => g.presets).map((p) => [p.id, presetPlan(p.id, confirmations.value)])))

const picked = ref(null)
const current = computed(() => (picked.value ? plans.value[picked.value] : null))
const last = ref(null)

const singular = (unit) => ({ quests: 'quest', 'diary tiers': 'diary tier', unlocks: 'unlock' })[unit] || unit
const pick = (id) => {
  picked.value = picked.value === id ? null : id
}
function onToggle(e) {
  isOpen.value = e.target.open
  if (e.target.open) track('tracker_presets_opened')
}

function apply() {
  const plan = current.value
  if (!plan || !plan.add) return
  // Remember what each answer was, for the undo.
  const back = undoPatch(plan.patch, confirmations.value)
  setMany(plan.patch)
  last.value = { label: plan.label, unit: plan.unit, add: plan.add, back }
  picked.value = null
  track('tracker_preset_applied', { preset: plan.id, added: plan.add })
}
function undo() {
  if (!last.value) return
  setMany(last.value.back)
  track('tracker_preset_undone')
  last.value = null
}
</script>
