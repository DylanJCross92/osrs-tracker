<!-- One player's climb to 99 in one skill, opened from a cape in Fresh 99s. -->
<template>
  <!-- Sharing takes the popup's place: closing the share window comes back to the journey. -->
  <MilestoneShareModal v-if="sharing" :username="nine.username" :display-name="nine.displayName" :items="[milestone]" :mine="isMine(nine.username)" @close="sharing = false" />
  <div v-else class="modal-overlay" @click.self="$emit('close')">
    <div class="modal-card dsc-journey" role="dialog" aria-modal="true" aria-labelledby="dsc-journey-h">
      <header class="share-modal-header">
        <div class="dsc-journey-who">
          <img class="dsc-journey-cape" :src="capeImage(skill, { trimmed: nine.featured.nines !== 1, detail: true })" alt="" referrerpolicy="no-referrer" @error="(e) => (e.target.style.display = 'none')" />
          <span class="dsc-journey-av" aria-hidden="true"><PlayerAvatar :name="nine.username" /></span>
          <div>
            <h2 id="dsc-journey-h">{{ nine.displayName }}’s road to 99 {{ skill }}</h2>
            <p>Reached {{ day(journey?.reachedAt || nine.featured.at) }}<template v-if="nine.featured.nines === 1"> · their first 99</template></p>
          </div>
        </div>
        <button ref="closer" class="btn-text" type="button" aria-label="Close" @click="$emit('close')">✕</button>
      </header>

      <div v-if="!journey && !failed" class="dsc-journey-wait sk" aria-busy="true" aria-label="Loading the journey" />
      <p v-else-if="failed" class="empty-hint" role="alert">Could not load the journey right now.</p>
      <p v-else-if="!journey.reachedAt" class="empty-hint">{{ journey.before ? 'This 99 was already there in the first stats TickGains saved, so there is no climb to draw.' : 'The saved stats do not show this climb yet.' }}</p>
      <template v-else>
        <dl class="dsc-journey-figures">
          <div><dt>{{ journey.days.toLocaleString('en-US') }} {{ journey.days === 1 ? 'day' : 'days' }}</dt><dd>from level {{ journey.from.level }}</dd></div>
          <div><dt class="stat-gain">+{{ formatXp(journey.gained) }}</dt><dd>XP on the way</dd></div>
          <div v-if="journey.bestDay"><dt class="stat-gain">+{{ formatXp(journey.bestDay.xp) }}</dt><dd>best day</dd></div>
        </dl>
        <XpLineChart :points="points" :height="190" :aria-label="`${nine.displayName}'s ${skill} XP on the way to 99`" />
        <ol class="dsc-journey-levels" aria-label="Levels reached">
          <li v-for="l in journey.levels" :key="l.level" :class="{ 'is-99': l.level === 99, 'is-before': !l.at }">
            <b>{{ l.level }}</b>
            <small>{{ l.at ? day(l.at) : 'earlier' }}</small>
          </li>
        </ol>
        <p class="dsc-journey-note">Drawn from the stats TickGains has saved, starting {{ day(journey.from.at) }}.</p>
      </template>

      <footer class="dsc-journey-foot">
        <CheerPill source="journey" :player-id="nine.id" :skill="skill" type="skill_level" :value="99" :count="nine.featured.cheers || 0" />
        <span class="dsc-journey-acts">
          <button class="btn btn-primary dsc-journey-share" type="button" @click="share"><ShareIcon name="share" />Share this 99</button>
          <RouterLink class="btn btn-ghost" :to="{ name: 'playerDetail', params: { username: nine.username } }" @click="$emit('close')">View profile →</RouterLink>
        </span>
      </footer>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import CheerPill from '@/components/CheerPill.vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import ShareIcon from '@/components/ShareIcon.vue'
import MilestoneShareModal from '@/components/profile/MilestoneShareModal.vue'
import XpLineChart from '@/components/XpLineChart.vue'
import { playersApi } from '@/api/players'
import { useMyPlayer } from '@/composables/useMyPlayer'
import { track } from '@/utils/analytics'
import { capeImage } from '@/utils/capeImage'
import { formatXp } from '@/utils/osrsSkills'
import { withYearIfNotCurrent } from '@/utils/time'

const props = defineProps({
  nine: { type: Object, required: true }, // a Fresh 99s row: { id, username, displayName, featured: { skill, at, nines, cheers } }
})
const emit = defineEmits(['close'])
const skill = props.nine.featured.skill

const { isMine } = useMyPlayer()
const sharing = ref(false)
const milestone = { type: 'skill_level', skill, value: 99, occurredAt: props.nine.featured.at }
function share() {
  sharing.value = true
  track('discover_journey_share', { skill })
}

const journey = ref(null)
const failed = ref(false)
const points = computed(() => (journey.value?.points || []).map(([x, y]) => ({ x, y })))
const day = (at) => {
  const date = new Date(at)
  return date.toLocaleDateString(undefined, withYearIfNotCurrent(date, { month: 'short', day: 'numeric' }))
}

const closer = ref(null)
let opener = null
// While the share window is up, Escape is its to take.
const onKey = (e) => e.key === 'Escape' && !sharing.value && emit('close')
onMounted(async () => {
  opener = document.activeElement
  closer.value?.focus()
  document.addEventListener('keydown', onKey)
  try {
    journey.value = await playersApi.journey(props.nine.id, skill)
  } catch {
    failed.value = true
  }
})
onBeforeUnmount(() => {
  document.removeEventListener('keydown', onKey)
  opener?.focus?.()
})
</script>
