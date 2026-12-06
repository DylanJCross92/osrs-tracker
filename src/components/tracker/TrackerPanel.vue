<template>
  <div class="trk">
    <!-- The progress summary and the switch between the two sections, in one -->
    <TrackerSwitch :tab="tab" :members="members" :quest-stats="questStats" :diary-stats="diaryStats" :qp="qp" @update:tab="(k) => $emit('update:tab', k)" />

    <TrackerCharacter />

    <div id="trk-panel" class="trk-panel" role="tabpanel" :aria-labelledby="`trk-tab-${tab}`">
      <!-- Open for someone who has not ticked anything yet, tucked away once the tracker is in use -->
      <TrackerPresets v-if="!setupHidden" :members="members" :start-open="questStats.done + diaryStats.done === 0" @dismiss="dismissSetup" />

      <TrackerSuggest @focus="onFocus" />

      <QuestsTab v-if="tab === 'quests'" :focus="focusTarget" @focused="focusTarget = null" />
      <div v-else-if="!members" class="trk-members-only">
        <p><b>Achievement diaries are for members.</b> Every diary task is in a members area, so a free-to-play account has none to track.</p>
        <button type="button" class="btn btn-ghost" @click="setMembersPref(true)">Switch to Members</button>
      </div>
      <DiariesTab v-else :focus="focusTarget" @focused="focusTarget = null" />

      <!-- The way back for someone who dismissed Quick set-up -->
      <p v-if="setupHidden" class="trk-setup-back"><button class="btn-text" type="button" @click="showSetup">Bring back Quick set-up</button></p>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useRequirements } from '@/composables/useRequirements'
import { questPoints } from '@/utils/questProgress'
import { track } from '@/utils/analytics'
import { useTrackerSetupHidden } from '@/composables/useTrackerSetupHidden'
import TrackerSwitch from '@/components/tracker/TrackerSwitch.vue'
import TrackerCharacter from '@/components/tracker/TrackerCharacter.vue'
import TrackerPresets from '@/components/tracker/TrackerPresets.vue'
import TrackerSuggest from '@/components/tracker/TrackerSuggest.vue'
import { useAccountType } from '@/composables/useAccountType'
import QuestsTab from '@/components/tracker/QuestsTab.vue'
import DiariesTab from '@/components/tracker/DiariesTab.vue'

const props = defineProps({ tab: { type: String, default: 'quests' } })
const emit = defineEmits(['update:tab'])

const { questStats, diaryStats, confirmations } = useRequirements()
const { members, setMembersPref } = useAccountType()
const { hidden: setupHidden, hide: hideSetup, show: showSetup } = useTrackerSetupHidden()
function dismissSetup() {
  track('tracker_presets_dismissed')
  hideSetup()
}
const qp = computed(() => questPoints(confirmations.value))

// "Details" on a suggestion: go to that quest or diary below, open it and scroll to it.
const focusTarget = ref(null)
async function onFocus(s) {
  track('tracker_suggestion_details', { kind: s.kind })
  const want = s.kind === 'diary' ? 'diaries' : 'quests'
  // The tab it belongs to picks this up as soon as it is on screen (straight away if it already is).
  if (props.tab !== want) emit('update:tab', want)
  focusTarget.value = { ...s, at: Date.now() }
}

// A link from the dashboard (?focus=quest:slug or a diary tier id) opens that one, then the address is tidied so a refresh does not do it again.
const route = useRoute()
const router = useRouter()
onMounted(() => {
  const id = typeof route.query.focus === 'string' ? route.query.focus : ''
  if (!id) return
  onFocus({ kind: id.startsWith('quest:') ? 'quest' : 'diary', id })
  const { focus, ...rest } = route.query
  router.replace({ query: rest })
})
</script>
