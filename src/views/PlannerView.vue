<template>
  <div class="planner">
    <!-- /planner with plans: your plans, each linking to its own address -->
    <PlannerOverview v-if="showOverview" class="pl-page" :plans="overviewPlans" :players="planPlayerList" :viewer="ownName" v-model:filter="planFilter" :progress="overviewProgress" :summaries="overviewSummaries" :progress-loading="progressLoading" @duplicate="duplicateSaved" @start="setPlanStart" @delete="deleteSaved" />

    <!-- No plan yet: the player, then a recommended plan or a skill to start from -->
    <template v-else-if="showStart">
      <!-- The way back, where the plan pages have it -->
      <div v-if="mode === 'new' && hasMyPlan" class="pl-crumb"><RouterLink class="hero-back" :to="{ name: 'planner' }">← My plan</RouterLink></div>
      <section class="planner-top is-start is-flat pl-page">
        <div class="pt-head-row">
          <div class="pt-head">
            <div class="pt-title">
              <h1>What are you working towards?</h1>
            </div>
          </div>
          <PlannerPlayerBox
            compact
            :username="smartOpen ? '' : username"
            :player="player"
            :editing="editingPlayer"
            :looking-up="lookingUp"
            :lookup-error="smartOpen ? '' : lookupError"
            :suggestions="smartOpen ? [] : suggestions"
            @update:username="(v) => !smartOpen && (username = v)"
            :show-recent="searchFocused && !smartOpen && !username.trim()"
            @submit="loadPlayer({ typed: true })"
            @change="startChangePlayer"
            @cancel="editingPlayer = false"
            @pick="pickSuggestion"
            @focus="searchFocused = true"
            @blur="onSearchBlur"
          >
            <!-- Once the account has been settled on the page below, it is one small option that belongs to the player -->
            <template v-if="setupSeen" #account>
              <AccountMenu :account="accountNow" :detected="detectedBuild" :player-label="player?.displayName || ''" @change="applyAccountPatch" />
            </template>
            <template #hint>
              <p class="pt-hint pt-hint-start">
                <template v-if="lookingUp">Loading stats…</template>
                <button v-else-if="editingPlayer && player" class="btn-text" type="button" @click="editingPlayer = false">Cancel</button>
                <template v-else>No sign-up needed</template>
              </p>
            </template>
          </PlannerPlayerBox>
        </div>
      </section>

      <PlannerStart
        ref="startRef"
        class="pl-page"
        :memory="startMemory"
        :account="accountNow"
        :skills="player?.latest?.skills || null"
        :has-player="!!player?.latest"
        :player-label="player?.displayName || ''"
        :hours-per-day="hoursPerDay"
        :global-strategy="globalStrategy"
        :gp-value="gpValue"
        :estimate="skillEstimate"
        @use="startFromPlan"
        @open="(r) => startFromPlan(r, { save: false })"
        :initial-type="startType"
        :initial-query="startQuery"
        @build="startFromTray"
        @smart="startSmart"
        @smart-open="(open) => (smartOpen = open)"
        @account="applyAccountPatch"
        @hours="setHours"
      >
        <!-- The same name box as at the top of the page, for the Smart Planner window that covers it -->
        <template #name-box>
          <PlannerPlayerBox
            v-model:username="username"
            :player="player"
            :editing="editingPlayer"
            :looking-up="lookingUp"
            :lookup-error="lookupError"
            :suggestions="suggestions"
            :show-recent="smartFocused && !username.trim()"
            @submit="loadPlayer({ typed: true })"
            @change="startChangePlayer"
            @cancel="editingPlayer = false"
            @pick="pickSuggestion"
            @focus="smartFocused = true"
            @blur="onSmartBlur"
          />
        </template>
      </PlannerStart>
    </template>

    <!-- An address for a plan that is not on this device or account -->
    <section v-else-if="mode === 'plan' && planMissing" class="card po-missing">
      <h1>We could not find that plan</h1>
      <p>Plans are saved in this browser, or on your account when you are logged in. It may have been deleted, or it may be saved on another device.</p>
      <div class="po-missing-actions">
        <RouterLink class="btn btn-primary" :to="{ name: 'planner' }">My plan</RouterLink>
        <RouterLink v-if="!loggedIn" class="btn btn-ghost" :to="{ name: 'login', query: { next: route.fullPath } }">Log in</RouterLink>
      </div>
    </section>
    <section v-else-if="!showPlan" class="card po-missing" aria-live="polite"><p>Loading your plan…</p></section>

    <!-- The finished plan: clean and read-only -->
    <template v-else>
      <PlannerHero :name="readyName || 'My training plan'" :back-to="mode === 'new' ? null : { name: 'planner' }" :search-back="mode === 'new'" @back="backToSearch" :player="player" :strategy-label="strategyName" :hours-per-day="hoursPerDay" :goal-count="goals.length" :tailored="tailoredText" @settings="openSettings()">
        <template #actions><PlannerSavedPlans v-bind="savedPlansProps" hide-switcher v-on="savedPlansOn" /></template>
        <template #summary>
          <PlanPurpose v-if="smartProfile && plans.length" :profile="smartProfile" :plans="plans" :timeline="timeline" />
          <PlanPicks v-if="picks" :picks="picks" :goals="goals" :live-goals="liveGoals" />
          <PlannerFinishLine v-if="!progress" :timeline="timeline" :hours-per-day="hoursPerDay" @see-route="scrollToPath" @see-skill="goToSkill" />
        </template>
        <!-- A plan that does not know who it is for yet: say what adding a name gives you, with one clear button -->
        <div v-if="template && templatePending" class="callout callout-name" role="status">
          <div class="callout-text">
            <b>Make this plan yours</b>
            <span>Right now every skill starts at level 1. Enter your RuneScape name and the plan uses your real levels, tracks your progress, and shows how long it will really take.</span>
          </div>
          <!-- The same name box as everywhere else: recent players, typeahead, and a new name is added and loaded in one step -->
          <div class="callout-box">
            <PlannerPlayerBox
              :popover="false"
              v-model:username="username"
              :player="player"
              :editing="editingPlayer"
              :looking-up="lookingUp"
              :lookup-error="lookupError"
              :suggestions="suggestions"
              :show-recent="claimFocused && !username.trim()"
              @submit="loadPlayer({ typed: true })"
              @change="startChangePlayer"
              @cancel="editingPlayer = false"
              @pick="pickSuggestion"
              @focus="claimFocused = true"
              @blur="onClaimBlur"
            />
          </div>
          <button class="callout-x" type="button" aria-label="Dismiss" title="Dismiss" @click="template = null">✕</button>
        </div>
        <div v-else-if="template && !template.recommendedId && !template.smart" class="ps-template" role="status">
          <span>Using <b>{{ template.name }}</b><template v-if="template.rsn"> by {{ template.rsn }}</template>. Every goal now starts from your current stats. Nothing of the original player's progress was copied.</span>
          <button class="btn-text" type="button" @click="template = null">Dismiss</button>
        </div>
        <PlanCredit v-if="origin" :origin="origin" />
        <!-- Stats that look like a skiller, pure or zerker, on a plan made as a main account: offer the build, so combat and fights are left out -->
        <div v-if="buildHint" class="ps-template" role="status">
          <span>Your stats look like a <b>{{ buildHint.label }}</b>. Plan as one {{ buildHint.text }}.</span>
          <span class="ps-hint-actions">
            <button class="btn btn-ghost" type="button" @click="acceptBuildHint">Plan as a {{ buildHint.short }}</button>
            <button class="btn-text" type="button" @click="dismissBuildHint">Not now</button>
          </span>
        </div>
        <!-- Once the plan is saved (in this browser) and there is no name prompt to answer: where an account would keep it -->
        <p v-if="!loggedIn && currentPlanId && !(template && templatePending)" class="ps-account" role="status">
          Saved in this browser. <RouterLink :to="{ name: 'signup', query: { next: route.fullPath } }">Create a free account</RouterLink> to keep it on every device and track your progress.
        </p>
        <TrackerLink v-if="goals.length" :unconfirmed="routeIssues.blocked + routeIssues.unconfirmed" place="plan" />
        <p v-if="routeIssues.blocked" class="gb-alert" role="status">
          <span>⚠ {{ routeIssues.blocked }} skill{{ routeIssues.blocked === 1 ? '' : 's' }} use a method you may be missing a requirement for.</span>
          <button class="btn-text" type="button" aria-haspopup="dialog" @click="reviewRequirements">Review requirements</button>
        </p>
      </PlannerHero>
      <PlannerRequirementsModal v-if="showRequirements" :skills="blockedRoutes" @close="showRequirements = false" />

      <!-- The pace chart first, then every skill's steps -->
      <PlannerProgress
        v-if="progress"
        :progress="progress"
        :gp-made="gpMade"
        :finish="finishInfo"
        :updated-at="player?.latest?.capturedAt || ''"
        :baseline-at="statsAt || ''"
        :start="startInfo"
        :goal-skills="goals.map((g) => g.skill)"
        :can-start="!!currentSaved"
        @start="(mode, at) => setPlanStart(currentPlanId, mode, at)"
        :today="gainedTodayNow"
        :hours-per-day="hoursPerDay"
        :projection="shownProjection"
        :series="series"
        :plan-name="readyName"
        :share-link="paceShareLink"
        :player-name="player?.displayName || ''"
        :focus="focusIdx >= 0 ? focusSkill : ''"
        @focus="(skill) => (focusSkill = skill)"
        @rebase="refreshFromPlayer"
      />

      <PlannerNext :items="nextItems" :levels="levelDates" :hours-per-day="hoursPerDay" />

      <div id="plan-path"><PlannerPath ref="pathRef" :goals="goals" :plans="plans" :done-routes="doneRoutes" :entries="timeline.entries" :progress="progress" :strategy-label="strategyName" :plan-id="currentPlanId" :highlight="pathOpen" :edit-skill="editSkill" @remove="removeSkillFromMenu" @edit="(skill) => openSkillEditor(skill)" @cancel="cancelSkillEditor" @patch="patchGoalBySkill" @add="openAdd()" @reorder="reorderTo" @reorder-all="applyOrder" :has-player="!!player?.latest" :player-label="player?.displayName || ''">
          <template #editor="{ goal: g, index: i }">
            <PlannerSkillEditor
              :goal="g"
              :plan="plans[i]"
              :compare="compareFor(i)"
              :global-strategy="globalStrategy"
              :gp-value="gpValue"
              :index="i"
              :count="goals.length"
              :live-goal="liveGoals[i]"
              :done-route="doneRoutes[i]"
              :route-choices="routeChoices[i]"
              :saved="!!currentPlanId"
              :hiscore-xp="player?.latest ? playerXp(g.skill) : null"
              :initial-tab="editTab"
              @patch="(patch) => patchGoal(i, patch)"
              @pick="(id) => pickRoute(i, id)"
              @remove="removeSkill(i)"
              @done="closeSkillEditor"
              @cancel="cancelSkillEditor"
            />
          </template>
          <!-- The planner's own player box inside the Smart order window: recent players, suggestions, Enter to load -->
          <template #name-box>
            <PlannerPlayerBox
              v-model:username="username"
              :player="null"
              :looking-up="lookingUp"
              :lookup-error="lookupError"
              :suggestions="suggestions"
              :show-recent="searchFocused && !username.trim()"
              @submit="smartOrderLookup"
              @pick="smartOrderPick"
              @focus="searchFocused = true"
              @blur="onSearchBlur"
            >
              <template #hint><p class="pt-hint">{{ lookingUp ? 'Loading stats…' : 'Press Enter to load your stats' }}</p></template>
            </PlannerPlayerBox>
          </template>
        </PlannerPath></div>
    </template>

    <!-- Leaving the planner with a plan that is not saved: the site's own window, not the browser's -->
    <ConfirmDelete :open="!!leaveTo" title="Leave without saving?" :name="currentPlanName || 'This plan'" :text="leaveText" cancel-label="Keep editing" confirm-label="Leave without saving" @cancel="leaveTo = null" @confirm="confirmLeave" />
    <ConfirmDelete :open="!!skillToDelete" title="Delete this skill?" :name="skillToDelete" :text="currentPlanId ? 'will be removed from this plan, with its route and quest choices. The plan saves right away, so this cannot be undone.' : 'will be removed from this plan, with its route and quest choices.'" cancel-label="Keep skill" confirm-label="Delete skill" @cancel="skillToDelete = ''" @confirm="confirmRemoveSkill" />
    <PlannerPlanSettings v-if="showSettings" :name="currentPlanName" :strategy="globalStrategy" :strategies="STRATEGY_OPTIONS" :hours-per-day="hoursPerDay" :min-hours="MIN_HOURS" :max-hours="MAX_HOURS" :members="members" :iron="iron" :iron-kind="ironKind" :world="world" :build="build" :detected="detectedBuild" :goal-skills="goals.map((g) => g.skill)" :profile="profileOption" :can-start="!!currentSaved" :started-at="startInfo?.startedAt || ''" :start-manual="!!startInfo?.manual" @save="saveSettings" @close="closeSettings" @smart-order="openSmartOrder">
      <template #player>
        <PlannerPlayerBox
          :popover="false"
          v-model:username="username"
          :player="player"
          :editing="editingPlayer"
          :looking-up="lookingUp"
          :lookup-error="lookupError"
          :suggestions="suggestions"
          :show-recent="searchFocused && !username.trim()"
          @submit="loadPlayer({ typed: true })"
          @change="startChangePlayer"
          @cancel="editingPlayer = false"
          @pick="pickSuggestion"
          @focus="searchFocused = true"
          @blur="onSearchBlur"
        />
      </template>
    </PlannerPlanSettings>
    <SharePlanModal v-if="sharing" :plan="sharing" :live="sharingLive" :auto-publish="sharingAuto" @close="sharing = null" />
    <PlannerAddGoal v-if="showAdd" :initial-skill="addSkill" :player="player" :existing-skills="goals.map((g) => g.skill)" :global-strategy="globalStrategy" :gp-value="gpValue" :blocked-method-ids="blockedIds" :done-quest-ids="doneQuestIds" :members="members" :iron="iron" :build="build" :iron-kind="ironKind" :world="world" @add="addGoalFrom" @quest="addQuestLevels" @close="showAdd = false" />
  </div>
</template>

<script setup>
import '@/assets/css/shared-planner+player-detail+3more.css'
import '@/assets/css/planner+player-detail.css'
import '@/assets/css/shared-item+planner+4more.css'
import '@/assets/css/planner+skill-calculator+skill-goal.css'
import '@/assets/css/shared-dashboard+planner+2more.css'
import '@/assets/css/shared-dashboard+planner+4more.css'
import '@/assets/css/requirements.css'
import '@/assets/css/planner.css'
import '@/assets/css/planner+player-detail+shared-plan.css'
import '@/assets/css/dashboard+planner.css'
import '@/assets/css/plan-top.css'
import { offerAccountAfterSave } from '@/composables/useSavePrompt'
import { computed, nextTick, onBeforeUnmount, onMounted, provide, ref, watch } from 'vue'
import { onBeforeRouteLeave, useRoute, useRouter } from 'vue-router'
import PlannerSkillEditor from '@/components/planner/PlannerSkillEditor.vue'
import PlannerNext from '@/components/planner/PlannerNext.vue'
import PlannerPlanSettings from '@/components/planner/PlannerPlanSettings.vue'
import ConfirmDelete from '@/components/ConfirmDelete.vue'
import { smartOrder, smartOrderGoals } from '@/utils/smartOrder'
import { requirementsFor } from '@/data/methodRequirements'
import { GOALS, planFromProfile } from '@/utils/smartPlanner'
import { describeProfile } from '@/utils/smartProfile'
import PlanCredit from '@/components/planner/PlanCredit.vue'
import { planBadge, planStatus } from '@/utils/dashboard'
import { profileEntry } from '@/utils/profilePrefs'
import PlannerStart from '@/components/planner/PlannerStart.vue'
import PlannerOverview from '@/components/planner/PlannerOverview.vue'
import { SYNCED_EVENT } from '@/utils/accountData'
import PlannerHero from '@/components/planner/PlannerHero.vue'
import PlanPurpose from '@/components/planner/PlanPurpose.vue'
import PlannerRequirementsModal from '@/components/planner/PlannerRequirementsModal.vue'
import PlannerPath from '@/components/planner/PlannerPath.vue'
import PlannerPlayerBox from '@/components/planner/PlannerPlayerBox.vue'
import { buildSteps, withCompleted } from '@/utils/planSteps'
import { planNext, planLevels } from '@/utils/planNext'
import PlannerAddGoal from '@/components/planner/PlannerAddGoal.vue'
import PlannerFinishLine from '@/components/planner/PlannerFinishLine.vue'
import PlanPicks from '@/components/planner/PlanPicks.vue'
import { cleanPicks } from '@/utils/planPicks'
import PlannerProgress from '@/components/planner/PlannerProgress.vue'
import { recommendedPlans, planTitle } from '@/utils/recommendedPlans'
import SharePlanModal from '@/components/planner/SharePlanModal.vue'
import { sharedPlansApi } from '@/api/sharedPlans'
import { recordPlanEvent, recordProfilePlanEvent } from '@/utils/planEvents'
import { goalsApi } from '@/api/goals'
import { useAuth, waitForAuth } from '@/composables/useAuth'
import { dropProfilePlan, useProfilePlan } from '@/composables/useProfilePlan'
import { useRequirements } from '@/composables/useRequirements'
import { useDoneQuests } from '@/composables/useDoneQuests'
import { useItemGoals } from '@/composables/useItemGoals'
import { usePlanTray } from '@/composables/usePlanTray'
import { plannerRequirementContext } from '@/composables/plannerRequirementContext'
import { blockedMethodIds, methodAvailability } from '@/utils/requirements'
import { TRAINING_METHODS } from '@/data/trainingMethods'
import { usePlayHours } from '@/composables/usePlayHours'
import TrackerLink from '@/components/planner/TrackerLink.vue'
import { planPlayers, plansFor } from '@/utils/planScope'
import PlannerSavedPlans from '@/components/planner/PlannerSavedPlans.vue'
import { usePlayersStore } from '@/stores/players'
import { playersApi } from '@/api/players'
import { recordRecent } from '@/composables/useRecentPlayers'
import { useRivals } from '@/composables/useRivals'
import { useToast } from '@/composables/useToast'
import { setPageMeta } from '@/utils/pageMeta'
import { track } from '@/utils/analytics'
import { SKILL_NAMES } from '@/utils/osrsSkills'
import {
  planGoal,
  planTotals,
  compareStrategies,
  levelAtXp,
  xpAtLevel,
  MAX_XP,
  AUTO_FAST,
  AUTO_CHEAP,
  AUTO_BALANCED,
  AUTO_AFK,
  GLOBAL_STRATEGY,
  GLOBAL_STRATEGIES,
  DEFAULT_GP_VALUE,
  formatNum,
  formatHours,
  formatGp,
  encodePlan,
  planQuery,
  decodePlan,
  suggestedQuests,
  methodFamily,
  familiesFor,
  routeOverrides,
  withRouteOverrides,
  cleanOverrides,
  goalCustomFields,
} from '@/utils/planner'
import { goalsCode } from '@/utils/goalsCode'
import { freeMethodIds } from '@/utils/membership'
import AccountMenu from '@/components/planner/AccountMenu.vue'
import { useAccountSetupSeen } from '@/composables/useAccountSetupSeen'
import { useProfileSettings } from '@/composables/useProfileSettings'
import { plannerAccountContext } from '@/composables/plannerAccountContext'
import { applyRules, detectBuild, isLocked, nextMilestone, questFitsBuild, skillCap, startLevel } from '@/utils/builds'
import { buildOf, cleanBuild, cleanIronKind, cleanWorld } from '@/data/builds'
import { buildPref, ironKindPref, ironPref, membersPref, setIronMode, useAccountType, worldPref } from '@/composables/useAccountType'
import { ironStrategy } from '@/utils/ironman'
import { referrerSource } from '@/utils/shareEvents'
import { getQuest, plannedQuestReqIds } from '@/data/quests'
import { goalsForLevels, questRequirements } from '@/utils/requirementPlan'
import {
  STRATEGY_LABELS,
  resolveGoal,
  buildTimeline,
  buildProgress,
  summarizePlan,
  projectFinish,
  paceSeries,
  gainedToday,
  liveGoalFor,
  listSavedPlans,
  snapshotPlan,
  savePlan,
  planFingerprint,
  deletePlan,
  renamePlan,
  duplicatePlan,
  patchPlan,
  validatePlan,
  cleanOrigin,
} from '@/utils/plannerTools'
import { planStartInfo } from '@/utils/planStart'
import { useLivePrices } from '@/composables/useLivePrices'
import { priceVersion } from '@/utils/priceBook'
import { activeBoosts } from '@/utils/xpBoostContext'


// The Grand Exchange prices behind every gp figure on this page.
useLivePrices()
const store = usePlayersStore()
const route = useRoute()
// The items being chased (they are part of "My plan"), and what has been picked on the start page.
const { goals: itemGoals } = useItemGoals()
const tray = usePlanTray()
const router = useRouter()
const { showToast } = useToast()

setPageMeta({
  title: 'OSRS Account Planner & XP Calculator',
  description:
    'Plan your Old School RuneScape skill goals. Calculate XP remaining, training hours, and GP costs using your OSRS username. Free OSRS account planner.',
  path: '/planner',
})

const STORAGE_KEY = 'tickgains-planner-v1'
const STRATEGY_HINTS = {
  [AUTO_FAST]: 'Minimises training time, whatever it costs.',
  [AUTO_CHEAP]: 'Minimises net gp spent, even if it is slower.',
  [AUTO_BALANCED]: 'A middle ground between speed and cost: not the slowest route, not the most expensive.',
  [AUTO_AFK]: 'Less focused play.',
}

// --- Player -----------------------------------------------------------------
const username = ref('')
const player = ref(null)
const editingPlayer = ref(false)
const lookingUp = ref(false)
const lookupError = ref('')

function startChangePlayer() {
  editingPlayer.value = true
  username.value = ''
  lookupError.value = ''
}

const searchFocused = ref(false)
// The Smart Planner window has a name box of its own: its focus is kept apart, and while it is open the box behind it stays quiet.
const smartFocused = ref(false)
const smartOpen = ref(false)
// Typeahead: partial, case-insensitive matches among already-tracked players.
const suggestions = ref([])
let suggestTimer = null
watch(username, (q) => {
  clearTimeout(suggestTimer)
  const term = (q || '').trim()
  if (term.length < 2 || (player.value && term.toLowerCase() === player.value.displayName.toLowerCase())) {
    suggestions.value = []
    return
  }
  suggestTimer = setTimeout(async () => {
    try {
      const rows = await playersApi.search(term, { both: true })
      if ((username.value || '').trim() === term) suggestions.value = rows
    } catch {
      suggestions.value = []
    }
  }, 250)
})
// Leaving the box with a name in it loads that player, so stats arrive without a button. Clicking a suggestion or a plan is handled
// by its own click (a load already under way is waited for, never started twice).
function onSmartBlur() {
  smartFocused.value = false
  if (!goals.value.length && !player.value && username.value.trim().length > 1 && !suggestions.value.length) setTimeout(() => !suggestions.value.length && loadTyped(), 150)
}
// The name box in the "Make this plan yours" note: leaving it with a name typed loads that player (the plan then uses their stats).
const claimFocused = ref(false)
function onClaimBlur() {
  claimFocused.value = false
  if (!player.value && username.value.trim().length > 1 && !suggestions.value.length) setTimeout(() => !suggestions.value.length && !player.value && loadTyped(), 150)
}
function onSearchBlur() {
  searchFocused.value = false
  if (!goals.value.length && !player.value && username.value.trim().length > 1 && !suggestions.value.length) setTimeout(() => !suggestions.value.length && loadTyped(), 150)
}
function pickSuggestion(sg) {
  track('search_suggestion_selected', { source: 'planner' })
  // A name with both characters: the row picked (a suggestion or a recent one) says which one the plan is for.
  suggestions.value = []
  username.value = sg.displayName
  if (sg.hasBoth) setWorld(sg.mode === 'hardcore' ? 'hardcore' : 'normal')
  loadTyped({ force: true })
}

const sameName = (a, b) => String(a || '').toLowerCase().replace(/[\s_-]+/g, '') === String(b || '').toLowerCase().replace(/[\s_-]+/g, '')
// Searching for a player other than the one the plan on screen belongs to (the loaded player, or the player a saved plan was made
// for) drops that plan. Goals entered by hand with no player behind them are kept. On an empty planner, the first player searched
// for gets their own latest plan.
function shouldSwitchPlayer(previous, found) {
  if (previous && !sameName(previous.username, found.username)) return true
  if (currentPlanId.value && openPlanIsForSomeoneElse(found)) return true
  return !previous && !goals.value.length
}
function openPlanIsForSomeoneElse(found) {
  const saved = savedPlans.value.find((p) => p.id === currentPlanId.value)
  const rsn = saved?.player?.rsn
  return !!rsn && !sameName(rsn, found.username) && !sameName(rsn, found.displayName)
}
// Searching for a different player starts over for that player: the old plan is cleared (it stays in Saved plans, if it was
// saved), then that player's most recent saved plan opens, or the planner is left blank with recommended plans to start from.
async function switchPlanToPlayer(found) {
  const was = currentPlanName.value
  goals.value = []
  currentPlanId.value = ''
  currentPlanName.value = ''
  unsavedShareId.value = ''
  template.value = null
  templatePending.value = false
  expanded.value = new Set()
  statsAt.value = found.latest.capturedAt
  track('planner_player_switched', { hadPlan: !!was })
  const theirs = savedPlans.value.find((p) => p.player?.rsn && (sameName(p.player.rsn, found.username) || sameName(p.player.rsn, found.displayName)))
  if (theirs) {
    await loadSaved(theirs, { silent: true })
    showToast(`Opened "${theirs.name}" for ${found.displayName}.`)
  } else {
    showToast(`Now planning for ${found.displayName}.${was ? ` "${was}" is still in Saved plans.` : ''}`)
  }
}
// `typed` is true when the user searched for this name; restoring a saved plan loads the player without it.
async function loadPlayer({ typed = false } = {}) {
  suggestions.value = []
  const name = username.value.trim()
  if (!name) return
  // OSRS names: 1-12 letters, digits, spaces, hyphens or underscores.
  if (!/^[A-Za-z0-9 _-]{1,12}$/.test(name)) {
    lookupError.value = 'Usernames are 1–12 characters: letters, numbers, spaces, hyphens or underscores.'
    return
  }
  lookingUp.value = true
  lookupError.value = ''
  track('player_search', { player: name, source: 'planner', username_length: name.length })
  try {
    // Read this name afresh, so the plan starts from the newest tracked XP.
    await store.loadPlayer(name)
    const find = () => store.players.find((p) => p.username.toLowerCase() === name.toLowerCase())
    // Existing TickGains players load straight from the database; unknown ones are added through the
    // normal tracking flow (Hiscores lookup + history import), so searching here also starts tracking them.
    const wasNew = !find()
    if (wasNew) {
      await store.addPlayer(name)
      track('player_added', { source: 'planner', is_new_player: true, player: name, player_name: name })
    }
    let found = find()
    // A name that only exists on Hardcore Worlds is tracked as that character (see the server's addPlayer): plan for it on Hardcore Worlds.
    if (!found) {
      found = store.hardcorePlayers.find((p) => p.username.toLowerCase() === name.toLowerCase())
      if (found) world.value = 'hardcore'
    }
    track('planner_player_loaded', { result: wasNew ? 'new' : 'existing' })
    if (!found?.latest) throw new Error('No stats found for that player yet.')
    const previous = player.value
    // A profile the account owns brings its own settings (members or free-to-play, ironman, hours a day) to a new plan, or to a plan started for
    // that player; a plan that is already saved keeps its own.
    const own = !currentPlanId.value && (!goals.value.length || (typed && shouldSwitchPlayer(previous, found))) ? profileEntry(found.displayName) : null
    if (own) {
      if (typeof own.members === 'boolean') members.value = own.members
      if (typeof own.iron === 'boolean') iron.value = own.iron
      if (own.build) build.value = own.build
      if (own.ironKind) ironKind.value = own.ironKind
      if (own.world) world.value = own.world
      if (own.hours) hoursPerDay.value = own.hours
    }
    player.value = found
    if (typed) {
      // Someone looked up on the start screen who is not you: kept until you go back to yourself.
      viewingName = goals.value.length ? '' : sameName(found.displayName, ownName.value) ? '' : found.displayName
      recordRecent(found)
      // The planner's box asks for "your username": the first one typed becomes the visitor's player, so the dashboard is about them.
      adoptMe(found.displayName)
    }
    username.value = found.displayName
    editingPlayer.value = false
    if (templatePending.value) personalizeTemplate()
    // Searching for a different player (or for the first player on an empty planner): start over for them.
    else if (typed && shouldSwitchPlayer(previous, found)) await switchPlanToPlayer(found)
    // Goals keep the stats they were created with, and progress is measured from them.
    else if (!goals.value.length) statsAt.value = found.latest.capturedAt
    // A saved plan only stays open for the player it was made for. Looking at anyone else (a link from their profile, say)
    // shows the goals as an unsaved plan rather than as the saved one.
    if (currentPlanId.value && openPlanIsForSomeoneElse(found)) {
      currentPlanId.value = ''
      currentPlanName.value = ''
    }
    // A plan from a link that does not say when it started: if every goal starts exactly at this player's current XP, it was
    // made from these stats, so tracking can begin from them.
    else if (!statsAt.value && goals.value.every((g) => g.currentXp === found.latest.skills?.[g.skill]?.xp)) statsAt.value = found.latest.capturedAt
  } catch (err) {
    lookupError.value = err?.message || 'Could not find that player on the OSRS Hiscores.'
    track('player_search_result', { source: 'planner', result: 'error' })
  } finally {
    lookingUp.value = false
  }
}

const { adoptMe } = useRivals()
const playerXp = (skill) => player.value?.latest?.skills?.[skill]?.xp ?? null

// --- Plan state ---------------------------------------------------------------
const goals = ref([])
// Hours a day starts as the last amount the person chose, so a new plan never goes back to a default.
const { playHours, setPlayHours } = usePlayHours()
const hoursPerDay = ref(playHours())
// Free-to-play (false) or members: a free-to-play plan trains with free methods only (see utils/membership.js).
const { setMembersPref, setIronPref, setBuildPref, setIronKindPref, setWorldPref } = useAccountType()
// A new plan starts with the account type last chosen anywhere on the site.
const members = ref(membersPref())
// An ironman plan leaves gp out and starts from the cheapest routes (see utils/ironman.js). What is on screen follows the plan open now.
const iron = ref(ironPref())
// What kind of account it is (a level 3 skiller, a pure...) and what kind of ironman: they decide which skills, methods and quests the plan may use
// (see utils/builds.js). Like the two above they start from the last choice made anywhere on the site.
const build = ref(buildPref())
const ironKind = ref(ironKindPref())
// Hardcore Worlds (one life, see data/builds.js): 'hardcore' or 'normal'. A Hardcore Worlds character is a main account, so never together with ironman.
const world = ref(worldPref())
const accountRules = () => ({ members: members.value, build: build.value, iron: iron.value, ironKind: ironKind.value, world: world.value })
// The same, for the start page and the account option at the top.
const accountNow = computed(() => accountRules())
const { seen: setupSeen, markSeen: markSetupSeen } = useAccountSetupSeen()
// A choice about the account is kept for the player it is for when that player is one of your profiles (each can have its own settings, also on the account
// page); otherwise it becomes the default for new plans.
const profileSettings = useProfileSettings()
function rememberAccount(patch) {
  const name = player.value?.displayName
  if (name && profileEntry(name)) return profileSettings.set(name, patch)
  if ('members' in patch) setMembersPref(patch.members)
  if ('iron' in patch) setIronPref(patch.iron)
  if ('ironKind' in patch) setIronKindPref(patch.ironKind)
  if ('world' in patch) setWorldPref(patch.world)
  if ('build' in patch) setBuildPref(patch.build)
}
// The start page and the account option report choices as small patches: { build: 'skiller' }.
function applyAccountPatch(patch) {
  if ('members' in patch) setMembers(patch.members)
  if ('iron' in patch) setIron(patch.iron)
  if ('ironKind' in patch) setIronKind(patch.ironKind)
  if ('world' in patch) setWorld(patch.world)
  if ('build' in patch) setBuild(patch.build)
}
// A Hardcore Worlds plan starts from the Hardcore Worlds character's stats when the name has one, and a normal plan from the normal character's.
// (Both are tracked players with the same name, so this only swaps which one the page reads.)
async function useWorldStats() {
  const p = player.value
  if (!p) return
  if (world.value === 'hardcore' && p.mode !== 'hardcore') {
    try {
      const { character } = await playersApi.hardcore(p.id)
      if (!character) return
      if (!store.hardcorePlayers.some((x) => x.id === character.id)) await store.loadPlayer(p.username)
      const hc = store.hardcorePlayers.find((x) => x.id === character.id)
      if (hc?.latest && world.value === 'hardcore' && player.value?.id === p.id) {
        player.value = hc
        showToast(`Using ${hc.displayName}'s Hardcore Worlds stats.`)
      }
    } catch {
      // No Hardcore Worlds stats right now: the plan keeps the normal character's.
    }
  } else if (world.value !== 'hardcore' && p.mode === 'hardcore') {
    const main = store.players.find((x) => x.username.toLowerCase() === p.username.toLowerCase())
    if (main) player.value = main
  }
}
watch([world, () => player.value?.id], useWorldStats)
// The goals made to fit the account: locked skills dropped, targets held at the build's caps, methods cut to what the account may use. `prev` is the
// rules they were last given, so a change can undo what it set before.
const applyAccountRules = (list, prev = null) => applyRules(list, accountRules(), prev, freeMethodIds)
// The build the loaded player's stats already look like (a level 3 skiller, a pure...), offered in the plan settings.
const detectedBuild = computed(() => {
  const skills = player.value?.latest?.skills
  if (!skills) return null
  const levels = {}
  for (const name of SKILL_NAMES) if (Number.isFinite(skills[name]?.level)) levels[name] = skills[name].level
  return detectBuild(levels)
})
// A plan open for a player whose stats look like a build the plan is not set to: offered once, in the plan itself (the account menu only shows it
// when opened), and remembered when dismissed so it does not come back for that player.
const HINT_KEY = 'tickgains-build-hint-dismissed'
const hintDismissed = ref([])
try {
  const raw = JSON.parse(localStorage.getItem(HINT_KEY) || '[]')
  if (Array.isArray(raw)) hintDismissed.value = raw.filter((x) => typeof x === 'string').slice(-50)
} catch {
  /* no storage: the hint can come back, which is harmless */
}
const buildHint = computed(() => {
  const found = detectedBuild.value
  const p = player.value
  if (!found || !p || found === build.value || !goals.value.length || template.value) return null
  const key = `${String(p.username || '').toLowerCase()}:${found}`
  if (hintDismissed.value.includes(key)) return null
  const b = buildOf(found)
  const text = b.noFights ? 'to leave out combat skills and any quest or method that needs a fight' : `so ${String(b.planNote || '').replace(/\.$/, '')} and the quests and methods that would break it are left out`
  return { key, build: found, label: b.label.toLowerCase().replace(/^any build$/, 'main'), short: b.short.toLowerCase(), text }
})
function acceptBuildHint() {
  if (!buildHint.value) return
  track('planner_build_hint', { build: buildHint.value.build, action: 'accept' })
  setBuild(buildHint.value.build, { remember: false })
}
function dismissBuildHint() {
  if (!buildHint.value) return
  track('planner_build_hint', { build: buildHint.value.build, action: 'dismiss' })
  hintDismissed.value = [...hintDismissed.value, buildHint.value.key].slice(-50)
  try {
    localStorage.setItem(HINT_KEY, JSON.stringify(hintDismissed.value))
  } catch {
    /* kept for this visit only */
  }
}
// Tells the person which goals a change took out of the plan (a locked skill cannot be planned).
function noteDropped(before, after, why) {
  const gone = before.filter((g) => !after.some((a) => a.skill === g.skill)).map((g) => g.skill)
  if (gone.length) showToast(`${gone.join(', ')} ${gone.length === 1 ? 'was' : 'were'} taken out of the plan: ${why}.`)
}
watch(iron, (v) => setIronMode(v), { immediate: true })
onBeforeUnmount(() => setIronMode(null))
function setIron(value) {
  const prev = accountRules()
  iron.value = value === true
  rememberAccount({ iron: iron.value })
  // A Hardcore Worlds character is a main account: choosing ironman leaves it.
  if (iron.value && world.value === 'hardcore') {
    world.value = 'normal'
    rememberAccount({ world: 'normal' })
  }
  if (iron.value) globalStrategy.value = ironStrategy(globalStrategy.value)
  goals.value = applyAccountRules(goals.value, prev)
  track('planner_ironman', { iron: iron.value })
}
function setIronKind(value) {
  const prev = accountRules()
  ironKind.value = cleanIronKind(value)
  rememberAccount({ ironKind: ironKind.value })
  goals.value = applyAccountRules(goals.value, prev)
  track('planner_iron_kind', { kind: ironKind.value })
}
function setMembers(value) {
  const prev = accountRules()
  const before = goals.value
  members.value = value !== false
  rememberAccount({ members: members.value })
  // Hardcore Worlds are members-only: going free-to-play leaves them.
  if (!members.value && world.value === 'hardcore') {
    world.value = 'normal'
    rememberAccount({ world: 'normal' })
  }
  goals.value = applyAccountRules(goals.value, prev)
  noteDropped(before, goals.value, `members-only skills cannot be trained free-to-play`)
  track('planner_members', { members: members.value })
}
function setWorld(value) {
  const prev = accountRules()
  world.value = cleanWorld(value)
  rememberAccount({ world: world.value })
  // ...and choosing Hardcore Worlds leaves ironman.
  if (world.value === 'hardcore' && iron.value) {
    iron.value = false
    rememberAccount({ iron: false })
  }
  // Hardcore Worlds are members-only (the free world only has Death's Office).
  if (world.value === 'hardcore' && !members.value) setMembers(true)
  goals.value = applyAccountRules(goals.value, prev)
  track('planner_world', { world: world.value })
}
// `remember: false` applies the build to this plan only: it is not kept as the default for every new plan in this browser (the suggestion made from a
// player's stats uses it, so trying a build for one player does not turn the planner into that build for everyone looked up after).
function setBuild(value, { remember = true } = {}) {
  const prev = accountRules()
  const before = goals.value
  build.value = cleanBuild(value)
  const name = player.value?.displayName
  if (remember || (name && profileEntry(name))) rememberAccount({ build: build.value })
  goals.value = applyAccountRules(goals.value, prev)
  noteDropped(before, goals.value, `${buildOf(build.value).short} does not train ${before.length === 1 ? 'it' : 'them'}`)
  track('planner_build', { build: build.value })
}
function onHoursTyped(e) {
  const raw = e.target.value
  if (raw !== '') setHours(Number(raw))
  e.target.value = hoursPerDay.value // snap the box back to the real value (also fixes blanks and out of range numbers)
}
const PLAYTIME_PRESETS = [1, 2, 3, 4, 6, 8]
const MIN_HOURS = 0.5
const MAX_HOURS = 24
// Typed, stepped or dragged: always lands on a half hour between 0.5 and 24.
function setHours(v) {
  if (!Number.isFinite(v)) return
  hoursPerDay.value = Math.min(MAX_HOURS, Math.max(MIN_HOURS, Math.round(v * 2) / 2))
  // A choice made here is remembered for every new plan (and, signed in, on every device).
  setPlayHours(hoursPerDay.value)
}
const globalStrategy = ref(ironPref() ? ironStrategy(AUTO_FAST) : AUTO_FAST)
const gpValue = ref(DEFAULT_GP_VALUE)
const statsAt = ref(null)
const calcAt = ref(new Date())
const expanded = ref(new Set())
const showAdd = ref(false)

const overrideCount = computed(() => goals.value.filter((g) => g.methodId !== GLOBAL_STRATEGY).length)


// Goals (with the global strategy applied) and their results. Results are cached by inputs so a change only
// recalculates the goals it touches.
// Goals keep the XP they started from. Once a tracked player is loaded, estimates run from today's tracked XP instead, and
// progress is measured against the original start.
const tracking = computed(() => !!player.value?.latest && !!statsAt.value)
const liveGoals = computed(() => goals.value.map((g) => (tracking.value ? liveGoalFor(g, playerXp(g.skill)) : g)))
// Quest, gear and level requirements. Methods with a confirmed missing requirement are left out of the planner's own
// recommendations (a method the player picks by hand is always used), unless the player turns that off.
const { respect, confirmations, setCharacter } = useRequirements()
const doneQuestIds = useDoneQuests()
// The quests and gear counted are the loaded player's own: each character keeps a list of their own.
watch(() => player.value?.displayName, (n) => n && setCharacter(n), { immediate: true })
const reqCtx = computed(() => {
  const skills = player.value?.latest?.skills
  const levels = {}
  if (skills) for (const name of SKILL_NAMES) if (Number.isFinite(skills[name]?.level)) levels[name] = skills[name].level
  return {
    levels: skills ? levels : null,
    planned: Object.fromEntries(goals.value.map((g) => [g.skill, levelAtXp(g.targetXp, true)])),
    plannedQuests: plannedQuestReqIds(goals.value),
    confirmations: confirmations.value,
  }
})
provide(plannerRequirementContext, reqCtx)
provide(plannerAccountContext, computed(() => accountRules()))
const blockedIds = computed(() => (respect.value ? blockedMethodIds(TRAINING_METHODS, reqCtx.value) : []))
const withBlocked = (g) => ({ ...g, blockedMethodIds: blockedIds.value, doneQuestIds: doneQuestIds.value })
// What the suggested order is worked out with: the planner's own settings and adjustments, so it matches the plans on screen.
const smartOpts = () => ({ globalStrategy: globalStrategy.value, gpValue: gpValue.value, extra: { blockedMethodIds: blockedIds.value, doneQuestIds: doneQuestIds.value } })
// A new goal starts with the short XP quests that pay off for it (or that a method on its route needs anyway).
const withSuggestedQuests = (g) => ({ ...g, quests: suggestedQuests(withBlocked(resolveGoal({ ...g, quests: [] }, globalStrategy.value, gpValue.value)), (q) => questFitsBuild(q, accountRules())) })
const resolved = computed(() => liveGoals.value.map((g) => withBlocked(resolveGoal(g, globalStrategy.value, gpValue.value))))
const resolvedOriginal = computed(() => goals.value.map((g) => withBlocked(resolveGoal(g, globalStrategy.value, gpValue.value))))
const planCache = new Map()
const compareCache = new Map()
function memo(cache, key, fn) {
  if (cache.has(key)) return cache.get(key)
  const value = fn()
  if (cache.size > 300) cache.clear()
  cache.set(key, value)
  return value
}
const goalKey = (g, withMethod) => JSON.stringify([g.skill, g.currentXp, g.targetXp, withMethod ? g.methodId : '', withMethod ? g.customXpPerHour : '', withMethod ? g.customGpPerHour : '', withMethod ? g.customName : '', withMethod ? [g.customIntensity, g.customMinLevel, g.customNote] : '', g.quests, g.gpValuePerHour, g.overrides || null, g.allowedMethodIds || null, g.blockedMethodIds || null, g.doneQuestIds || null, priceVersion.value, g.boosts || activeBoosts.value, g.farmRuns || null])
const plans = computed(() => resolved.value.map((g) => memo(planCache, goalKey(g, true), () => planGoal(g))))
// A recommended plan stays in the suggested order until the player arranges it themselves: prices and the player's stats keep arriving
// just after it is made, and the best order follows them.
const keepSmart = ref(false)
watch(plans, (list) => {
  if (!keepSmart.value || !template.value?.recommendedId || goals.value.length < 2 || list.length !== goals.value.length) return
  const { order, changed } = smartOrder(goals.value, list)
  if (!changed) return
  const rank = new Map(order.map((skill, i) => [skill, i]))
  goals.value = [...goals.value].sort((a, b) => rank.get(a.skill) - rank.get(b.skill))
})
const originalPlans = computed(() => resolvedOriginal.value.map((g) => memo(planCache, goalKey(g, true), () => planGoal(g))))
// A plan that is just being explored (not saved to anything) is not tracked: progress only starts once it is saved.
const scratch = ref(false)
// A plan that is just being explored (not saved to anything) is not tracked.
const trackedPlan = computed(() => tracking.value && goals.value.length > 0 && !(scratch.value && !currentPlanId.value))
// Whether the saved plan has really started: XP gained in its skills, or what the person said (see utils/planStart.js). The schedule counts from then.
const currentSaved = computed(() => savedPlans.value.find((p) => p.id === currentPlanId.value) || null)
const startInfo = computed(() =>
  trackedPlan.value
    ? planStartInfo(
        { statsAt: statsAt.value, createdAt: currentSaved.value?.createdAt, goals: goals.value, startedAt: currentSaved.value?.startedAt, startHold: currentSaved.value?.startHold, startDated: currentSaved.value?.startDated },
        { history: history.value.id === player.value?.id ? history.value.rows : null, latest: player.value?.latest },
        new Date(),
      )
    : null,
)
// The schedule counts from the XP the player had when the plan started, so a start level typed in below where they really were does not
// show as XP gained since (and a plan that looks years early).
const scheduleGoals = computed(() => {
  const base = startInfo.value?.baseXp
  // A start date set in the past counts from what the history says the skills stood at then, even when that is lower than the plan's own starting numbers.
  const back = !!startInfo.value?.backdated
  return base ? goals.value.map((g) => ({ ...g, currentXp: Math.min(back ? base[g.skill] ?? g.currentXp : Math.max(g.currentXp, base[g.skill] ?? 0), g.targetXp) })) : goals.value
})
const scheduleOriginal = computed(() =>
  scheduleGoals.value.map((g, i) => (g.currentXp === goals.value[i].currentXp ? originalPlans.value[i] : memo(planCache, goalKey(withBlocked(resolveGoal(g, globalStrategy.value, gpValue.value)), true), () => planGoal(withBlocked(resolveGoal(g, globalStrategy.value, gpValue.value)))))),
)
// The levels already trained: each goal planned from its start up to where the player is now, with the same methods chosen for those levels.
// The skill editor lists them as done, and what they made is shown beside the plan's progress.
const doneRoutes = computed(() =>
  goals.value.map((g, i) => {
    if (!tracking.value) return null
    const upTo = Math.min(liveGoals.value[i]?.currentXp ?? 0, g.targetXp)
    if (upTo <= g.currentXp) return null
    const r = resolvedOriginal.value[i]
    const part = { ...r, targetXp: upTo }
    return memo(planCache, goalKey(part, true), () => planGoal(part))
  }),
)
// Staying with one way of training. For a skill with levels already trained: which way those levels were trained (so the player can say, in one tap), and
// what carrying on the same way, or the fastest way, would be for the levels left. Choices go up as new manual picks for those levels.
const routeChoices = computed(() =>
  goals.value.map((g, i) => {
    const done = doneRoutes.value[i]
    const live = liveGoals.value[i]
    const orig = resolvedOriginal.value[i]
    if (!done || !live || !orig) return null
    const families = familiesFor(g.skill)
    const doneSegs = done.segments.filter((x) => x.method)
    const liveXp = Math.min(live.currentXp, g.targetXp)
    // The way carried on is the one used before the level the player is part-way through (a choice for that level also covers the XP already gained in it).
    const lastSeg = [...doneSegs].reverse().find((x) => x.fromXp < xpAtLevel(levelAtXp(liveXp, true))) || doneSegs.at(-1)
    // Saying how the levels were trained replaces every choice made so far (so the route is one way, not a mix of old picks and new ones) and also carries
    // the same way on for the levels left (the fastest way is one tap below). Levels the way does not cover are left to the planner.
    const levelOf = (xp) => levelAtXp(xp, true)
    // The chips are about the levels already trained, so they are compared on those levels only (what is chosen for the levels left does not unselect them).
    const doneLevel = levelOf(liveXp)
    const clip = (list) => cleanOverrides(list).filter((o) => o.fromLevel < doneLevel).map((o) => ({ ...o, toLevel: Math.min(o.toLevel, doneLevel) }))
    const sameDone = (a, b) => JSON.stringify(clip(a)) === JSON.stringify(clip(b))
    const trained = families
      .map((f) => {
        const donePicks = withRouteOverrides([], routeOverrides(orig, g.currentXp, liveXp, { family: f.id }))
        const overrides = withRouteOverrides(donePicks, routeOverrides(resolved.value[i], liveXp, g.targetXp, { family: f.id }))
        return { id: f.id, label: f.label, overrides, on: donePicks.length > 0 && sameDone(donePicks, g.overrides) }
      })
      .filter((f) => f.overrides.length)
    // What is left, trained a given way, worked out against the plan as it stands.
    const names = (plan) => [...new Set(plan.segments.map((x) => x.method?.name).filter(Boolean))].join(', ')
    const option = (key, title, picks) => {
      if (!picks.length) return null
      const overrides = withRouteOverrides(g.overrides, picks)
      const plan = memo(planCache, goalKey({ ...resolved.value[i], overrides }, true), () => planGoal({ ...resolved.value[i], overrides }))
      const now = plans.value[i]
      const same = JSON.stringify(plan.segments.map((x) => [x.method?.id, x.fromXp, x.toXp])) === JSON.stringify(now.segments.map((x) => [x.method?.id, x.fromXp, x.toXp]))
      return { key, title, overrides, hours: plan.hours, netGp: plan.netGp, names: names(plan), same, savesHours: now.hours != null && plan.hours != null ? now.hours - plan.hours : null }
    }
    let carryOn = null
    if (lastSeg && !lastSeg.method.custom && liveXp < g.targetXp) {
      const fam = methodFamily(lastSeg.method)
      carryOn = option('same', fam ? `Keep training ${fam.label.toLowerCase()}` : `Keep using ${lastSeg.method.name}`, routeOverrides(resolved.value[i], liveXp, g.targetXp, fam ? { family: fam.id } : { methodId: lastSeg.method.id }))
    }
    const fastest = liveXp < g.targetXp ? option('fast', 'Fastest for the levels left', routeOverrides(resolved.value[i], liveXp, g.targetXp)) : null
    return { from: levelOf(g.currentXp), upTo: levelOf(liveXp), to: levelOf(g.targetXp), trained, plannersPick: clip(g.overrides).length === 0, anyDone: doneSegs.length > 0, carryOn, fastest }
  }),
)
// What the levels gained since the plan started made (gp), or null when no gp is known for them.
const gpMade = computed(() => {
  if (!trackedPlan.value) return null
  let sum = 0
  let known = false
  goals.value.forEach((g, i) => {
    const from = scheduleGoals.value[i]?.currentXp ?? g.currentXp
    const upTo = Math.min(liveGoals.value[i]?.currentXp ?? 0, g.targetXp)
    if (upTo <= from) return
    const part = { ...resolvedOriginal.value[i], currentXp: from, targetXp: upTo }
    const plan = memo(planCache, goalKey(part, true), () => planGoal(part))
    if (plan.netGp != null) {
      sum += plan.netGp
      known = true
    }
  })
  return known ? Math.round(sum) : null
})
// Finishing a plan that was started from someone else's counts for its creator (once, and only a count).
const progress = computed(() => (trackedPlan.value ? buildProgress(scheduleGoals.value, liveGoals.value, scheduleOriginal.value, plans.value, hoursPerDay.value, statsAt.value, new Date(), startInfo.value ? startInfo.value.activeDays : undefined, player.value?.latest?.skills?.Hitpoints?.xp) : null))
// Finishing a plan that was started from someone else's counts for its creator, once (see the watch on the saved plan below).
watch(
  () => !!progress.value?.complete,
  (done) => {
    if (done && origin.value?.username && origin.value?.planId && currentPlanId.value) recordProfilePlanEvent(origin.value.username, origin.value.planId, 'complete')
  },
)
// How fast the player has really been gaining XP in these skills (their tracked daily history) and what that means for the finish date.
const history = ref({ id: null, rows: [] })
watch(
  () => [player.value?.id, player.value?.latest?.capturedAt],
  async ([id]) => {
    if (!id) {
      history.value = { id: null, rows: [] }
      return
    }
    try {
      const rows = await playersApi.snapshots(id)
      if (player.value?.id === id) history.value = { id, rows }
    } catch {
      history.value = { id, rows: [] }
    }
  },
  { immediate: true },
)
const projection = computed(() => {
  if (!progress.value || progress.value.complete || history.value.id !== player.value?.id || startInfo.value?.state !== 'active') return null
  const hpd = Number(hoursPerDay.value)
  return projectFinish({
    snapshots: history.value.rows,
    goals: scheduleGoals.value,
    remainingXp: progress.value.remainingXp,
    plannedDays: hpd > 0 ? progress.value.originalHours / hpd : null,
    // The pace is measured from when the plan really started, not from when it was made.
    baselineAt: startInfo.value?.startedAt || statsAt.value,
    per: progress.value.per,
    liveHours: progress.value.liveHours,
  })
})
// The plan against the real history: the chart, and the XP a day it asks for.
// Clicking a skill in the progress bar looks at that skill's part of the plan on its own.
const focusSkill = ref('')
const focusIdx = computed(() => (progress.value && focusSkill.value ? goals.value.findIndex((g) => g.skill === focusSkill.value) : -1))
const series = computed(() => {
  if (!progress.value || startInfo.value?.state === 'not-started') return null
  return paceSeries({
    only: focusIdx.value,
    // A finished plan keeps its graph: the line runs to the day the plan was completed.
    complete: !!progress.value.complete,
    snapshots: history.value.id === player.value?.id ? history.value.rows : [],
    goals: scheduleGoals.value,
    progress: progress.value,
    hoursPerDay: hoursPerDay.value,
    // The pace is measured from when the plan really started, not from when it was made.
    baselineAt: startInfo.value?.startedAt || statsAt.value,
    projection: projection.value,
  })
})
// For one skill the finish date is that skill's: planned end of its stretch against when it would really finish.
const shownProjection = computed(() => {
  const pr = projection.value
  const sr = series.value
  if (focusIdx.value < 0 || !pr || pr.status === 'none' || !sr || sr.projectedDay == null) return pr
  const diff = sr.plannedDays - sr.projectedDay
  return { ...pr, diffDays: diff, status: diff > 0.5 ? 'early' : diff < -0.5 ? 'late' : 'on', projected: new Date(sr.baseline.getTime() + sr.projectedDay * 86_400_000), daysLeft: sr.projectedDay - sr.nowDay }
})
const compares = computed(() => resolved.value.map((g) => memo(compareCache, goalKey(g, false), () => compareStrategies(g))))
// One skill's route comparison, worked out only when its editor is open.
const compareFor = (i) => (resolved.value[i] ? memo(compareCache, goalKey(resolved.value[i], false), () => compareStrategies(resolved.value[i])) : {})
const totals = computed(() => planTotals(plans.value, hoursPerDay.value))

// --- Timeline ------------------------------------------------------------------
// How many goals run through a method the player is missing something for, or has not confirmed yet.
const routeIssues = computed(() => {
  let blocked = 0
  let unconfirmed = 0
  const blockedSkills = []
  plans.value.forEach((plan, i) => {
    const states = plan.segments.filter((seg) => seg.method?.requirements).map((seg) => methodAvailability(seg.method, reqCtx.value).state)
    if (states.includes('blocked')) {
      blocked++
      if (goals.value[i]) blockedSkills.push(goals.value[i].skill)
    } else if (states.includes('unconfirmed')) unconfirmed++
  })
  return { blocked, unconfirmed, blockedSkills }
})
const timeline = computed(() => buildTimeline(goals.value, plans.value, hoursPerDay.value))
// The days the plan reaches its next level, next milestone and each goal.
const nextItems = computed(() => planNext(goals.value, plans.value, timeline.value, hoursPerDay.value))
const levelDates = computed(() => planLevels(goals.value, plans.value, timeline.value, hoursPerDay.value))
// The same plan as a list of steps, for "what to train next" and the training route checklist.
const liveSteps = computed(() => buildSteps(goals.value, plans.value, timeline.value, hoursPerDay.value))
// For a tracked player the stretches already finished are put back in (marked done) so the route reads as a checklist.
const allSteps = computed(() => withCompleted(liveSteps.value, goals.value, originalPlans.value, tracking.value ? playerXp : null))
const todoSteps = computed(() => allSteps.value.filter((s) => !s.done))

// --- Tabs ----------------------------------------------------------------------------------------
// Which part of the plan is showing. It stays put while goals and methods are edited, and goes back to the overview when a
// different plan is started or opened.
const tab = ref('overview')
const STRATEGY_OPTIONS = GLOBAL_STRATEGIES.map((value) => ({ value, label: STRATEGY_LABELS[value], hint: STRATEGY_HINTS[value] }))
// --- Skill goal filter ----------------------------------------------------------------------------
const goalFilter = ref('all')
// --- Where we are: the address decides -------------------------------------------
// /planner (overview or the start screen), /planner/new, /planner/<id>, /planner/<id>/edit, /planner/<id>/<skill>,
// /planner/<id>/edit/<skill>. A plan that is not saved (a shared link, a plan for someone else's profile) has no address of
// its own and lives at /planner/new.
const mode = computed(() => (route.name === 'planner' ? 'overview' : route.name === 'plannerNew' ? 'new' : 'plan'))
const routeId = computed(() => (typeof route.params.id === 'string' ? route.params.id : ''))
const routeSkill = computed(() => {
  const raw = typeof route.params.skill === 'string' ? route.params.skill.toLowerCase() : ''
  return SKILL_NAMES.find((n) => n.toLowerCase() === raw) || ''
})
const isEditSkillRoute = computed(() => route.name === 'plannerEditSkill')
const planMissing = ref(false)
const pathOpen = ref('')
// "My plan" is there as soon as there is anything on it: a saved plan, or an item being chased.
const hasMyPlan = computed(() => savedPlans.value.length > 0 || itemGoals.value.length > 0)
const showOverview = computed(() => mode.value === 'overview' && hasMyPlan.value)
const showStart = computed(() => (mode.value === 'overview' && !hasMyPlan.value) || (mode.value === 'new' && !goals.value.length))
// What was open and typed on the start page, so a look at My plan and back finds it as it was.
const startMemory = { type: '', query: '' }
const startType = computed(() => (typeof route.query.type === 'string' ? route.query.type : ''))
const startQuery = computed(() => (typeof route.query.q === 'string' ? route.query.q.slice(0, 80) : ''))
const showPlan = computed(() => goals.value.length > 0 && (mode.value === 'new' || (mode.value === 'plan' && currentPlanId.value === routeId.value)))

const planLocation = (id, { edit = false, skill = '' } = {}) => ({
  name: edit ? (skill ? 'plannerEditSkill' : 'plannerEdit') : skill ? 'plannerSkill' : 'plannerPlan',
  params: { id, ...(skill ? { skill: skill.toLowerCase() } : {}) },
})

// --- Editing a skill, and the plan's settings ---------------------------------------
// There is no edit mode for the whole plan. Each skill in the training path has its own editor; the settings that belong to the
// whole plan (name, strategy, hours per day, player) are in a window. A saved plan's open editor has an address of its own.
const editSkillLocal = ref('')
const editSkill = computed(() => {
  if (mode.value === 'plan') return isEditSkillRoute.value && goals.value.some((g) => g.skill === routeSkill.value) ? routeSkill.value : ''
  return editSkillLocal.value
})
const editTab = ref('method')
function openSkillEditor(skill, tab = 'method') {
  editTab.value = tab
  track('planner_skill_edit', { skill })
  if (mode.value === 'plan' && currentPlanId.value) router.replace(planLocation(currentPlanId.value, { edit: true, skill }))
  else editSkillLocal.value = skill
  nextTick(() => document.getElementById(`path-${skill.toLowerCase()}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
}
// A plan that is not saved (one that was never saved, or a saved one with changes not updated yet) is not left by accident: going to any other
// page asks first. Moving around inside the same plan (its skills, its editor, its own address after saving) never asks. Only plans that can be
// saved are asked about, and the browser's own leave dialog is not used.
const leaveTo = ref(null)
const leaveText = computed(() =>
  currentPlanId.value
    ? 'has changes that are not saved. If you leave now they will be lost.'
    : canSavePlan.value
      ? 'has not been saved yet. If you leave now you will lose it.'
      : 'cannot be saved for this player. If you leave now you will lose it, unless you share it first.',
)
let leaveOk = false
// Only while the plan is on screen: once someone has left it for the list of plans (and said so), the draft left in memory is not asked about again.
// A plan that cannot be saved for this player (someone else's profile) is asked about too: it has no home to come back to, and the box says so.
const hasUnsaved = computed(() => showPlan.value && (currentPlanId.value ? dirty.value && canSavePlan.value : true))
onBeforeRouteLeave((to) => {
  if (leaveOk || !hasUnsaved.value) return true
  const samePlan = !!currentPlanId.value && typeof to.name === 'string' && to.name.startsWith('planner') && to.name !== 'planner' && to.name !== 'plannerNew' && to.params.id === currentPlanId.value
  if (samePlan) return true
  leaveTo.value = to
  return false
})
function confirmLeave() {
  const to = leaveTo.value
  leaveTo.value = null
  if (!to) return
  leaveOk = true
  router.push(to).finally(() => (leaveOk = false))
}
// What was changed is saved (where saving is allowed) when the editor closes.
function saveIfChanged() {
  if (currentPlanId.value && dirty.value && canSavePlan.value) saveCurrent(currentPlanName.value, false)
}
function closeSkillEditor() {
  const skill = editSkill.value
  saveIfChanged()
  if (mode.value === 'plan' && currentPlanId.value) router.replace(planLocation(currentPlanId.value, { skill }))
  else editSkillLocal.value = ''
}
// The editor changes the plan as you go (so the route above it stays current), so what the skill was when the editor opened is
// kept, and Cancel puts it back. Nothing is saved on the way out.
let editSnapshot = null
watch(editSkill, (skill, before) => {
  if (!skill) editSnapshot = null
  else if (skill !== before) {
    const g = goals.value.find((x) => x.skill === skill)
    editSnapshot = g ? { skill, goal: JSON.parse(JSON.stringify(g)), all: JSON.parse(JSON.stringify(goals.value)) } : null
  }
}, { immediate: true })
function cancelSkillEditor() {
  const skill = editSkill.value
  const i = goals.value.findIndex((g) => g.skill === skill)
  if (editSnapshot && editSnapshot.skill === skill && i >= 0) {
    const g = goals.value[i]
    for (const key of Object.keys(g)) if (!(key in editSnapshot.goal)) delete g[key]
    Object.assign(g, JSON.parse(JSON.stringify(editSnapshot.goal)))
    // A skill added (or raised) because a method needed it goes back too.
    const rest = (list) => JSON.stringify(list.filter((x) => x.skill !== skill))
    const order = (list) => list.map((x) => x.skill).join()
    if (rest(goals.value) !== rest(editSnapshot.all) || order(goals.value) !== order(editSnapshot.all)) goals.value = JSON.parse(JSON.stringify(editSnapshot.all))
  }
  if (mode.value === 'plan' && currentPlanId.value) router.replace(planLocation(currentPlanId.value, { skill }))
  else editSkillLocal.value = ''
}
// A saved plan keeps at least one skill: with none it cannot be saved, and its page would have nothing to show.
function keepsLastSkill() {
  if (mode.value !== 'plan' || goals.value.length > 1) return false
  showToast('A plan needs at least one skill. To get rid of it, delete the plan from My plan.')
  return true
}
function removeSkill(i) {
  if (keepsLastSkill()) return
  removeGoal(i)
  if (goals.value.length) {
    if (mode.value === 'plan' && currentPlanId.value) router.replace(planLocation(currentPlanId.value))
    else editSkillLocal.value = ''
    saveIfChanged()
  }
}
// "Delete from plan" in a skill card's menu: asks first, since the plan saves as soon as the skill goes.
const skillToDelete = ref('')
function removeSkillFromMenu(skill) {
  if (goals.value.some((g) => g.skill === skill) && !keepsLastSkill()) skillToDelete.value = skill
}
function confirmRemoveSkill() {
  const skill = skillToDelete.value
  skillToDelete.value = ''
  const i = goals.value.findIndex((g) => g.skill === skill)
  if (i >= 0) removeSkill(i)
}
// What is missing, shown in a window over the plan (not by taking the page down to the skill): every skill whose route uses a method with something missing.
const showRequirements = ref(false)
const blockedRoutes = computed(() => routeIssues.value.blockedSkills.map((skill) => ({ skill, plan: plans.value[goals.value.findIndex((g) => g.skill === skill)] })).filter((s) => s.plan))
function reviewRequirements() {
  if (blockedRoutes.value.length) showRequirements.value = true
}
const showSettings = ref(false)
function openSettings(toPlayer = false) {
  showSettings.value = true
  if (toPlayer) {
    editingPlayer.value = true
    username.value = ''
  }
}
// Closing without Save leaves the plan as it was (the player, picked inside the window, applies as soon as it is chosen).
// Plan settings has a link to the suggested order: close it, go to the Training path and open the suggestion there.
const pathRef = ref(null)
function openSmartOrder() {
  closeSettings()
  nextTick(() => {
    document.getElementById('plan-path')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    pathRef.value?.openSuggestion?.()
  })
}
function closeSettings() {
  showSettings.value = false
  editingPlayer.value = false
}
async function saveSettings({ name, strategy, hours, profile, members: wantMembers, iron: wantIron, build: wantBuild, ironKind: wantIronKind, world: wantWorld, startDay }) {
  closeSettings()
  if (wantMembers !== undefined && wantMembers !== members.value) setMembers(wantMembers)
  if (wantIron !== undefined && wantIron !== iron.value) setIron(wantIron)
  if (wantIronKind !== undefined && wantIronKind !== ironKind.value) setIronKind(wantIronKind)
  if (wantWorld !== undefined && wantWorld !== world.value) setWorld(wantWorld)
  if (wantBuild !== undefined && wantBuild !== build.value) setBuild(wantBuild)
  if (name && name !== currentPlanName.value) {
    if (currentPlanId.value) renameSaved(currentPlanId.value, name)
    currentPlanName.value = name.slice(0, 60)
  }
  if (strategy !== globalStrategy.value) setGlobalStrategy(strategy)
  if (hours !== hoursPerDay.value) setHours(hours)
  saveIfChanged()
  // The start date, when it was changed: a day in the past (or none, to start by itself again). Set after the save so the plan it is kept on exists.
  if (startDay !== undefined && currentPlanId.value) {
    if (startDay) setPlanStart(currentPlanId.value, 'date', new Date(...startDay.split('-').map((n, i) => (i === 1 ? Number(n) - 1 : Number(n))), 0, 0, 0).toISOString())
    else setPlanStart(currentPlanId.value, 'auto')
  }
  if (profilePlan.available.value) await applyProfileChoice(!!profile)
}
// The "Show this plan on my profile" setting: turned on (saving the plan first if it was never saved), turned off, or kept current.
async function applyProfileChoice(on) {
  const was = profilePlan.isPublic.value
  try {
    if (on && !was) {
      if (!currentPlanId.value) {
        settingProfile = true
        saveCurrent(currentPlanName.value || (player.value ? `${player.value.displayName}'s training plan` : 'My training plan'), false)
        settingProfile = false
      }
      if (!currentPlanId.value) return
      await profilePlan.publish(planForProfile())
      track('planner_profile_plan', { on: true })
      showToast('This plan is now the goal on your profile.')
    } else if (!on && was) {
      await profilePlan.unpublish()
      track('planner_profile_plan', { on: false })
      showToast('Hidden from your profile.')
    } else if (on && was) {
      await profilePlan.publish(planForProfile())
    }
  } catch (err) {
    showToast(err.message, 4000)
  }
}
// The finish line as text, for the progress card (a plan that is not tracked shows the finish line box instead).
const finishInfo = computed(() => {
  const t = timeline.value
  if (!(t.totalHours > 0) || !t.finishDate) return { dateText: 'Nothing left to train', untilText: 'Every goal is already reached.' }
  const d = t.totalDays == null ? null : Math.ceil(t.totalDays)
  // Not started: there is no finish date yet, only how long it takes once training begins.
  if (startInfo.value?.state === 'not-started') {
    return { dateText: 'Not started yet', untilText: d == null ? 'Starts when you gain XP in its skills.' : `About ${d.toLocaleString('en-US')} ${d === 1 ? 'day' : 'days'} at ${hoursPerDay.value} h/day once you start` }
  }
  return {
    dateText: t.finishDate.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }),
    untilText: d == null ? '' : d <= 1 ? `Within a day at ${hoursPerDay.value} h/day` : `In about ${d.toLocaleString('en-US')} days at ${hoursPerDay.value} h/day`,
  }
})
const strategyName = computed(() => STRATEGY_LABELS[globalStrategy.value] || 'Fastest')
// A block of the finish-line bar was clicked: scroll to that skill in the training route and mark its card for a moment.
let markTimer = 0
function goToSkill(skill) {
  const el = document.getElementById(`path-${skill.toLowerCase()}`)
  if (!el) return scrollToPath()
  pathOpen.value = skill
  el.scrollIntoView({ behavior: 'smooth', block: 'center' })
  clearTimeout(markTimer)
  markTimer = setTimeout(() => {
    if (pathOpen.value === skill) pathOpen.value = ''
  }, 2500)
}
function scrollToPath() {
  document.getElementById('plan-path')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
// --- Goals ----------------------------------------------------------------------
const addSkill = ref('')
function openAdd(skill) {
  addSkill.value = typeof skill === 'string' ? skill : ''
  showAdd.value = true
  track('planner_add_goal_open')
}
// The add-goal window can also change free-to-play or members, which is a setting of the whole plan.
function addGoalFrom(goal, wantMembers, wantIron) {
  if (wantMembers !== undefined && wantMembers !== members.value) setMembers(wantMembers)
  if (wantIron !== undefined && wantIron !== iron.value) setIron(wantIron)
  addGoal(applyAccountRules([goal])[0] || goal)
}
function addGoal(goal) {
  if (goals.value.some((g) => g.skill === goal.skill)) return
  const first = !goals.value.length
  if (first) tab.value = 'overview'
  // A plan still in the suggested order stays in it when a skill is added; one the player has arranged is left alone.
  const orderOpts = smartOpts()
  const wasSmart = !first && !smartOrderGoals(goals.value, orderOpts).changed
  goals.value.push(...applyAccountRules([goal]))
  addPrerequisites(goal.skill)
  if (wasSmart) goals.value = smartOrderGoals(goals.value, orderOpts).goals
  expanded.value = new Set([goal.skill])
  showAdd.value = false
  if (player.value && !statsAt.value) statsAt.value = player.value.latest.capturedAt
  track('planner_goal_added', { skill: goal.skill, method: goal.methodId })
  // The first goal from the start screen makes a plan, which gets its own address.
  if (first && !currentPlanId.value) afterCreate(player.value ? `${player.value.displayName}'s training plan` : 'My training plan')
  // A skill added to a plan opens its editor, to choose how to train it.
  else if (!first) nextTick(() => openSkillEditor(goal.skill))
}
function removeGoal(i) {
  track('planner_goal_removed', { skill: goals.value[i]?.skill })
  const [gone] = goals.value.splice(i, 1)
  expanded.value.delete(gone.skill)
  expanded.value = new Set(expanded.value)
}
// The training order changed by dragging a skill card: the card at `from` goes to place `to`, and the plan is saved.
function reorderTo(from, to) {
  if (from === to || from < 0 || to < 0 || from >= goals.value.length || to >= goals.value.length) return
  const next = [...goals.value]
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved)
  goals.value = next
  keepSmart.value = false
  track('planner_goal_reordered')
  saveIfChanged()
}
// A name entered in the Smart order window (typed, or picked from the dropdown): looked up like one at the top of the planner, and the plan
// follows the player. Goals made before there was a player start at level 1; the real levels replace that (a recommended plan is already
// rebuilt by loadPlayer).
function applyNewPlayerToGoals(hadPlayer) {
  if (!hadPlayer && player.value?.latest && goals.value.length && !template.value?.recommendedId) {
    personalizeTemplate()
    saveIfChanged()
  }
}
async function smartOrderLookup() {
  const hadPlayer = !!player.value?.latest
  track('planner_smart_order_name', {})
  await loadPlayer({ typed: true })
  applyNewPlayerToGoals(hadPlayer)
}
async function smartOrderPick(sg) {
  const hadPlayer = !!player.value?.latest
  track('search_suggestion_selected', { source: 'planner' })
  suggestions.value = []
  username.value = sg.displayName
  track('planner_smart_order_name', {})
  await loadPlayer({ typed: true })
  applyNewPlayerToGoals(hadPlayer)
}
// "Use this order" in the suggested order window: the skills go in that order (a skill not named stays at the end) and the plan is saved.
function applyOrder(order) {
  const rank = new Map(order.map((skill, i) => [skill, i]))
  goals.value = [...goals.value].sort((a, b) => (rank.get(a.skill) ?? 1e6) - (rank.get(b.skill) ?? 1e6))
  saveIfChanged()
}
// A change made from the details under a skill's route (ticking a quest): applied and saved straight away, like closing the editor.
function patchGoalBySkill(skill, patch) {
  const i = goals.value.findIndex((g) => g.skill === skill)
  if (i < 0) return
  patchGoal(i, patch)
  nextTick(saveIfChanged)
}
function patchGoal(i, patch) {
  Object.assign(goals.value[i], patch)
  if (patch.methodId) track('planner_method_changed', { skill: goals.value[i].skill, method: patch.methodId })
  if (patch.methodId || patch.overrides) addPrerequisites(goals.value[i].skill)
}
function pickRoute(i, id) {
  goals.value[i].methodId = id === globalStrategy.value ? GLOBAL_STRATEGY : id
  track('planner_route_picked', { skill: goals.value[i].skill, method: id })
  addPrerequisites(goals.value[i].skill)
}
// A method picked by hand that needs a level the player does not have in another skill (lead rocks need 67 Sailing): that skill is
// added to the plan up to the level (or raised to it, when it is already there), and put before the skill that needs it. Only the
// methods the person chose are looked at: the planner's own picks already allow for the levels the plan trains. Needs the player's
// levels, since without them there is no knowing what is missing.
function addPrerequisites(skill) {
  const levels = reqCtx.value.levels
  const i = goals.value.findIndex((g) => g.skill === skill)
  if (!levels || i < 0) return
  const needs = new Map() // skill -> { level, method }
  for (const seg of plans.value[i]?.segments || []) {
    if (seg.kind !== 'manual' && seg.kind !== 'main') continue
    for (const req of seg.method?.id ? requirementsFor(seg.method) : []) {
      if (req.kind !== 'skill' || req.skill === skill || !SKILL_NAMES.includes(req.skill)) continue
      if ((levels[req.skill] ?? 1) >= req.level) continue
      if (!needs.has(req.skill) || needs.get(req.skill).level < req.level) needs.set(req.skill, { level: req.level, method: seg.method.name })
    }
  }
  const said = []
  for (const [dep, { level, method }] of needs) {
    const have = goals.value.find((g) => g.skill === dep)
    if (have && levelAtXp(have.targetXp, true) >= level) {
      // Already planned that far: it only needs to come first.
      if (goals.value.indexOf(have) < goals.value.findIndex((g) => g.skill === skill)) continue
    } else if (have) {
      have.targetXp = xpAtLevel(level)
    } else {
      const at = Math.min(Math.max(Math.floor(playerXp(dep) ?? 0), 0), xpAtLevel(level))
      const goal = { skill: dep, currentXp: at, targetXp: xpAtLevel(level), methodId: GLOBAL_STRATEGY, customXpPerHour: 0, quests: [] }
      goals.value.push(...applyAccountRules([withSuggestedQuests(goal)]))
      if (player.value && !statsAt.value) statsAt.value = player.value.latest.capturedAt
      track('planner_prerequisite_added', { skill: dep, for: skill })
    }
    // Before the skill that needs it.
    const list = [...goals.value]
    const [moved] = list.splice(list.findIndex((g) => g.skill === dep), 1)
    list.splice(list.findIndex((g) => g.skill === skill), 0, moved)
    goals.value = list
    keepSmart.value = false
    said.push(`${dep} to ${level} (${method} needs it)`)
  }
  if (said.length) showToast(`Added ${said.join(' and ')} before ${skill}.`)
}
function setGlobalStrategy(s) {
  globalStrategy.value = s
  track('planner_strategy_changed', { strategy: s })
}
function resetAllOverrides() {
  for (const g of goals.value) g.methodId = GLOBAL_STRATEGY
}

// --- Restart tracking ------------------------------------------------------------
// Progress is measured from the stats a plan started with. This moves every goal's start up to today's tracked XP (and the
// start date to when those stats were captured), so progress begins again from 0%. Targets and strategies are untouched.
function refreshFromPlayer() {
  let changed = 0
  for (const g of goals.value) {
    const xp = playerXp(g.skill)
    if (xp != null && xp > g.currentXp) {
      g.currentXp = Math.min(xp, g.targetXp)
      changed++
    }
  }
  if (player.value) statsAt.value = player.value.latest.capturedAt
  // Starting again from today's stats drops a start date that was set in the past.
  if (currentSaved.value?.startDated) {
    patchPlan(currentPlanId.value, { startedAt: null, startDated: null })
    refreshSaved()
  }
  track('planner_restart_progress', { skills: changed })
  showToast(`Progress restarted from ${player.value?.displayName}'s stats today.`)
}

// --- XP gained today ---------------------------------------------------------------
// What the goal skills have gained since the game day began (6 AM Eastern), from the tracked snapshot history.
const gainedTodayNow = computed(() => {
  if (!tracking.value || history.value.id !== player.value?.id) return null
  const xp = {}
  for (const g of goals.value) {
    const v = playerXp(g.skill)
    if (v != null) xp[g.skill] = v
  }
  return gainedToday(history.value.rows, xp)
})

// --- Helpers ----------------------------------------------------------------------
function gpClass(gp) {
  if (gp == null) return ''
  return gp >= 0 ? 'planner-gain' : 'planner-cost'
}

// --- Share ------------------------------------------------------------------------
function planState() {
  return { username: player.value?.username || username.value, hoursPerDay: hoursPerDay.value, goals: goals.value, strategy: globalStrategy.value, gpValue: gpValue.value, budget: null, statsAt: statsAt.value, members: members.value, iron: iron.value, build: build.value, ironKind: ironKind.value, world: world.value, picks: picks.value }
}
// --- Saved plans (browser storage) ---------------------------------------------------
const savedPlans = ref(listSavedPlans())
const currentPlanId = ref('')
const currentPlanName = ref('')
// What the plan is called on screen and on its picture: its name, or the ready-made plan it is when it has none.
const readyName = computed(() => planTitle(currentPlanName.value, goals.value, player.value?.latest?.skills, accountRules()))
// A plan for a profile you own can be that profile's goal (a setting in the plan's settings window). While it is, saving the plan
// keeps the profile in step.
const profilePlan = useProfilePlan(computed(() => player.value?.username || ''), currentPlanId)
// Showing a plan on your profile is the default: every new plan for your profile goes there (the ones already saved are put there when you open the planner or the
// profile's Goals tab), and the settings window starts with the box ticked. Turning it off is remembered, because only a brand-new plan is put there on its own.
const profileOption = computed(() => (profilePlan.available.value ? { on: profilePlan.isPublic.value, other: profilePlan.other.value, willSave: !currentPlanId.value, byDefault: !currentPlanId.value && profilePlan.ready.value } : null))
// The plan as the profile gets it: its skills and targets, and the whole plan as a public copy (what visitors may open or use is the owner's choice, on the profile).
const planForProfile = () => ({
  planId: currentPlanId.value,
  name: currentPlanName.value,
  goals: goals.value.map((g) => ({ skill: g.skill, targetXp: g.targetXp })),
  plan: { hoursPerDay: hoursPerDay.value, globalStrategy: globalStrategy.value, gpValue: gpValue.value, statsAt: statsAt.value, goals: goals.value },
  summary: linkSummary(),
  origin: origin.value,
})
// A plan saved for the first time goes on the profile it is for.
let settingProfile = false
async function showNewPlanOnProfile() {
  if (settingProfile || !profilePlan.available.value || !profilePlan.ready.value || profilePlan.isPublic.value) return
  try {
    await profilePlan.publish(planForProfile())
    showToast('Saved, and showing on your profile. You can turn that off in Plan settings.', 4200)
  } catch (err) {
    showToast(err.message)
  }
}
async function syncProfilePlan() {
  if (!profilePlan.isPublic.value || !currentPlanId.value) return
  try {
    await profilePlan.publish(planForProfile())
  } catch (err) {
    showToast(err.message)
  }
}
// A plan with nothing in it has nothing to edit.
watch(
  () => goals.value.length === 0,
  () => (editSkillLocal.value = ''),
)

const refreshSaved = () => (savedPlans.value = listSavedPlans())

// The Smart Planner answers a plan was made from (null for any other plan), kept with the plan and shown on it.
const smartProfile = ref(null)
// Whose plan this one was copied from, when it was ({ username, displayName, planName }): the original creator stays credited on the plan.
const origin = ref(null)
// What this plan was made from on the start page ({ quests, skills, items }), shown at the top of it (utils/planPicks.js). Null for any other plan.
const picks = ref(null)
// A copy counts as used once it is saved (not just opened): once, and only a count.
watch(
  () => [currentPlanId.value, origin.value?.username],
  ([id, name]) => {
    if (id && name && origin.value?.planId) recordProfilePlanEvent(name, origin.value.planId, 'use')
  },
)
const tailoredText = computed(() => (smartProfile.value ? describeProfile(smartProfile.value) : ''))
function currentSnapshotState() {
  return {
    rsn: player.value?.displayName || username.value,
    playerId: player.value?.id ?? null,
    statsAt: statsAt.value,
    globalStrategy: globalStrategy.value,
    gpValue: gpValue.value,
    budget: null,
    hoursPerDay: hoursPerDay.value,
    members: members.value,
    iron: iron.value,
    build: build.value,
    ironKind: ironKind.value,
    world: world.value,
    smart: smartProfile.value,
    origin: origin.value,
    picks: picks.value,
    goals: goals.value,
  }
}
// A saved plan keeps what was saved until it is updated: changes made since are "unsaved".
const dirty = computed(() => {
  const saved = savedPlans.value.find((p) => p.id === currentPlanId.value)
  if (!saved) return false
  return planFingerprint(saved) !== planFingerprint({ hoursPerDay: hoursPerDay.value, globalStrategy: globalStrategy.value, gpValue: gpValue.value, goals: goals.value })
})
// Plans can only be saved for your own profile: the one you have claimed. A plan for any other profile can still be shared,
// it just is not kept in Saved plans. A plan for no profile at all (goals entered by hand) can always be saved.
const { loggedIn, isAdmin, profiles, profilesReady, ownName } = useAuth()
// The plans page lists the selected profile's plans (and plans made for no player), like the dashboard; with plans for several players a dropdown picks whose.
const planFilter = ref('')
watch(ownName, () => (planFilter.value = ''))
const planPlayerList = computed(() => planPlayers(savedPlans.value, ownName.value))
const overviewPlans = computed(() => plansFor(savedPlans.value, planFilter.value, ownName.value))
const ownsLoadedProfile = computed(() => !!player.value && profiles.value.some((p) => sameName(p.username, player.value.username)))
// While the account's profiles are still being read, a signed-in person is not turned away.
const canSavePlan = computed(() => !player.value || ownsLoadedProfile.value || (loggedIn.value && !profilesReady.value))
const saveBlockedReason = computed(() => {
  if (canSavePlan.value || !player.value) return ''
  const who = player.value.displayName
  return loggedIn.value
    ? `Plans can only be saved for your own profile, and ${who} is not one you have claimed. You can still share this plan without saving it.`
    : `Plans can only be saved for your own profile. Log in and claim ${who} to save plans for it. You can still share this plan without saving it.`
})
// A plan shared without being saved keeps one id, so sharing it again updates the same link instead of making a new one.
const unsavedShareId = ref('')
function saveCurrent(name, asNew) {
  if (!canSavePlan.value) return showToast(saveBlockedReason.value)
  const wasSaved = !asNew && !!currentPlanId.value && savedPlans.value.some((p) => p.id === currentPlanId.value)
  const existing = !asNew && currentPlanId.value ? savedPlans.value.find((p) => p.id === currentPlanId.value) || {} : {}
  const plan = savePlan(snapshotPlan(currentSnapshotState(), name || currentPlanName.value, existing))
  if (!plan) return showToast('Could not save, browser storage is unavailable.')
  currentPlanId.value = plan.id
  currentPlanName.value = plan.name
  scratch.value = false
  refreshSaved()
  track('planner_plan_saved', { goals: plan.goals.length })
  syncProfilePlan()
  if (!wasSaved) showNewPlanOnProfile()
  showToast(wasSaved ? `Updated "${plan.name}".` : `Saved "${plan.name}".`)
  // Someone without an account has just put a plan in this browser: say so once, and offer to keep it.
  if (!wasSaved && !loggedIn.value) offerAccountAfterSave({ planName: plan.name, next: router.resolve(planLocation(plan.id)).fullPath })
  // A plan that was not saved before (or a copy) now has its own address.
  if (mode.value !== 'plan' || routeId.value !== plan.id) {
    const skill = editSkillLocal.value
    editSkillLocal.value = ''
    router.replace(planLocation(plan.id, skill ? { edit: true, skill } : {}))
  }
}
// --- Using someone else's public plan ---------------------------------------------------------
// "Use this plan" opens the planner with ?template=<slug>. The plan's goals, targets, methods, order and strategy come
// across; every goal starts from the new player's own XP, and none of the owner's progress is copied.
const template = ref(null)
const templatePending = ref(false)
const { me } = useRivals()

function personalizeTemplate() {
  if (!player.value?.latest) return
  // Rebuilding can come out empty: the player has already finished everything the plan was for. The plan's own goals then
  // stay, filled in with their stats below, because a plan with no goals has nothing to show.
  // A recommended plan made before any player was known is rebuilt from the player's real stats (its goals depend on them).
  if (template.value?.recommendedId) {
    const rec = recommendedPlans(player.value.latest.skills, accountRules()).find((r) => r.id === template.value.recommendedId)
    if (rec) {
      goals.value = applyAccountRules(smartOrderGoals(rec.goals.map(withSuggestedQuests), smartOpts()).goals)
      statsAt.value = player.value.latest.capturedAt
      templatePending.value = false
      track('planner_recommended_personalized', { goals: goals.value.length })
      return
    }
  }
  // A Smart Planner plan made before any player was known is worked out again from the player's real levels, with the same answers.
  if (template.value?.smart) {
    const rebuilt = planFromProfile(template.value.smart, player.value.latest.skills, { done: new Set(doneQuestIds.value) }).goals
    if (rebuilt.length) {
      goals.value = rebuilt
      statsAt.value = player.value.latest.capturedAt
      templatePending.value = false
      track('smart_planner_personalized', { goals: goals.value.length })
      return
    }
  }
  const orderOpts = smartOpts()
  const wasSmart = goals.value.length > 1 && !smartOrderGoals(goals.value, orderOpts).changed
  for (const g of goals.value) {
    const xp = playerXp(g.skill) ?? 0
    g.currentXp = Math.min(xp, g.targetXp)
  }
  // A plan that was in the suggested order is put in it again, now that the real levels are known.
  if (wasSmart) goals.value = smartOrderGoals(goals.value, orderOpts).goals
  statsAt.value = player.value.latest.capturedAt
  templatePending.value = false
  if (goals.value.length && goals.value.every((g) => g.currentXp >= g.targetXp)) showToast(`${player.value.displayName} has already done this plan.`)
  track('planner_template_personalized', { goals: goals.value.length })
}

// Keep whatever plan is on screen before it is replaced. A saved plan with nothing new in it is already safe; anything else
// (an unsaved plan, or changes not updated yet) is saved to Saved plans first.
// Throw away changes made since the last save and show the saved version again.
async function revertPlan() {
  const saved = savedPlans.value.find((p) => p.id === currentPlanId.value)
  if (!saved) return
  await loadSaved(saved, { silent: true })
  track('planner_plan_reverted')
  showToast(`Reverted "${saved.name}" to its last saved version.`)
}
function keepCurrentPlanBefore(name) {
  if (!goals.value.length) return
  const saved = savedPlans.value.find((p) => p.id === currentPlanId.value)
  // Only a saved plan with changes is kept (its changes would be lost); a plan the person never saved is not saved for them.
  if (!saved || !dirty.value) return
  // A plan for someone else's profile is never saved, so there is nothing to keep it in.
  if (!canSavePlan.value) return
  const kept = savePlan(snapshotPlan(currentSnapshotState(), `Plan before using "${name}"`.slice(0, 60)))
  if (kept) {
    refreshSaved()
    showToast('Your previous plan was saved to Saved plans.')
  }
}

// "Use this plan" on a recommended plan: its goals come from the player's own stats, so they start from where they really are.
// `save: false` opens the plan on /planner/new without saving it: nothing is kept until they press Save plan.
function useRecommended(rec, { save = true } = {}) {
  keepCurrentPlanBefore(rec.title)
  members.value = membersPref()
  iron.value = ironPref()
  build.value = buildPref()
  ironKind.value = ironKindPref()
  world.value = worldPref()
  if (iron.value) globalStrategy.value = ironStrategy(globalStrategy.value)
  hoursPerDay.value = playHours()
  unsavedShareId.value = ''
  tab.value = 'overview'
  goalFilter.value = 'all'
  // A new plan starts in the suggested order (see utils/smartOrder.js), tailored to the player's stats.
  goals.value = applyAccountRules(smartOrderGoals(rec.goals.map(withSuggestedQuests), smartOpts()).goals)
  statsAt.value = player.value?.latest ? player.value.latest.capturedAt : null
  currentPlanId.value = ''
  currentPlanName.value = rec.title.slice(0, 60)
  template.value = { slug: '', name: rec.title, rsn: '', recommendedId: rec.id }
  smartProfile.value = null
  origin.value = null
  picks.value = null
  keepSmart.value = true
  templatePending.value = !player.value?.latest
  expanded.value = new Set() // goals stay collapsed; only a goal you add yourself opens
  track('planner_recommended_used', { plan: rec.id, goals: goals.value.length, hasPlayer: !!player.value?.latest, saved: save })
  if (save) afterCreate(rec.title)
  else {
    scratch.value = true
    if (route.name !== 'plannerNew') {
      draftJustMade = true
      router.replace({ name: 'plannerNew' })
    }
    // The plan opens at the top, where the "not saved" notice and the Save plan button are.
    window.scrollTo({ top: 0 })
  }
}

// "Start this plan" in the Smart Planner: the answers become settings, and the goals are worked out from the player's stats right now.
function useSmartPlan(plan) {
  // Named for what was asked for: "Make money (Smart Planner)"
  const name = `${GOALS.find((g) => g.key === plan.profile.goal)?.label || 'Smart plan'} (Smart Planner)`
  keepCurrentPlanBefore(name)
  unsavedShareId.value = ''
  tab.value = 'overview'
  goalFilter.value = 'all'
  // The settings first: everything that works the plan out (the order, the totals) reads them.
  members.value = plan.profile ? plan.profile.members !== false : plan.members !== false
  iron.value = plan.profile ? plan.profile.iron === true : plan.iron === true
  build.value = cleanBuild(plan.profile ? plan.profile.build : plan.build)
  ironKind.value = cleanIronKind(plan.profile ? plan.profile.ironKind : plan.ironKind)
  world.value = cleanWorld(plan.profile ? plan.profile.world : plan.world)
  hoursPerDay.value = plan.hoursPerDay
  globalStrategy.value = plan.globalStrategy
  gpValue.value = plan.gpValue
  goals.value = plan.goals
  statsAt.value = player.value?.latest ? player.value.latest.capturedAt : null
  currentPlanId.value = ''
  currentPlanName.value = name
  template.value = { slug: '', name, rsn: '', smart: plan.profile }
  smartProfile.value = plan.profile
  templatePending.value = !player.value?.latest
  expanded.value = new Set()
  track('planner_smart_used', { goal: plan.profile.goal, goals: goals.value.length, hasPlayer: !!player.value?.latest })
  afterCreate(name)
}
async function startSmart(profile) {
  markSetupSeen()
  await loadTyped()
  // The Smart Planner is built on the player's real levels, so it does not start without them.
  if (!player.value?.latest) return showToast('The Smart Planner needs your RuneScape name to make a plan that fits you.')
  // The plan is for the account chosen above, whatever the Smart Planner last remembered.
  const plan = planFromProfile({ ...profile, ...accountRules() }, player.value?.latest?.skills || null, { done: new Set(doneQuestIds.value) })
  if (!plan.goals.length) return showToast('Nothing to plan for those answers. Change one and try again.')
  await leaveStart()
  useSmartPlan(plan)
}

// Puts someone's plan into the planner as a new plan of the viewer's own: its goals, targets, methods, order and strategy come across, every goal starts from
// the viewer's own XP, and none of the owner's progress is copied. `credit` is who it came from, kept on the plan.
function applyCopiedPlan(share, templateInfo, credit) {
  keepCurrentPlanBefore(share.name)
  tab.value = 'overview'
  scratch.value = false
  unsavedShareId.value = ''
  goals.value = share.plan.goals.map((g) => ({
    skill: g.skill,
    currentXp: 0,
    targetXp: g.targetXp,
    methodId: g.methodId,
    customXpPerHour: g.customXpPerHour || 0,
    ...goalCustomFields(g),
    quests: [...(g.quests || [])],
    overrides: (g.overrides || []).map((o) => ({ ...o })),
  }))
  hoursPerDay.value = share.plan.hoursPerDay
  globalStrategy.value = share.plan.globalStrategy
  gpValue.value = share.plan.gpValue
  statsAt.value = null
  currentPlanId.value = ''
  currentPlanName.value = share.name.slice(0, 60)
  template.value = templateInfo
  smartProfile.value = null
  origin.value = credit
  picks.value = null
  templatePending.value = true
  expanded.value = new Set()
  // Someone who has saved their own name elsewhere on the site is taken straight to their own numbers.
  if (!username.value && me.value) username.value = me.value
  track('planner_template_used', { goals: goals.value.length })
}

async function loadTemplate(slug) {
  let share
  try {
    share = (await sharedPlansApi.get(slug)).plan
  } catch {
    showToast('That plan is not shared any more.')
    return false
  }
  // A plan shared from someone's profile keeps crediting them (the share names the player it was made for).
  applyCopiedPlan(share, { slug, name: share.name, rsn: share.rsn }, cleanOrigin(share.rsn ? { username: share.rsn, displayName: share.rsn, planName: share.name } : null))
  recordPlanEvent(slug, 'use')
  return true
}

// "Use this goal" on a profile opens /planner/new?copy=<a goal as a plan link writes it>&by=<player>: that one goal, worked out from the visitor's own stats.
async function loadCopiedGoal(q) {
  const copied = decodePlan({ g: q.copy, s: q.s }, SKILL_NAMES)
  const goal = copied?.goals[0]
  if (!goal?.targetXp) return false
  const name = `${goal.skill} ${levelAtXp(goal.targetXp, true)}`
  const by = typeof q.by === 'string' ? q.by.slice(0, 12) : ''
  await waitForAuth()
  applyCopiedPlan({ name, plan: { goals: [goal], hoursPerDay: playHours(), globalStrategy: copied.strategy, gpValue: copied.gpValue } }, { slug: '', name, rsn: by }, cleanOrigin(by ? { username: by, displayName: by, planName: name } : null))
  if (!username.value && ownName.value) username.value = ownName.value
  if (username.value) await loadPlayer()
  return true
}

// "Use this plan" on a profile's Goals tab opens the planner with ?fromProfile=<player>&plan=<plan id>: that plan on that profile, when its owner lets people use it.
async function loadProfileTemplate(name, planId) {
  let full
  try {
    full = (await goalsApi.fullPlan(name, planId)).plan
  } catch {
    showToast('That plan is not shared any more.')
    return false
  }
  if (!full.allowUse) {
    showToast(`${full.creator.displayName} has not let people use this plan.`)
    return false
  }
  const credit = cleanOrigin({ username: full.creator.username, displayName: full.creator.displayName, planName: full.name, planId: full.planId })
  applyCopiedPlan({ name: full.name, plan: full.plan }, { slug: '', name: full.name, rsn: full.creator.displayName, fromProfile: full.creator.username }, credit)
  return true
}

// The address that opens this plan for someone else (no player name in it), for sharing the pace chart.
// The plan's hours, days and gp for a link to carry, so the link can be described when it is pasted into a chat (see encodePlan).
function linkSummary() {
  try {
    return summarizePlan({ goals: goals.value, globalStrategy: globalStrategy.value, gpValue: gpValue.value, hoursPerDay: hoursPerDay.value, hitpointsXp: player.value?.latest?.skills?.Hitpoints?.xp })
  } catch {
    return null
  }
}
const paceShareLink = computed(() => {
  const params = encodePlan({ summary: linkSummary(), username: '', hoursPerDay: hoursPerDay.value, goals: goals.value, strategy: globalStrategy.value, gpValue: gpValue.value, budget: null, statsAt: null, members: members.value, iron: iron.value, build: build.value, ironKind: ironKind.value, world: world.value, picks: picks.value && { ...picks.value, items: [] } })
  params.set('from', 'share')
  params.set('of', 'pace')
  return `${window.location.origin}/planner/new?${planQuery(params)}`
})

// --- Sharing a plan publicly ---------------------------------------------------------------
const sharing = ref(null)
const sharingAuto = ref(false)
// For the plan on screen, what the page has worked out from the player's tracked XP, so the picture says what the page says.
const sharingLive = ref(null)
function openShare(stored, { auto = false, live = null } = {}) {
  const res = validatePlan(stored)
  if (res.error) return showToast(res.error)
  sharingAuto.value = auto
  sharingLive.value = live
  sharing.value = res.plan
}
// Sharing the plan on screen: the public copy is made from what is on screen, and nothing is saved or changed here. Opening the
// share window is not an edit, so the saved plan (and its "updated" date) stays exactly as it was.
function shareCurrent(name) {
  if (!goals.value.length) return
  shareWithoutSaving(name)
}
// Share the plan on screen as it is, without saving anything. A saved plan keeps its id (so its link stays the same) and its
// created date; a plan that is not saved gets one id for the visit, so sharing it again updates the same link.
function shareWithoutSaving(name) {
  const saved = currentPlanId.value ? savedPlans.value.find((p) => p.id === currentPlanId.value) : null
  const id = currentPlanId.value || unsavedShareId.value || `p_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
  if (!currentPlanId.value) unsavedShareId.value = id
  const plan = snapshotPlan(currentSnapshotState(), name || readyName.value || 'Shared plan', saved ? { id, createdAt: saved.createdAt } : { id })
  openShare(plan, { live: { plans: plans.value } })
}
function applyPlan(plan) {
  tab.value = 'overview'
  goalFilter.value = 'all'
  scratch.value = false
  unsavedShareId.value = ''
  goals.value = plan.goals.map((g) => ({ ...g, quests: [...g.quests], ...(g.overrides ? { overrides: g.overrides.map((o) => ({ ...o })) } : {}) }))
  members.value = plan.members !== false
  iron.value = plan.iron === true
  build.value = cleanBuild(plan.build)
  ironKind.value = cleanIronKind(plan.ironKind)
  world.value = cleanWorld(plan.world)
  hoursPerDay.value = plan.hoursPerDay
  globalStrategy.value = plan.globalStrategy
  gpValue.value = plan.gpValue
  statsAt.value = plan.statsAt
  expanded.value = new Set()
}
async function loadSaved(stored, { silent = false } = {}) {
  const res = validatePlan(stored)
  if (res.error) return silent ? undefined : showToast(res.error)
  applyPlan(res.plan)
  // Plans saved without a start time still track progress: the goals carry their own starting XP, so the day the plan was made stands in.
  if (!statsAt.value) statsAt.value = stored.createdAt || stored.updatedAt || null
  currentPlanId.value = res.plan.id
  currentPlanName.value = res.plan.name
  if (res.warnings.length && !silent) showToast(res.warnings[0])
  // Load the player so newer stats can be offered, the saved starting values stay as they were.
  template.value = null
  smartProfile.value = res.plan.smart || null
  origin.value = res.plan.origin || null
  picks.value = res.plan.picks || null
  templatePending.value = false
  if (res.plan.player.rsn) {
    username.value = res.plan.player.rsn
    await loadPlayer()
  } else {
    // A plan made for nobody in particular does not carry the previous plan's player along.
    player.value = null
    username.value = ''
  }
  track(silent ? 'planner_plan_autoloaded' : 'planner_plan_loaded', { goals: res.plan.goals.length })
  if (!silent) showToast(`Loaded "${res.plan.name}".`)
}
// A blank planner with no plan picked: play with the calculators, share what you put together, save it only if you want to.
function startNew() {
  members.value = membersPref()
  iron.value = ironPref()
  build.value = buildPref()
  ironKind.value = ironKindPref()
  world.value = worldPref()
  if (iron.value) globalStrategy.value = ironStrategy(globalStrategy.value)
  hoursPerDay.value = playHours()
  goals.value = []
  currentPlanId.value = ''
  currentPlanName.value = ''
  unsavedShareId.value = ''
  template.value = null
  smartProfile.value = null
  origin.value = null
  picks.value = null
  templatePending.value = false
  expanded.value = new Set()
  statsAt.value = player.value?.latest ? player.value.latest.capturedAt : null
  scratch.value = true
  track('planner_new_plan')
}
function refillTray(made) {
  for (const skill of made.skills || []) {
    if (tray.skills.value.includes(skill)) continue
    // A target other than the next milestone was asked for, so it is picked again with it.
    const goal = goals.value.find((g) => g.skill === skill)
    const usual = skillGoal(skill)
    if (goal && goal.targetXp !== usual?.targetXp) {
      const level = levelAtXp(goal.targetXp, true)
      tray.setTarget(skill, xpAtLevel(level) === goal.targetXp ? { level } : { xp: goal.targetXp })
    } else tray.toggleSkill(skill)
  }
  for (const slug of made.quests || []) if (!tray.quests.value.includes(slug)) tray.toggleQuest(slug)
  for (const id of made.items || []) tray.addItem(id)
}
// A new, blank plan: the start screen at /planner/new.
function goNew() {
  startNew()
  if (route.name !== 'plannerNew') router.push({ name: 'plannerNew' })
}
// A plan that was just made from the start screen: saved (where saving is allowed) so it has an address of its own. A plan that
// cannot be saved (someone else's profile) stays on /planner/new, where it can still be shared.
// A plan made from the start page is a draft: it opens at /planner/new (carrying itself in the address) and is only kept in Saved plans when the person
// presses Save plan.
function afterCreate(name) {
  if (!currentPlanName.value) currentPlanName.value = name.slice(0, 60)
  if (route.name !== 'plannerNew') {
    draftJustMade = true
    router.replace({ name: 'plannerNew' })
  }
}
// A plan made on the start page gets a history entry of its own, so Back returns to the page it was made on (and Forward to the plan again). It is pushed
// before the plan is filled in: the address is rewritten to carry the plan as soon as there is one (see the watcher below), and that must land on the new entry.
const startRef = ref(null)
let openingDraft = false
async function leaveStart() {
  if (!showStart.value) return
  // The start page keeps the list that was open. `current` is what the router puts back on this entry when it adds the next one.
  const type = startRef.value?.type
  const here = type ? `${route.path}?type=${type}` : route.path
  window.history.replaceState({ ...window.history.state, current: here }, '', here)
  openingDraft = true
  await router.push({ name: 'plannerNew', query: { draft: Date.now().toString(36) } })
}
// "Back to search" on an unsaved plan: the same as the browser's Back where the start page is what is behind it.
function backToSearch() {
  if (String(window.history.state?.current || '').includes('draft=')) return router.back()
  router.push({ name: 'plannerNew' })
}
// Set just before a plan made from the start page moves to /planner/new, so that arrival keeps it. Arriving there some other way with a plan left
// in memory (the New plan link on My plan) starts a blank one instead.
let draftJustMade = false
function openPlan(stored) {
  router.push(planLocation(stored.id))
}
// Start a saved plan, hold it back, or let it start by itself (see utils/planStart.js). The choice is kept with the plan.
function setPlanStart(id, mode, at = '') {
  const patch = mode === 'date' ? { startedAt: at, startHold: null, startDated: true } : mode === 'now' ? { startedAt: new Date().toISOString(), startHold: null, startDated: null } : mode === 'hold' ? { startedAt: null, startHold: true, startDated: null } : { startedAt: null, startHold: null, startDated: null }
  const p = patchPlan(id, patch)
  if (!p) return
  refreshSaved()
  showToast(mode === 'date' ? `"${p.name}" now counts from ${new Date(at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}.` : mode === 'now' ? `Started "${p.name}".` : mode === 'hold' ? `"${p.name}" is not started. It starts when you start it.` : `"${p.name}" starts by itself when you gain XP in its skills.`)
  track('planner_plan_start', { mode })
}
function duplicateSaved(id) {
  const copy = duplicatePlan(id)
  refreshSaved()
  if (copy) showToast(`Duplicated as "${copy.name}".`)
}
function renameSaved(id, name) {
  const p = renamePlan(id, name)
  if (p && id === currentPlanId.value) currentPlanName.value = p.name
  refreshSaved()
}
function deleteSaved(id) {
  const gone = savedPlans.value.find((p) => p.id === id)
  if (gone) dropProfilePlan(id, gone.player?.rsn)
  deletePlan(id)
  refreshSaved()
  if (id === currentPlanId.value) {
    currentPlanId.value = ''
    // Its address no longer leads anywhere: back to your plans.
    startNew()
    scratch.value = false
    router.replace({ name: 'planner' })
  }
}

// The saved-plans switcher is shown in the empty start screen (when there are saved plans) and above a plan; same props and events.
const savedPlansProps = computed(() => ({
  plans: savedPlans.value,
  currentId: currentPlanId.value,
  currentName: currentPlanName.value,
  playerName: player.value?.username || '',
  playerLabel: player.value?.displayName || '',
  hasGoals: goals.value.length > 0,
  dirty: dirty.value,
  canSave: canSavePlan.value,
  saveBlockedReason: saveBlockedReason.value,
}))
const savedPlansOn = {
  save: (n) => saveCurrent(n, false),
  'save-new': (n) => saveCurrent(n, true),
  load: openPlan,
  duplicate: duplicateSaved,
  delete: deleteSaved,
  rename: renameSaved,
  share: openShare,
  'share-current': shareCurrent,
  blocked: () => showToast(saveBlockedReason.value),
  revert: revertPlan,
  new: goNew,
}

// --- Start screen --------------------------------------------------------------------
// A name typed in the search box but not loaded yet (they went straight for a plan) is loaded first, so the plan starts from
// their own stats. With no name, or a name that cannot be found, the plan starts every skill from level 1.
let typedLoad = null
async function loadTyped({ force = false } = {}) {
  if (typedLoad) return typedLoad
  if ((player.value && !force) || !username.value.trim()) return
  typedLoad = loadPlayer({ typed: true }).finally(() => (typedLoad = null))
  return typedLoad
}
// A name typed in the search box but not loaded yet (they went straight for a plan) is loaded first, so the plan starts from
// their own stats. With no name, or a name that cannot be found, the plan starts every skill from level 1.
async function startFromPlan(rec, { save = true } = {}) {
  markSetupSeen()
  await loadTyped()
  let plan = rec
  if (player.value?.latest) {
    plan = recommendedPlans(player.value.latest.skills, accountRules()).find((r) => r.id === rec.id)
    if (!plan) return showToast('That plan is already done for this player. Pick another.')
  }
  await leaveStart()
  useRecommended(plan, { save })
}
// "Or build your own": a skill tile makes a plan for that skill and opens the plan page with its editor, the same page the ready-made plans open on. There is no
// separate form first: the goal (from where the player is now to 99, or the build's limit) starts at a sensible value, and the editor changes it, with the route
// updating as it is changed. More skills are added from the plan page.
// The goal a picked skill starts as: from where the player is now to 99 (or the build's limit). Null when there is nothing left to train.
// A skill picked on the start page aims at its next milestone; one already there aims a virtual level on.
function skillGoal(skill, to, methodId) {
  const rules = accountRules()
  if (!SKILL_NAMES.includes(skill) || isLocked(rules, skill)) return null
  const cur = Math.max(Math.floor(playerXp(skill) ?? xpAtLevel(startLevel(skill))), 0)
  const cap = skillCap(rules, skill)
  const curLevel = levelAtXp(cur, true)
  // To the next milestone, or to the level or XP asked for, stopping where a build does.
  const asked = to ? (to.xp ?? xpAtLevel(to.level)) : xpAtLevel(nextMilestone(curLevel, cap) ?? Math.min(curLevel + 1, 126))
  const target = Math.min(asked, cap < 99 ? xpAtLevel(cap) : MAX_XP, MAX_XP)
  if (target <= cur) return null
  const base = { skill, currentXp: cur, targetXp: target, methodId: methodId || GLOBAL_STRATEGY, customXpPerHour: 0, quests: [], overrides: [] }
  return applyAccountRules([withQuests(withSuggestedQuests(base), to?.quests)])[0] || null
}
// Quests picked on the start page count their XP towards the goals they pay into.
const withQuests = (goal, slugs) => {
  const extra = (slugs || []).filter((slug) => getQuest(slug)?.rewards[goal.skill])
  return extra.length ? { ...goal, quests: [...new Set([...(goal.quests || []), ...extra])] } : goal
}
// What that milestone takes, worked out from the very goal that picking the skill would make, so the row and the plan agree.
function skillEstimate(skill, to, methodId) {
  const rules = accountRules()
  if (!SKILL_NAMES.includes(skill) || isLocked(rules, skill)) return null
  const level = levelAtXp(Math.max(Math.floor(playerXp(skill) ?? xpAtLevel(startLevel(skill))), 0), true)
  const cap = skillCap(rules, skill)
  const next = to ? null : nextMilestone(level, cap)
  const goal = to || next != null ? skillGoal(skill, to, methodId) : null
  if (!goal) return { level: to && cap >= 99 ? level : Math.min(level, cap), cap, target: null }
  const target = to ? levelAtXp(goal.targetXp, true) : next
  const g = withBlocked(resolveGoal(goal, globalStrategy.value, gpValue.value))
  const plan = memo(planCache, goalKey(g, true), () => planGoal(g))
  return { level, cap, target, xp: goal.targetXp - goal.currentXp, hours: plan.hours, netGp: plan.netGp }
}
async function startCustom(skill, to, methodId) {
  markSetupSeen()
  await loadTyped()
  const goal = skillGoal(skill, to, methodId)
  if (!goal) return openAdd(skill)
  await leaveStart()
  const name = player.value ? `${player.value.displayName}'s ${skill} plan` : `${skill} plan`
  keepCurrentPlanBefore(name)
  unsavedShareId.value = ''
  tab.value = 'overview'
  goalFilter.value = 'all'
  goals.value = [goal]
  statsAt.value = player.value?.latest ? player.value.latest.capturedAt : null
  currentPlanId.value = ''
  currentPlanName.value = name.slice(0, 60)
  template.value = null
  smartProfile.value = null
  origin.value = null
  picks.value = null
  keepSmart.value = false
  templatePending.value = false
  expanded.value = new Set([skill])
  // The editor opens on the skill.
  editSkillLocal.value = skill
  editTab.value = 'method'
  track('planner_custom_started', { skill, hasPlayer: !!player.value?.latest })
  afterCreate(name)
  // The watcher that clears the editor when a plan has no goals has just run, so open it again.
  await nextTick()
  editSkillLocal.value = skill
  // The page opens on the skill being set up (the plan above it is one scroll up).
  setTimeout(() => document.getElementById(`path-${skill.toLowerCase()}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 250)
}
// "Plan around a quest": the levels a quest needs (and what the quests before it need, minus the ones already finished) become goals,
// counted from the player's own XP when one is loaded.
function questGoalsFor(slug) {
  const req = questRequirements(slug, confirmations.value)
  const xp = player.value?.latest ? Object.fromEntries(Object.entries(player.value.latest.skills).map(([k, v]) => [k, v.xp])) : null
  return goalsForLevels(req.skills, xp)
}
async function startFromQuest(slug) {
  markSetupSeen()
  await loadTyped()
  const quest = getQuest(slug)
  const found = applyAccountRules(questGoalsFor(slug).map(withSuggestedQuests))
  if (!quest || !found.length) return showToast(`You already have every level ${quest?.name || 'that quest'} needs.`)
  await leaveStart()
  const name = `${quest.name} levels`
  keepCurrentPlanBefore(name)
  unsavedShareId.value = ''
  tab.value = 'overview'
  goalFilter.value = 'all'
  goals.value = smartOrderGoals(found, smartOpts()).goals
  statsAt.value = player.value?.latest ? player.value.latest.capturedAt : null
  currentPlanId.value = ''
  currentPlanName.value = name.slice(0, 60)
  template.value = null
  smartProfile.value = null
  origin.value = null
  picks.value = null
  keepSmart.value = false
  templatePending.value = !player.value?.latest
  expanded.value = new Set()
  track('planner_quest_started', { quest: slug, goals: goals.value.length, hasPlayer: !!player.value?.latest })
  afterCreate(name)
  window.scrollTo({ top: 0 })
}
// "Make my plan" on the start page: every skill and quest picked there, as one plan. One skill or one quest on its own opens the way it always has; with more,
// a skill asked for twice (two quests, or a skill and a quest) keeps the higher goal.
async function startFromTray({ skills = [], quests = [], targets = {}, methods = {} } = {}) {
  if (!skills.length && !quests.length) return
  // The items are saved on their own list already; the plan notes them so it can say they are chased alongside.
  const made = { skills, quests, items: [...tray.items.value] }
  if (skills.length === 1 && !quests.length) {
    tray.clearPlan()
    await startCustom(skills[0], targets[skills[0]], methods[skills[0]])
    if (goals.value.length) picks.value = cleanPicks(made)
    return
  }
  if (quests.length === 1 && !skills.length) {
    await startFromQuest(quests[0])
    if (goals.value.length) {
      picks.value = cleanPicks(made)
      tray.clearPlan()
    }
    return
  }
  markSetupSeen()
  await loadTyped()
  const bySkill = new Map()
  const put = (g) => (!bySkill.has(g.skill) || g.targetXp > bySkill.get(g.skill).targetXp) && bySkill.set(g.skill, g)
  for (const slug of quests) applyAccountRules(questGoalsFor(slug).map(withSuggestedQuests)).forEach(put)
  skills.map((s) => skillGoal(s, targets[s], methods[s])).filter(Boolean).forEach(put)
  if (!bySkill.size) return showToast('You already have every level those need. Pick something else.')
  await leaveStart()
  const name = player.value ? `${player.value.displayName}'s training plan` : 'My training plan'
  keepCurrentPlanBefore(name)
  unsavedShareId.value = ''
  tab.value = 'overview'
  goalFilter.value = 'all'
  goals.value = smartOrderGoals(applyAccountRules([...bySkill.values()].map((g) => withQuests(g, quests))), smartOpts()).goals
  statsAt.value = player.value?.latest ? player.value.latest.capturedAt : null
  currentPlanId.value = ''
  currentPlanName.value = name.slice(0, 60)
  template.value = null
  smartProfile.value = null
  origin.value = null
  picks.value = null
  keepSmart.value = false
  templatePending.value = !player.value?.latest
  expanded.value = new Set()
  picks.value = cleanPicks(made)
  tray.clearPlan()
  track('planner_tray_started', { skills: skills.length, quests: quests.length, goals: goals.value.length, hasPlayer: !!player.value?.latest })
  afterCreate(name)
  window.scrollTo({ top: 0 })
}
// The same from inside a plan: skills it already trains are only raised to the level the quest asks for (never lowered), new ones are added.
function addQuestLevels(slug) {
  const quest = getQuest(slug)
  const wanted = questGoalsFor(slug)
  if (!quest || !wanted.length) {
    showAdd.value = false
    return showToast(`You already have every level ${quest?.name || 'that quest'} needs.`)
  }
  let raised = 0
  const fresh = []
  for (const g of wanted) {
    const have = goals.value.find((x) => x.skill === g.skill)
    if (!have) fresh.push(withSuggestedQuests(g))
    else if (have.targetXp < g.targetXp) {
      have.targetXp = g.targetXp
      raised++
    }
  }
  if (raised || fresh.length) picks.value = cleanPicks({ ...picks.value, quests: [...(picks.value?.quests || []), slug] })
  const first = !goals.value.length
  if (fresh.length) {
    const orderOpts = smartOpts()
    const wasSmart = !first && !smartOrderGoals(goals.value, orderOpts).changed
    goals.value.push(...applyAccountRules(fresh))
    if (wasSmart) goals.value = smartOrderGoals(goals.value, orderOpts).goals
    for (const g of fresh) addPrerequisites(g.skill)
  }
  showAdd.value = false
  if (player.value && !statsAt.value) statsAt.value = player.value.latest.capturedAt
  track('planner_quest_levels_added', { quest: slug, added: fresh.length, raised })
  showToast(`Added the levels ${quest.name} needs: ${fresh.length} new skill${fresh.length === 1 ? '' : 's'}${raised ? `, ${raised} raised` : ''}.`)
  if (first && !currentPlanId.value) afterCreate(`${quest.name} levels`)
}

// --- Persistence ----------------------------------------------------------------------
// Keep the address bar + localStorage in sync so a refresh or a shared link restores the plan.
function setRobots(content) {
  let tag = document.querySelector('meta[name="robots"]')
  if (!tag) {
    tag = document.createElement('meta')
    tag.setAttribute('name', 'robots')
    document.head.appendChild(tag)
  }
  tag.setAttribute('content', content)
}

watch(
  [goals, hoursPerDay, members, iron, build, ironKind, world, player, globalStrategy, gpValue, statsAt, currentPlanId, currentPlanName, unsavedShareId, scratch, loggedIn, picks],
  () => {
    calcAt.value = new Date()
    const state = planState()
    try {
      // The saved plan this working copy came from is remembered too, so coming back shows it as that plan.
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...state, statsAt: statsAt.value, planId: currentPlanId.value, planName: currentPlanName.value, shareId: unsavedShareId.value, scratch: scratch.value }))
    } catch {
      /* storage unavailable, URL sharing still works */
    }
    // history.replaceState (not router.replace) so syncing the URL never triggers the router's scroll-to-top.
    // A saved plan has its own address and carries nothing in it. A plan that is not saved (at /planner/new) carries itself in the address, signed in or not,
    // so the link can be copied, bookmarked and reloaded; a plan opened from a share link stays marked as one (from=share).
    if (mode.value === 'new') {
      let qs = ''
      if (goals.value.length && !currentPlanId.value) {
        const params = encodePlan({ ...state, summary: linkSummary() })
        if (template.value?.name === 'Shared plan') params.set('from', 'share')
        // Its name goes with it, so a reload does not lose it.
        else if (currentPlanName.value) params.set('name', currentPlanName.value)
        qs = `?${planQuery(params)}`
      } else if (!goals.value.length) {
        // The start page's open list stays in its address, for coming back to it again.
        const type = new URLSearchParams(window.location.search).get('type')
        if (type) qs = `?type=${encodeURIComponent(type)}`
      }
      window.history.replaceState(window.history.state, '', `${route.path}${qs}`)
    }
    setRobots(mode.value === 'overview' || (mode.value === 'new' && !goals.value.length) ? 'index, follow' : 'noindex, follow')
  },
  { deep: true },
)

// --- Progress on each plan card (the overview) ---------------------------------------
// The same "% complete" the plan page shows: how much of the planned training time is behind the player, from their tracked XP.
const progressLoading = ref(false)
let overviewLoaded = false
// The tracked history of each player behind a plan card, by player id: it tells a plan that has not started (or is paused) from one being trained.
const overviewHistory = ref({})
async function loadOverviewPlayers() {
  if (overviewLoaded || !savedPlans.value.some((p) => p.player?.rsn)) return
  overviewLoaded = true
  progressLoading.value = true
  try {
    await store.lookUp(savedPlans.value.map((p) => p.player?.rsn).filter(Boolean))
    const ids = new Set()
    for (const p of savedPlans.value) {
      const rsn = p.player?.rsn
      const found = rsn ? store.players.find((x) => sameName(x.username, rsn) || sameName(x.displayName, rsn)) : null
      if (found) ids.add(found.id)
    }
    await Promise.all(
      [...ids].map((id) =>
        playersApi
          .snapshots(id)
          .then((rows) => (overviewHistory.value = { ...overviewHistory.value, [id]: rows }))
          .catch(() => {}),
      ),
    )
  } catch {
    /* no progress shown without the players */
  } finally {
    progressLoading.value = false
  }
}
watch(showOverview, (on) => on && loadOverviewPlayers(), { immediate: true })
// The player behind a saved plan (if tracked) and the methods the planner skips for them, worked out the way the plan page does it,
// so a card and the plan it opens agree.
function cardContext(p) {
  const rsn = p.player?.rsn
  const found = rsn ? store.players.find((x) => sameName(x.username, rsn) || sameName(x.displayName, rsn)) : null
  const skills = found?.latest?.skills
  const levels = {}
  if (skills) for (const name of SKILL_NAMES) if (Number.isFinite(skills[name]?.level)) levels[name] = skills[name].level
  const ctx = { levels: skills ? levels : null, planned: Object.fromEntries((p.goals || []).map((g) => [g.skill, levelAtXp(g.targetXp, true)])), plannedQuests: plannedQuestReqIds(p.goals || []), confirmations: confirmations.value }
  const blocked = respect.value ? blockedMethodIds(TRAINING_METHODS, ctx) : []
  return { found, skills, blocked, prep: (g) => ({ ...resolveGoal(g, p.globalStrategy, p.gpValue), blockedMethodIds: blocked, doneQuestIds: doneQuestIds.value }) }
}
function cardProgress(p) {
  const { found, skills, prep } = cardContext(p)
  const baseline = p.statsAt || p.createdAt || p.updatedAt
  if (!skills || !baseline || !p.goals?.length) return null
  // Where the plan stands comes from the one place that works it out (utils/dashboard.js planStatus), the same call the dashboard makes, so the card, the
  // plan it opens and the dashboard always say the same thing. A plan not started (nothing gained in its skills yet) or paused has no schedule to be behind.
  const status = planStatus({ ...p, statsAt: baseline }, { latest: found?.latest || { skills }, history: overviewHistory.value[found?.id] || null, confirmations: confirmations.value, respect: respect.value })
  if (!status.tracked) return null
  const start = status.start
  const prog = status.progress
  const live = p.goals.map((g) => liveGoalFor(g, skills[g.skill]?.xp))
  const now = live.map((g) => planGoal(prep(g)))
  // What is still to train, worked out the way the plan page does: the card also shows it beside the plan's whole time.
  const left = planTotals(now, p.hoursPerDay)
  const badge = planBadge(status)
  // When a finished plan was finished: the first tracked snapshot with every goal reached (never before the plan was made), for the completed history.
  let completedAt = null
  if (prog.timePct >= 1) {
    const reached = [...(overviewHistory.value[found?.id] || [])]
      .sort((a, b) => String(a.capturedAt).localeCompare(String(b.capturedAt)))
      .find((snap) => p.goals.every((g) => (snap.skills?.[g.skill]?.xp ?? 0) >= g.targetXp))
    // (never before the plan began: its start, which a date set in the past moves back)
    const t = Math.max(Date.parse(reached?.capturedAt || '') || 0, Date.parse(start.backdated ? start.startedAt : baseline) || 0)
    completedAt = reached && t ? new Date(t).toISOString() : null
  }
  return { completedAt, start: start.state, startManual: start.manual, startedAt: start.manual ? start.startedAt : null, pct: prog.timePct, done: prog.per.filter((x) => x.done).length, total: p.goals.length, hoursLeft: left.totalHours, daysLeft: left.days, badge }
}
// Time and gp for each card, from the plan's own start, skipping methods the player cannot use (as the plan page does).
const overviewSummaries = computed(() => {
  if (!showOverview.value) return {}
  const out = {}
  for (const p of savedPlans.value) {
    try {
      const { found, blocked, skills } = cardContext(p)
      // A start date set in the past: the totals are for what was trained from then, so the skills start from the XP they had that day.
      const back = p.startDated && found ? planStartInfo({ ...p, statsAt: p.statsAt || p.createdAt }, { history: overviewHistory.value[found.id] || null, latest: found.latest }, new Date()) : null
      const base = back?.backdated ? back.baseXp : null
      out[p.id] = summarizePlan({ ...p, hitpointsXp: skills?.Hitpoints?.xp, goals: (p.goals || []).map((g) => ({ ...g, ...(base && base[g.skill] != null ? { currentXp: Math.min(base[g.skill], g.targetXp) } : {}), blockedMethodIds: blocked, doneQuestIds: doneQuestIds.value })) })
    } catch {
      /* the card falls back to its own totals */
    }
  }
  return out
})
const overviewProgress = computed(() => {
  if (!showOverview.value) return {}
  const out = {}
  for (const p of savedPlans.value) {
    try {
      const r = cardProgress(p)
      if (r) out[p.id] = r
    } catch {
      /* a plan that cannot be worked out just shows no progress */
    }
  }
  return out
})

// --- Opening what the address asks for ---------------------------------------------
function applyRestored(restored, keepScratch) {
  members.value = restored.members !== false
  iron.value = restored.iron === true
  build.value = cleanBuild(restored.build)
  ironKind.value = cleanIronKind(restored.ironKind)
  world.value = cleanWorld(restored.world)
  goals.value = applyAccountRules(restored.goals || [])
  picks.value = cleanPicks(restored.picks)
  hoursPerDay.value = restored.hoursPerDay || 2
  username.value = restored.username || ''
  if (GLOBAL_STRATEGIES.includes(restored.strategy)) globalStrategy.value = restored.strategy
  if (restored.gpValue > 0) gpValue.value = restored.gpValue
  statsAt.value = restored.statsAt || null
  scratch.value = keepScratch
  currentPlanId.value = ''
  currentPlanName.value = ''
}
// /planner/new?g=... : a plan carried in the address (a shared link, a plan guide, a calculator).
async function restoreFromQuery() {
  const q = route.query
  const restored = decodePlan(q, SKILL_NAMES)
  if (!restored) return
  // A link made by Share carries the plan and nothing about who made it: opened as a shared plan.
  const fromShare = q.from === 'share' && typeof q.u !== 'string'
  applyRestored(restored, false)
  // An address that does not say how many hours a day (a link from the tracker or a guide) uses the person's own.
  if (q.h == null) hoursPerDay.value = playHours()
  // A plan opened from the quest and diary tracker comes with a name ("Legends' Quest levels"), kept until it is saved.
  if (typeof q.name === 'string' && q.name.trim() && !fromShare && goals.value.length) currentPlanName.value = q.name.trim().slice(0, 60)
  if (fromShare && goals.value.length) {
    template.value = { slug: '', name: 'Shared plan', rsn: '' }
    templatePending.value = true
    scratch.value = true
    // Where the click came from, and a code for the plan, so the owner can tell whose saved plan the link most likely was.
    track('planner_share_link_opened', { goals: goals.value.length, source: referrerSource(document.referrer, window.location.hostname), plan: goalsCode(restored.goals) })
  }
  if (username.value) await loadPlayer()
}
// The plan in progress that was never saved (kept in this browser), for coming back to it or arriving from a calculator.
async function restoreScratchFromStorage() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null')
    if (!saved || !Array.isArray(saved.goals) || !saved.goals.length || saved.planId) return
    // Plans stored before global strategies pinned every goal to a method; the old default now follows the global strategy.
    saved.goals = saved.goals.map((g) => ({ ...g, methodId: g.methodId === AUTO_FAST || !g.methodId ? GLOBAL_STRATEGY : g.methodId, quests: g.quests || [], customXpPerHour: g.customXpPerHour || 0 }))
    applyRestored(saved, !!saved.scratch)
    currentPlanName.value = typeof saved.planName === 'string' ? saved.planName.slice(0, 60) : ''
    if (username.value) await loadPlayer()
  } catch {
    /* nothing to bring back */
  }
}
// The start screen begins with the visitor's own player loaded (the selected profile, or the name saved as theirs). Someone else looked up here stays
// until the visitor goes back to themselves; a plan with goals has its own player and is left alone.
let viewingName = ''
async function prefillOwnProfile() {
  await waitForAuth()
  if (goals.value.length) return
  const want = ownName.value
  if (!want || (viewingName && player.value && sameName(player.value.displayName, viewingName))) return
  if (player.value && sameName(player.value.username, want)) return
  username.value = want
  await loadPlayer()
}
// Choosing another player as yours (the account menu, any Change button) while the start screen is showing loads them.
watch(ownName, (now, was) => {
  if (!now || !was || sameName(now, was) || !showStart.value) return
  viewingName = ''
  username.value = now
  loadPlayer()
})
async function applyNewRoute(first) {
  const q = route.query
  planMissing.value = false
  // The new entry a plan is about to be filled into (see leaveStart): nothing to load from it.
  if (openingDraft) {
    openingDraft = false
    return
  }
  if (q.g) return restoreFromQuery()
  if (typeof q.template === 'string') return loadTemplate(q.template)
  if (typeof q.copy === 'string') return loadCopiedGoal(q)
  if (typeof q.fromProfile === 'string' && typeof q.plan === 'string') return loadProfileTemplate(q.fromProfile, q.plan)
  if (typeof q.u === 'string') {
    // A link to plan for one player (from their profile): their latest saved plan, if they have one.
    const theirs = savedPlans.value.find((p) => p.player?.rsn && sameName(p.player.rsn, q.u))
    if (theirs) return router.replace(planLocation(theirs.id))
    username.value = q.u
    return loadPlayer()
  }
  // A saved plan left open in memory is not "new": start blank. Neither is a draft that was never saved, when the New plan link brings the person here:
  // a draft just made keeps its place, and going back to its own address (which carries it) restores it.
  const keepDraft = draftJustMade
  draftJustMade = false
  if (currentPlanId.value || (goals.value.length && !keepDraft && !first)) {
    // Back from a plan to the page it was made on: what was picked there is picked again, to change or add to.
    if (picks.value && String(window.history.state?.forward || '').includes('draft=')) refillTray(picks.value)
    startNew()
  }
  // Asked for one kind of goal (?type=items): the start page itself, leaving any unsaved draft where it is.
  else if (!goals.value.length && first && !q.type && !q.q) await restoreScratchFromStorage()
  if (!goals.value.length) await prefillOwnProfile()
}
// A saved plan's own address: open it (waiting for the account's plans to arrive if need be), and open its skill if one is named.
async function syncSkillFromRoute() {
  const skill = routeSkill.value && goals.value.some((g) => g.skill === routeSkill.value) ? routeSkill.value : ''
  pathOpen.value = skill
  if (!skill) return
  await nextTick()
  document.getElementById(`path-${skill.toLowerCase()}`)?.scrollIntoView({ behavior: 'smooth', block: isEditSkillRoute.value ? 'start' : 'center' })
}
async function openAsAdmin(id) {
  try {
    const { ref } = await sharedPlansApi.adminFind(id)
    await router.replace({ name: 'adminPlanView', params: { ref } })
    return true
  } catch {
    return false
  }
}
async function applyPlanRoute() {
  const id = routeId.value
  if (currentPlanId.value === id && goals.value.length) {
    planMissing.value = false
    return syncSkillFromRoute()
  }
  let stored = savedPlans.value.find((p) => p.id === id)
  if (!stored) {
    // On another device the plan arrives with the account's data a moment after the page opens.
    await waitForAuth()
    refreshSaved()
    stored = savedPlans.value.find((p) => p.id === id)
  }
  if (!stored) {
    // The site owner can open someone else's plan from its address: it opens read-only, as from the Player plans page.
    if (isAdmin.value && (await openAsAdmin(id))) return
    planMissing.value = true
    return
  }
  planMissing.value = false
  await loadSaved(stored, { silent: true })
  return syncSkillFromRoute()
}
async function applyRoute(first = false) {
  if (route.name === 'planner') {
    const q = route.query
    // Addresses from before plans had their own: /planner?plan=<id>, ?g=..., ?template=..., ?u=...
    if (typeof q.plan === 'string' && savedPlans.value.some((p) => p.id === q.plan)) return router.replace(planLocation(q.plan))
    if (q.g || typeof q.template === 'string' || typeof q.fromProfile === 'string' || typeof q.u === 'string') return router.replace({ name: 'plannerNew', query: q })
    planMissing.value = false
    if (!hasMyPlan.value && !goals.value.length) await prefillOwnProfile()
    return
  }
  if (route.name === 'plannerNew') return applyNewRoute(first)
  return applyPlanRoute()
}
watch(
  () => route.fullPath,
  () => applyRoute(false),
)
// Plans arriving from the account (another device, or just after logging in).
const onSynced = () => {
  refreshSaved()
  if (planMissing.value) applyRoute(false)
}
onMounted(async () => {
  window.addEventListener(SYNCED_EVENT, onSynced)
  await applyRoute(true)
  // Re-hydrate a previously-loaded username so the header and refresh offer reflect the latest snapshot.
  if (username.value && !player.value) await loadPlayer()
})
onBeforeUnmount(() => window.removeEventListener(SYNCED_EVENT, onSynced))
</script>
