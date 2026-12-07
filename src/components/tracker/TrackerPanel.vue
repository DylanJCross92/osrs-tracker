<template>
  <div class="trk">
    <!-- Three views, one at a time: what to do next, every quest, the diaries -->
    <TrackerSwitch :tab="shown" :members="members" :quest-stats="questStats" :diary-stats="diaryStats" :qp="qp" :ready="levels ? readyCount : null" @update:tab="(k) => $emit('update:tab', k)" @setup="setupOpen = true" />

    <div id="trk-panel" class="trk-panel" role="tabpanel" :aria-labelledby="`trk-tab-${shown}`">
      <template v-if="shown === 'next'">
        <TrackerSuggest tab="next" @focus="onFocus" />
        <!-- The route to a chosen quest, under what to do next (which leads with its next step) -->
        <QuestPath />
        <div v-if="showNudge" class="trk-nudge">
          <span class="trk-nudge-ico" aria-hidden="true"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2L4 14h7l-1 8 9-12h-7z" /></svg></span>
          <span class="trk-nudge-text"><b>Done a lot already?</b><small>Mark whole groups of quests at once.</small></span>
          <button type="button" class="btn btn-ghost" @click="setupOpen = true">Set up</button>
          <button type="button" class="btn-text" @click="dismissSetup">Not now</button>
        </div>
      </template>

      <QuestsTab v-else-if="shown === 'quests'" :focus="focusTarget" @focused="focusTarget = null" @route="goNext" />

      <template v-else>
        <TrackerSuggest tab="diaries" @focus="onFocus" />
        <DiariesTab :focus="focusTarget" @focused="focusTarget = null" />
      </template>
    </div>

    <TrackerSetup v-if="setupOpen" :members="members" @close="setupOpen = false" />
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useRequirements } from '@/composables/useRequirements'
import { questPoints } from '@/utils/questProgress'
import { useQuestRows } from '@/composables/useQuestRows'
import { useTrackerPlayer } from '@/composables/useTrackerPlayer'
import { track } from '@/utils/analytics'
import { useTrackerSetupHidden } from '@/composables/useTrackerSetupHidden'
import TrackerSwitch from '@/components/tracker/TrackerSwitch.vue'
import TrackerSetup from '@/components/tracker/TrackerSetup.vue'
import QuestPath from '@/components/tracker/QuestPath.vue'
import TrackerSuggest from '@/components/tracker/TrackerSuggest.vue'
import { useAccountType } from '@/composables/useAccountType'
import QuestsTab from '@/components/tracker/QuestsTab.vue'
import DiariesTab from '@/components/tracker/DiariesTab.vue'

const props = defineProps({ tab: { type: String, default: 'next' } })
const emit = defineEmits(['update:tab'])

const { questStats, diaryStats, confirmations } = useRequirements()
const { members } = useAccountType()
// Diaries are for members: a free-to-play account stays on Quests, even from a link to ?tab=diaries.
const shown = computed(() => (props.tab === 'diaries' && !members.value ? 'next' : props.tab))
const { hidden: setupHidden, hide: hideSetup } = useTrackerSetupHidden()
const setupOpen = ref(false)
// The set-up reminder is for a first visit: nothing ticked yet, and not dismissed.
const showNudge = computed(() => !setupHidden.value && questStats.value.done + diaryStats.value.done === 0)
function dismissSetup() {
  track('tracker_presets_dismissed')
  hideSetup()
}
const { readyCount } = useQuestRows()
const { levels } = useTrackerPlayer()
const qp = computed(() => questPoints(confirmations.value))

const goNext = () => {
  emit('update:tab', 'next')
  window.scrollTo?.({ top: 0, behavior: 'smooth' })
}

// "Details" on a suggestion: go to that quest or diary below, open it and scroll to it.
const focusTarget = ref(null)
async function onFocus(s) {
  track('tracker_suggestion_details', { kind: s.kind })
  const want = s.kind === 'diary' ? 'diaries' : 'quests'
  // The tab it belongs to picks this up as soon as it is on screen (straight away if it already is).
  if (shown.value !== want) emit('update:tab', want)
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
