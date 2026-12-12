<template>
  <!-- card: a tile for a quest that has to be finished first, with a clear done / not done mark -->
  <button v-if="card" type="button" class="qd-need" :class="{ done }" :aria-pressed="done" :title="done ? 'Marked done. Click to undo' : 'Click to mark this quest done'" @click="toggle">
    <span class="qd-need-mark" aria-hidden="true">
      <svg v-if="done" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
    </span>
    <span class="qd-need-text"><b>{{ name }}</b><small>{{ done ? 'Done' : 'Not done yet' }}</small><em v-if="needs.length" class="qd-need-deps">Needs {{ needs.join(', ') }}</em></span>
  </button>
  <button v-else type="button" class="trk-chip" :class="{ done }" :aria-pressed="done" :title="done ? 'Marked done. Click to undo' : 'Click to mark this quest done'" @click="toggle">
    <span aria-hidden="true">{{ done ? '✓' : '○' }}</span> {{ name }}<small v-if="partial"> (started is enough)</small>
  </button>
</template>

<script setup>
import { computed } from 'vue'
import { useRequirements } from '@/composables/useRequirements'
import { confirmationFor } from '@/utils/requirements'
import { questId } from '@/utils/questSlug'
import { track } from '@/utils/analytics'

// A quest name that can be ticked off where it is mentioned (a quest's needs, a diary tier's needs). It writes the same answer as the quest list.
const props = defineProps({ name: { type: String, required: true }, partial: { type: Boolean, default: false }, card: { type: Boolean, default: false }, needs: { type: Array, default: () => [] } })
const { confirmations, setAnswer, setQuestDone } = useRequirements()
const id = computed(() => `${questId(props.name)}${props.partial ? ':partial' : ''}`)
const done = computed(() => confirmationFor({ id: id.value, kind: 'quest', partial: props.partial }, confirmations.value) === 'have')
function toggle() {
  // A quest marks (or clears) the quests around it too; "started is enough" is its own answer, with nothing around it.
  if (props.partial) setAnswer(id.value, done.value ? null : 'have')
  else setQuestDone(props.name, !done.value)
  track('tracker_chip_toggled', { enabled: !done.value })
}
</script>
