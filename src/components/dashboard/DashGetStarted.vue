<template>
  <section v-if="visible" class="card gs" aria-labelledby="gs-h">
    <header class="gs-head">
      <div>
        <p class="dash-hi">{{ allDone ? 'All set' : 'Your profile is yours' }}</p>
        <h2 id="gs-h">{{ allDone ? `${displayName} is ready` : `Get the most out of ${displayName}` }}</h2>
      </div>
      <button class="gs-x" type="button" aria-label="Hide this" title="Hide this" @click="hide">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      </button>
    </header>

    <!-- The first recap: the player's standing now, and the week once there is one -->
    <div v-if="recap" class="gs-recap">
      <h3 class="gs-h3">Your first recap</h3>
      <ul class="gs-tiles">
        <li><b>{{ formatNum(recap.totalLevel) }}</b><small>Total level</small></li>
        <li><b>{{ formatXp(recap.totalXp) }}</b><small>Total XP</small></li>
        <li v-if="recap.combat"><b>{{ recap.combat }}</b><small>Combat level</small></li>
        <li v-if="recap.top"><b>{{ recap.top.level }}</b><small>Best: {{ recap.top.skill }}</small></li>
        <li><b>{{ recap.maxed }}</b><small>{{ recap.maxed === 1 ? 'Skill at 99' : 'Skills at 99' }}</small></li>
      </ul>
      <p v-if="recap.hasWeek" class="gs-note">
        <b class="stat-gain">+{{ formatXp(recap.weekXp) }} XP</b> in the last 7 days<template v-if="recap.bestDay">, best on {{ recap.bestDay.label }} (+{{ formatXp(recap.bestDay.xp) }})</template>.
        <RouterLink class="gs-link" :to="{ name: 'weeklyShareCard', params: { username } }" @click="track('onboard_claimed', { action: 'share' })">Share your week</RouterLink>
      </p>
      <p v-else class="gs-note">We check {{ displayName }} through the day from now on. Play a session and your week, streak and records fill in here.</p>
    </div>

    <h3 class="gs-h3">Three things that make it work for you</h3>
    <ol class="gs-steps">
      <li :class="{ done: goalDone }">
        <span class="gs-check" aria-hidden="true"><svg v-if="goalDone" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>
        <div class="gs-step-main"><b>Set a goal</b><small>Pick a skill and a target in the planner. It works out the route, the time and the cost, and your dashboard tracks it.</small></div>
        <RouterLink class="btn btn-ghost" :to="{ name: 'plannerNew' }" @click="track('onboard_claimed', { action: 'goal' })">{{ goalDone ? 'Plan another' : 'Set a goal' }}</RouterLink>
      </li>
      <li :class="{ done: alertsOn }">
        <span class="gs-check" aria-hidden="true"><svg v-if="alertsOn" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>
        <div class="gs-step-main">
          <b>Get alerts</b>
          <small v-if="alertsError" class="is-bad">{{ alertsError }}</small>
          <small v-else-if="alertsOn">An email when you reach a goal or a milestone, like a new 99. Change it any time in your account.</small>
          <small v-else-if="!emailVerified">Confirm your email first, then you can turn on emails for goals and milestones.</small>
          <small v-else>Get an email when you reach a goal or a milestone, like a new 99. At most a few a day.</small>
        </div>
        <button v-if="!alertsOn" class="btn btn-ghost" type="button" :disabled="!emailVerified || savingAlerts" @click="turnOnAlerts">{{ savingAlerts ? 'Saving…' : 'Turn on' }}</button>
        <button v-else class="btn-text gs-undo" type="button" :disabled="savingAlerts" @click="turnOffAlerts">Turn off</button>
      </li>
      <li :class="{ done: discordDone }">
        <span class="gs-check" aria-hidden="true"><svg v-if="discordDone" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg></span>
        <div class="gs-step-main"><b>Join the Discord</b><small>Ask questions, suggest features and hear what is new.</small></div>
        <a class="btn btn-ghost" :href="DISCORD_URL" target="_blank" rel="noopener" @click="joinDiscord">{{ discordDone ? 'Open again' : 'Join' }}</a>
      </li>
    </ol>
    <p class="gs-progress" role="status">{{ doneCount }} of 3 done<template v-if="allDone">. Nicely done.</template></p>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { authApi } from '@/api/auth'
import { useAuth } from '@/composables/useAuth'
import { DISCORD_URL } from '@/config'
import { SYNCED_EVENT } from '@/utils/accountData'
import { track } from '@/utils/analytics'
import { formatXp } from '@/utils/osrsSkills'
import { addMark, hasMark } from '@/utils/seenMarks'

// What someone sees right after they claim a profile (see the dashboard): the first recap of their player, and three small things that make the
// site work for them: a goal, email alerts and the Discord. It goes away when they hide it or have done all three, once per account.
const props = defineProps({
  username: { type: String, required: true },
  displayName: { type: String, required: true },
  recap: { type: Object, default: null },
  // Whether there is already a goal: one on the profile, a plan shown as its goal, or a plan saved in the planner.
  hasGoal: { type: Boolean, default: false },
})

const HIDE = 'onboard-claimed'
const DISCORD = 'onboard-discord'
const { user } = useAuth()
const formatNum = (n) => Number(n || 0).toLocaleString('en-US')

const hidden = ref(hasMark(HIDE))
const discordDone = ref(hasMark(DISCORD))
const refreshMarks = () => {
  hidden.value = hasMark(HIDE)
  discordDone.value = hasMark(DISCORD)
}
onMounted(() => window.addEventListener(SYNCED_EVENT, refreshMarks))
onBeforeUnmount(() => window.removeEventListener(SYNCED_EVENT, refreshMarks))

const goalDone = computed(() => props.hasGoal)
const alertsOn = computed(() => user.value?.settings?.emailAlerts === true)
const emailVerified = computed(() => user.value?.emailVerified !== false)
const doneCount = computed(() => [goalDone.value, alertsOn.value, discordDone.value].filter(Boolean).length)
const allDone = computed(() => doneCount.value === 3)
// Hidden for good, or finished (it stays up for the rest of this visit, so the last tick is seen, and is gone next time).
const visible = computed(() => !hidden.value)
let finishedMarked = false
const markFinished = () => {
  if (allDone.value && !finishedMarked) {
    finishedMarked = true
    addMark(HIDE)
    track('onboard_claimed', { action: 'finished' })
  }
}

const savingAlerts = ref(false)
const alertsError = ref('')
async function setAlerts(on) {
  savingAlerts.value = true
  alertsError.value = ''
  try {
    await authApi.saveSettings({ emailAlerts: on })
    if (user.value) user.value.settings = { ...(user.value.settings || {}), emailAlerts: on }
    track('onboard_claimed', { action: on ? 'alerts_on' : 'alerts_off' })
    markFinished()
  } catch {
    alertsError.value = 'Could not save that. Check your connection and try again.'
  } finally {
    savingAlerts.value = false
  }
}
const turnOnAlerts = () => setAlerts(true)
const turnOffAlerts = () => setAlerts(false)

function joinDiscord() {
  track('onboard_claimed', { action: 'discord' })
  addMark(DISCORD)
  discordDone.value = true
  markFinished()
}
function hide() {
  track('onboard_claimed', { action: 'hide' })
  addMark(HIDE)
  hidden.value = true
}
</script>
