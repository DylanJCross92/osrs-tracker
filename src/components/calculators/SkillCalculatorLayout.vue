<template>
  <div class="calc planner">
    <!-- Header -->
    <section class="card calc-hero">
      <div class="calc-hero-main">
        <nav class="calc-crumbs" aria-label="Breadcrumb">
          <RouterLink to="/calculators">Calculators</RouterLink> <span aria-hidden="true">/</span>
          <template v-if="goalPage"><RouterLink :to="`/calculators/${info.slug}`">{{ skill }}</RouterLink> <span aria-hidden="true">/</span> <span>{{ goalPage.label }}</span></template>
          <span v-else>{{ skill }}</span>
        </nav>
        <div class="calc-title">
          <span class="calc-icon"><img :src="skillIconLarge(skill)" :alt="`${skill} icon`" width="52" height="52" /></span>
          <div>
            <span class="calc-eyebrow">{{ info.category }} skill</span>
            <h1>OSRS <span class="home-accent">{{ skill }}</span> {{ goalPage ? `${goalPage.label} ` : '' }}Calculator</h1>
          </div>
        </div>
        <p class="calc-lead">{{ goalPage ? goalPage.lead : info.lead }}</p>
        <ul class="calc-chips">
          <li>Free, no sign-up</li>
          <li>{{ allCount }} training methods</li>
          <li>Time, gp and shareable links</li>
        </ul>
        <div class="calc-head-links">
          <RouterLink to="/planner" class="btn btn-ghost">Account Planner</RouterLink>
          <RouterLink to="/calculators" class="btn btn-ghost">All calculators</RouterLink>
        </div>
      </div>
      <div class="calc-hero-side">
        <h2 class="sec-title">Start from your stats</h2>
        <p class="calc-side-sub">Load your {{ skill }} level and XP by username, or skip this and type them in below.</p>
        <CalcPlayerLookup ref="lookup" :skill="skill" @loaded="onPlayer" @cleared="player = null" />
      </div>
    </section>

    <!-- Inputs -->
    <section class="card">
      <h2 class="sec-title">Your goal</h2>
      <div class="planner-form calc-form">
        <label>
          <span>Current level</span>
          <NumberInput v-model="currentLevelModel" :min="1" :max="126" />
        </label>
        <label>
          <span>Current XP</span>
          <NumberInput v-model="currentXp" :min="0" :max="MAX_XP" />
        </label>
        <label>
          <span>Goal</span>
          <select v-model="targetMode" @change="syncTarget">
            <option value="level">Target level</option>
            <option value="xp">Target XP</option>
            <option value="max">200M XP</option>
          </select>
        </label>
        <label v-if="targetMode === 'level'">
          <span>Target level</span>
          <NumberInput v-model="targetLevel" :min="1" :max="126" />
        </label>
        <label v-else-if="targetMode === 'xp'">
          <span>Target XP</span>
          <NumberInput v-model="targetXpInput" :min="0" :max="MAX_XP" />
        </label>
        <label v-else><span>Target XP</span><input type="text" :value="formatNum(MAX_XP)" disabled /></label>
        <label>
          <span>Playtime per day (hours)</span>
          <NumberInput v-model="hoursPerDayInt" :min="1" :max="24" />
        </label>
      </div>

      <div class="calc-strategy">
        <AccountTypeToggle v-model="members" v-model:iron="iron" label="Account" />
      </div>
      <p v-if="!members && !hasFreeRoute" class="acct-note" role="status">We have no free-to-play route for {{ skill }} yet, so it is worked out with members methods.</p>

      <div class="calc-strategy">
        <span class="strategy-label">Training strategy</span>
        <div class="range-tabs strategy-tabs" role="group" aria-label="Training strategy">
          <button v-for="st in STRATEGIES" :key="st" type="button" :class="{ active: methodChoice === 'strategy' && strategy === st }" :title="STRATEGY_HINTS[st]" @click="setStrategy(st)">{{ TAB_LABELS[st] }}</button>
        </div>
      </div>
      <p class="planner-hint">{{ methodChoice === 'strategy' ? STRATEGY_HINTS[strategy] : 'You picked a specific method below. Choose a strategy above to let the calculator pick the route.' }}</p>

      <div class="calc-method-row">
        <div class="calc-method-picker">
          <span>Training method</span>
          <MethodPicker v-model="methodChoice" :methods="methods" :routes="methodRoutes" :hours-for="hoursForMethod" />
        </div>
        <template v-if="methodChoice === 'custom'">
          <label><span>XP per hour</span><NumberInput v-model="customXp" :min="1" :max="10000000" /></label>
          <label><span>GP per hour (optional)</span><NumberInput v-model="customGp" :min="0" :max="1000000000" allow-empty /></label>
        </template>
      </div>
      <p v-if="method" class="planner-hint">
        {{ method.description }} · {{ method.intensity }} intensity<span class="gp-figure"> ·
        <GpTip :method="method">{{ method.gpPerHour == null ? 'no GP data' : `${formatGp(method.gpPerHour)}/h` }}</GpTip></span>
        <template v-if="method.requirements"> · Needs: {{ method.requirements }}</template>
      </p>
      <details v-if="methods.length > 2" class="planner-all-methods calc-filter" :open="filterOpen" @toggle="filterOpen = $event.target.open">
        <summary>Choose which methods to use<span v-if="excluded.size" class="calc-filter-count"> ({{ allowedCount }} of {{ allCount }} on)</span></summary>
        <p class="planner-hint">The route only uses the methods that are ticked, picking the best one at each level. Untick any you do not want to do.</p>
        <div class="calc-filter-actions">
          <button class="btn btn-ghost" type="button" @click="clearFilter">Use all methods</button>
          <button v-for="pr in presets" :key="pr.label" class="btn btn-ghost" type="button" @click="applyPreset(pr)">{{ pr.label }}</button>
        </div>
        <ul class="calc-filter-list">
          <li v-for="meth in methods" :key="meth.id">
            <label>
              <input type="checkbox" :checked="!excluded.has(meth.id)" :disabled="!excluded.has(meth.id) && allowedCount <= 1" @change="toggleMethod(meth.id)" />
              <span>{{ meth.name }}<small> lvl {{ meth.minLevel }}{{ meth.maxLevel != null ? ` to ${meth.maxLevel}` : '+' }}</small></span>
            </label>
          </li>
        </ul>
      </details>
      <p v-if="inputError" class="planner-error">{{ inputError }}</p>
    </section>

    <!-- Results -->
    <section class="card calc-results" aria-live="polite">
      <h2 class="sec-title">Results</h2>
      <template v-if="plan && plan.remainingXp > 0">
        <div class="plan-tiles">
          <div class="plan-tile"><span>XP remaining</span><b>{{ formatNum(plan.remainingXp) }}</b><small v-if="plan.questXp">{{ formatNum(plan.questXp) }} covered by quests</small></div>
          <div class="plan-tile"><span>Estimated time</span><b>{{ formatHours(plan.hours) }}</b><small>{{ levelAtXp(currentXpNum, true) }} → {{ levelAtXp(targetXpNum, true) }}</small><small v-if="typicalExtra > 0.05" class="plan-typical" title="The time above is the best case the wiki gives for these methods. A typical player is slower: this is our estimate.">about {{ formatHours(plan.hours + typicalExtra) }} at a typical pace</small></div>
          <div class="plan-tile gp-figure">
            <span>Estimated GP</span>
            <b :class="gpClass(plan.netGp)">{{ plan.netGp == null ? 'No GP data' : formatGp(plan.netGp) }}</b>
            <small v-if="plan.gpPartial" class="gp-incomplete">Incomplete: some steps are unpriced</small>
            <small v-else-if="plan.netGp != null">{{ plan.netGp >= 0 ? 'estimated profit' : 'estimated cost' }}</small>
          </div>
          <div class="plan-tile plan-tile-finish">
            <span>Completion</span>
            <b>{{ days == null ? '-' : `${days.toLocaleString('en-US')} day${days === 1 ? '' : 's'}` }}</b>
            <small v-if="finishDate">≈ {{ finishDate.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) }} at {{ hoursPerDay }} h/day</small>
          </div>
        </div>

        <ul v-if="extras.length" class="calc-extras">
          <li v-for="e in extras" :key="e.label"><span>{{ e.label }}</span><b :class="e.cls">{{ e.value }}</b></li>
        </ul>
        <p v-if="plan.warning" class="planner-warning">⚠ {{ plan.warning }}</p>

        <div class="calc-actions">
          <CopyButton class="btn btn-primary" :action="copyLink">Copy link</CopyButton>
          <button class="btn btn-ghost" type="button" @click="addToPlanner">Add to Account Planner</button>
        </div>
        <p v-if="ironModeRef" class="planner-hint">Time is an approximate estimate from community rates. It does not include the time to gather the supplies below.</p>
        <p class="planner-hint gp-figure">
          GP and time are approximate estimates from community rates, net of supplies and loot.
          <template v-if="priceStatus.loaded">Methods that use or make items with a Grand Exchange price are worked out from live prices<template v-if="priceStatus.updatedAt"> (updated {{ ago(priceStatus.updatedAt) }})</template>, after the 2% tax; the others use saved estimates.</template>
          <template v-else>Prices come from the planner's catalog.</template>
        </p>
        <p v-if="priceStatus.loaded" class="planner-hint gp-figure"><PriceBasisToggle /></p>
      </template>
      <p v-else class="empty-hint">{{ inputError ? 'Fix the goal above to see your results.' : 'You have already reached this target. Pick a higher goal.' }}</p>
    </section>

    <template v-if="plan && plan.remainingXp > 0">
      <!-- Agility laps -->
      <section v-if="laps.length" class="card">
        <h2 class="sec-title">Laps and marks of grace</h2>
        <div class="planner-table-scroll">
          <table class="planner-table">
            <thead><tr><th>Course</th><th>Levels</th><th class="num">Laps</th><th class="num">Marks of grace</th></tr></thead>
            <tbody>
              <tr v-for="l in laps" :key="l.name">
                <td>{{ l.name }}</td>
                <td>{{ l.levels }}</td>
                <td class="num">{{ l.laps == null ? 'No lap data' : formatNum(l.laps) }}</td>
                <td class="num">{{ l.laps == null ? '-' : !l.marks ? 'None' : l.marks[0] === l.marks[1] ? `~${formatNum(l.marks[0])}` : `${formatNum(l.marks[0])} to ${formatNum(l.marks[1])}` }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="planner-hint">Laps use each course's xp per lap. Marks of grace are the wiki's per-hour range, which depends on your Achievement Diaries.</p>
      </section>

      <!-- Resources -->
      <section v-if="hasMaterials" class="card"><PlannerMaterials :plan="plan" :title="info.resources" /></section>

      <!-- Comparison -->
      <section v-if="methods.length > 1" class="card">
        <PlannerCompare :goal="goal" :plans="strategyPlans" :plan="plan" :selected-id="resolvedId" open-methods @pick="pickRoute" />
      </section>

      <!-- Quests -->
      <section v-if="hasQuests" class="card">
        <PlannerQuests v-model="quests" :skill="skill" :current-xp="currentXpNum" :target-xp="targetXpNum" :method-id="resolvedId" />
      </section>

      <!-- Route -->
      <section class="card">
        <details class="planner-all-methods calc-route" open>
          <summary>Level-by-level route</summary>
          <PlannerRoute :segments="plan.segments" />
          <div class="calc-actions">
            <RouteImageButton :skill="skill" :start-level="levelAtXp(currentXpNum, true)" :end-level="levelAtXp(targetXpNum, true)" :segments="plan.segments" :hours="plan.hours" :net-gp="plan.netGp" :label="routeLabel" :url="shareUrl()" />
          </div>
        </details>
      </section>
    </template>

    <!-- Goal pages add their quick answer, tables and FAQ here -->
    <slot name="after-results" />

    <!-- The skill's own page answers "how long is 99" before anything is typed (goal pages have their own answer) -->
    <CalcSkillSummary v-if="!goalPage" :info="info" />

    <!-- Guide -->
    <section class="card calc-guide">
      <h2 class="sec-title">How the {{ skill }} calculator works</h2>
      <p v-for="(para, i) in info.guide" :key="i">{{ para }}</p>
      <p>XP remaining comes from your current XP, not just your level, using the game's own XP table. Time is XP divided by each method's XP per hour, and the route switches method whenever a better one unlocks at a higher level. <RouterLink to="/planner">Combine several skills in the Account Planner</RouterLink> to see the total time for a whole account. Browse every <RouterLink :to="`/methods/${info.slug}`">{{ skill }} training method</RouterLink> with its XP and GP per hour.<template v-if="questXpLink"> Some quests hand out {{ skill }} XP for free, so see the <RouterLink :to="questXpLink">quests that give {{ skill }} XP</RouterLink> before you start.</template></p>
      <div class="calc-related">
        <b>Popular {{ skill }} goals</b>
        <RouterLink v-for="g in goalLinks" :key="g.slug" :to="`/calculators/${info.slug}/${g.slug}`" :class="{ 'is-current': goalPage && goalPage.slug === g.slug }">{{ skill }} {{ g.label }}</RouterLink>
      </div>
      <div class="calc-related">
        <b>More calculators</b>
        <RouterLink v-for="r in related" :key="r.slug" :to="`/calculators/${r.slug}`">{{ r.name }}</RouterLink>
        <RouterLink to="/calculators">All calculators</RouterLink>
      </div>
    </section>
  </div>
</template>

<script setup>
import CopyButton from '@/components/CopyButton.vue'
import { questXpPath } from '@/data/questPaths'
import AccountTypeToggle from '@/components/AccountTypeToggle.vue'
import { ironModeRef, ironPref, useAccountType } from '@/composables/useAccountType'
import { ironStrategy } from '@/utils/ironman'
import { freeMethodIds } from '@/utils/membership'
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import NumberInput from '@/components/NumberInput.vue'
import GpTip from '@/components/planner/GpTip.vue'
import PlannerRoute from '@/components/planner/PlannerRoute.vue'
import PlannerQuests from '@/components/planner/PlannerQuests.vue'
import PlannerCompare from '@/components/planner/PlannerCompare.vue'
import PlannerMaterials from '@/components/planner/PlannerMaterials.vue'
import MethodPicker from '@/components/planner/MethodPicker.vue'
import RouteImageButton from '@/components/planner/RouteImageButton.vue'
import CalcPlayerLookup from '@/components/calculators/CalcPlayerLookup.vue'
import CalcSkillSummary from '@/components/calculators/CalcSkillSummary.vue'
import { useToast } from '@/composables/useToast'
import { track } from '@/utils/analytics'
import { skillIconLarge } from '@/utils/osrsSkills'
import { getMethod, methodsForSkill } from '@/data/trainingMethods'
import { questsForSkill } from '@/data/quests'
import { useDoneQuests } from '@/composables/useDoneQuests'
import { SKILL_INFO } from '@/data/skillInfo'
import { rateLabel, typicalExtraHours } from '@/utils/methodRates'
import { goalsForSkill } from '@/data/calculatorGoals'
import {
  MAX_XP,
  AUTO_FAST,
  AUTO_CHEAP,
  AUTO_BALANCED,
  AUTO_PROFIT,
  DEFAULT_GP_VALUE,
  isAuto,
  xpAtLevel,
  levelAtXp,
  planGoal,
  compareStrategies,
  compareMethods,
  relevantMethods,
  profitableMethods,
  formatNum,
  formatHours,
  formatGp,
} from '@/utils/planner'
import { STRATEGY_LABELS, materialsForPlan } from '@/utils/plannerTools'
import { addGoalToPlan } from '@/utils/addGoalToPlan'
import { trackGuide } from '@/utils/guideTrack'
import { agilityLaps, METHOD_PRESETS } from '@/utils/calculatorExtras'
import { useLivePrices } from '@/composables/useLivePrices'
import PriceBasisToggle from '@/components/PriceBasisToggle.vue'
import { ago } from '@/components/admin/stats/statsFormat'

// The Grand Exchange prices behind every gp figure on this page.
const { priceStatus } = useLivePrices()

const props = defineProps({
  info: { type: Object, required: true },
  // Set on /calculators/<skill>/<from>-to-<to>: { from, to, label, lead, slug } preloads that goal.
  goalPage: { type: Object, default: null },
})
const route = useRoute()
const router = useRouter()
const { showToast } = useToast()

const skill = props.info.name
const BASE_STRATEGIES = [AUTO_FAST, AUTO_CHEAP, AUTO_BALANCED]
const STRATEGY_HINTS = {
  [AUTO_FAST]: 'Minimises training time, whatever it costs.',
  [AUTO_CHEAP]: 'Minimises net gp spent, even if it is slower.',
  [AUTO_BALANCED]: 'A middle ground between speed and cost.',
  [AUTO_PROFIT]: 'Uses whichever method makes the most gp per hour at each level, and the cheapest one where nothing makes money.',
}
const TAB_LABELS = { [AUTO_FAST]: 'Fastest', [AUTO_CHEAP]: 'Cheapest', [AUTO_BALANCED]: 'Balanced', [AUTO_PROFIT]: 'Profitable' }

// --- Inputs (validated from the URL so shared links restore the same calculation) ---
const q = route.query
const intParam = (v, lo, hi) => {
  const n = parseInt(Array.isArray(v) ? v[0] : v, 10)
  return Number.isFinite(n) ? Math.min(Math.max(n, lo), hi) : null
}
const strParam = (v) => (typeof v === 'string' ? v : Array.isArray(v) && typeof v[0] === 'string' ? v[0] : '')

// A new account has 10 Hitpoints (1,154 XP), not 1: the plain Hitpoints calculator starts there, as the goal pages do.
const currentXp = ref(intParam(q.currentXp, 0, MAX_XP) ?? (props.goalPage ? xpAtLevel(props.goalPage.from) : skill === 'Hitpoints' ? xpAtLevel(10) : 0))
const targetMode = ref('level')
const targetLevel = ref(props.goalPage ? props.goalPage.to : 99)
const targetXpInput = ref(xpAtLevel(targetLevel.value))
const hoursPerDay = ref(intParam(q.hours, 1, 24) ?? 2)
const strategy = ref(ironPref() ? ironStrategy(AUTO_FAST) : AUTO_FAST)
const methodChoice = ref('strategy')
const customXp = ref(intParam(q.rate, 1, 10_000_000) ?? 50000)
const customGp = ref(intParam(q.gp, 0, 1_000_000_000))
const doneQuestIds = useDoneQuests()
const quests = ref([])
// Methods the user switched off, so routes only use the rest. Stored as the ones to skip.
const allSkillMethods = methodsForSkill(skill)
const excluded = ref(new Set())
// The panel's open state is ours, so ticking boxes never re-opens or closes it.
const filterOpen = ref(false)

// Past 99, aim at the next level instead of a target you already have.
if (levelAtXp(currentXp.value, true) >= targetLevel.value && levelAtXp(currentXp.value, true) >= 99) targetLevel.value = Math.min(levelAtXp(currentXp.value, true) + 1, 126)
if (intParam(q.targetXp, 1, MAX_XP) != null) {
  targetMode.value = intParam(q.targetXp, 1, MAX_XP) >= MAX_XP ? 'max' : 'xp'
  targetXpInput.value = intParam(q.targetXp, 1, MAX_XP)
} else if (intParam(q.targetLevel, 1, 126) != null) {
  targetLevel.value = intParam(q.targetLevel, 1, 126)
}

const methodParam = strParam(q.method)
const STRATEGY_BY_NAME = { fastest: AUTO_FAST, cheapest: AUTO_CHEAP, balanced: AUTO_BALANCED }
if (STRATEGY_BY_NAME[methodParam]) strategy.value = STRATEGY_BY_NAME[methodParam]
else if (methodParam === 'profitable') strategy.value = AUTO_PROFIT
else if (methodParam === 'custom') methodChoice.value = 'custom'
else if (methodParam) {
  // Accept "prifddinas" or the full id "agility-prifddinas".
  const id = methodParam.startsWith(`${props.info.slug}-`) ? methodParam : `${props.info.slug}-${methodParam}`
  if (getMethod(id)?.skill === skill) methodChoice.value = id
}
excluded.value = new Set(
  strParam(q.skip)
    .split(',')
    .map((x) => (x.startsWith(`${props.info.slug}-`) ? x : `${props.info.slug}-${x}`))
    .filter((id) => allSkillMethods.some((m) => m.id === id)),
)
if (excluded.value.size >= allSkillMethods.length) excluded.value = new Set()
filterOpen.value = excluded.value.size > 0
quests.value = strParam(q.quests)
  .split(',')
  .filter((id) => questsForSkill(skill).some((x) => x.id === id))

const currentXpNum = computed(() => Math.min(Math.max(Math.floor(currentXp.value || 0), 0), MAX_XP))
const targetXpNum = computed(() => {
  if (targetMode.value === 'max') return MAX_XP
  if (targetMode.value === 'level') return xpAtLevel(targetLevel.value || 1)
  return Math.min(Math.floor(targetXpInput.value || 0), MAX_XP)
})
const currentLevelModel = computed({
  get: () => levelAtXp(currentXpNum.value, true),
  set: (v) => {
    if (v != null) currentXp.value = xpAtLevel(Math.min(Math.max(v, 1), 126))
  },
})
const hoursPerDayInt = computed({
  get: () => hoursPerDay.value,
  set: (v) => (hoursPerDay.value = v || 1),
})
function syncTarget() {
  if (targetMode.value === 'level') targetXpInput.value = xpAtLevel(targetLevel.value || 1)
  else if (targetMode.value === 'max') targetXpInput.value = MAX_XP
}
watch(targetLevel, syncTarget)

const inputError = computed(() => {
  if (currentXpNum.value >= MAX_XP) return 'You already have 200M XP in this skill.'
  if (targetMode.value === 'level' && !(targetLevel.value >= 1 && targetLevel.value <= 126)) return 'Target level must be between 1 and 126.'
  if (targetXpNum.value <= currentXpNum.value) return 'Your target has to be higher than your current XP.'
  if (methodChoice.value === 'custom' && !(customXp.value > 0)) return 'Enter an XP/hour rate for a custom method.'
  return ''
})

// --- Methods and calculation (the Account Planner's engine) ---
// Free-to-play or members, the same everywhere on the site (see useAccountType.js). Free-to-play keeps the free methods only (for a skill that has some).
const { members: membersRef, iron: ironRef, setMembersPref, setIronPref } = useAccountType()
const members = computed({ get: () => membersRef.value, set: (v) => setMembersPref(v) })
// An ironman gathers what it needs: the cheapest route leads, and making gp is not offered.
const iron = computed({
  get: () => ironRef.value,
  set: (v) => {
    setIronPref(v)
    if (v) setStrategy(ironStrategy(strategy.value))
  },
})
const freeIds = freeMethodIds(skill)
const hasFreeRoute = freeIds.length > 0
const freeOnly = computed(() => !members.value && hasFreeRoute)
const methods = computed(() => relevantMethods(skill, levelAtXp(currentXpNum.value, true), levelAtXp(targetXpNum.value, true)).filter((m) => !freeOnly.value || freeIds.includes(m.id)))
const method = computed(() => (isAuto(resolvedId.value) || resolvedId.value === 'custom' ? null : getMethod(resolvedId.value)))
const methodRoutes = computed(() => [{ value: 'strategy', label: `Best route (${STRATEGY_LABELS[strategy.value]})`, sub: 'Picks the best method at every level' }])
// The Profitable strategy only appears when something can actually make gp between your levels.
const STRATEGIES = computed(() => (hasProfit.value && !ironRef.value ? [...BASE_STRATEGIES, AUTO_PROFIT] : BASE_STRATEGIES))
const hasProfit = computed(() => profitableMethods(skill, levelAtXp(currentXpNum.value, true), levelAtXp(targetXpNum.value, true)).length > 0)
const resolvedId = computed(() => (methodChoice.value === 'strategy' ? strategy.value : methodChoice.value))
const goal = computed(() => ({
  skill,
  currentXp: currentXpNum.value,
  targetXp: targetXpNum.value,
  methodId: resolvedId.value,
  customXpPerHour: methodChoice.value === 'custom' ? customXp.value : 0,
  customGpPerHour: methodChoice.value === 'custom' && customGp.value != null ? customGp.value : undefined,
  gpValuePerHour: DEFAULT_GP_VALUE,
  quests: quests.value,
  doneQuestIds: doneQuestIds.value,
  allowedMethodIds: allowedIds.value,
}))
const allCount = allSkillMethods.length
const allowedCount = computed(() => allCount - excluded.value.size)
const allowedIds = computed(() => {
  const kept = excluded.value.size ? allSkillMethods.filter((m) => !excluded.value.has(m.id)).map((m) => m.id) : null
  if (!freeOnly.value) return kept
  const free = kept ? kept.filter((id) => freeIds.includes(id)) : freeIds
  return free.length ? free : freeIds
})
const presets = METHOD_PRESETS[skill] || []
function toggleMethod(id) {
  const next = new Set(excluded.value)
  if (next.has(id)) next.delete(id)
  else if (allCount - next.size > 1) next.add(id)
  excluded.value = next
  track('calc_method_filter', { skill })
}
function clearFilter() {
  excluded.value = new Set()
}
function applyPreset(pr) {
  excluded.value = new Set(allSkillMethods.filter((m) => !pr.keep.includes(m.id)).map((m) => m.id))
  track('calc_method_preset', { skill, preset: pr.label })
}
const plan = computed(() => (inputError.value ? null : planGoal(goal.value)))
// How much longer the plan takes at a typical pace than at the best case the wiki gives (0 when its methods do not vary much).
const typicalExtra = computed(() => (plan.value ? typicalExtraHours(plan.value) : 0))
const strategyPlans = computed(() => (inputError.value ? null : compareStrategies(goal.value)))
// The hours the whole goal takes on each method, worked out the same way as the compare table, so the picker can show them (no goal yet: none).
const methodHours = computed(() => {
  if (inputError.value || !(plan.value && plan.value.remainingXp > 0)) return new Map()
  return new Map(compareMethods(goal.value).map((r) => [r.method.id, r.plan.hours]))
})
const hoursForMethod = (m) => methodHours.value.get(m.id) ?? null

// A method that no longer applies after the levels change falls back to the best route.
watch(methods, (list) => {
  if (methodChoice.value !== 'strategy' && methodChoice.value !== 'custom' && !list.some((m) => m.id === methodChoice.value)) methodChoice.value = 'strategy'
})
watch(
  hasProfit,
  (v) => {
    if (!v && strategy.value === AUTO_PROFIT) strategy.value = AUTO_FAST
  },
  { immediate: true },
)

function setStrategy(st) {
  strategy.value = st
  methodChoice.value = 'strategy'
  track('calc_strategy', { skill, strategy: st })
}
function pickRoute(id) {
  if (id === AUTO_PROFIT || BASE_STRATEGIES.includes(id)) setStrategy(id)
  else methodChoice.value = id
}

// --- Results extras: only what the selected route can really support ---
const days = computed(() => (plan.value?.hours != null && hoursPerDay.value > 0 ? Math.ceil(plan.value.hours / hoursPerDay.value) : null))
const finishDate = computed(() => (days.value != null ? new Date(Date.now() + days.value * 86_400_000) : null))
const materials = computed(() => (plan.value ? materialsForPlan(plan.value) : { rows: [], totals: [], actions: 0 }))
const hasMaterials = computed(() => materials.value.rows.length > 0)
const lapData = computed(() => (skill === 'Agility' && plan.value ? agilityLaps(plan.value) : { rows: [], complete: false }))
const laps = computed(() => lapData.value.rows)
const hasQuests = computed(() => questsForSkill(skill).length > 0)
const gpClass = (gp) => (gp == null ? '' : gp >= 0 ? 'planner-gain' : 'planner-cost')
const extras = computed(() => {
  const p = plan.value
  const out = []
  if (!p || !(p.hours > 0)) return out
  out.push({ label: 'Average XP per hour', value: formatNum(p.remainingXp / p.hours) })
  if (typicalExtra.value > 0.05) out.push({ label: 'At a typical pace', value: formatNum(p.remainingXp / (p.hours + typicalExtra.value)) })
  if (p.netGp != null && !ironModeRef.value) out.push({ label: 'Average GP per hour', value: formatGp(p.netGp / p.hours), cls: gpClass(p.netGp) })
  if (hasMaterials.value && materials.value.actions > 0) out.push({ label: 'Actions required', value: formatNum(materials.value.actions) })
  if (laps.value.length && lapData.value.complete) out.push({ label: 'Laps required', value: formatNum(laps.value.reduce((a, l) => a + l.laps, 0)) })
  return out
})

function methodLabel(meth, list) {
  const fastest = list.reduce((a, b) => (b.xpPerHour > a.xpPerHour ? b : a), list[0])
  const profit = list.filter((x) => x.gpPerHour != null && x.gpPerHour > 0)
  const top = profit.length ? profit.reduce((a, b) => (b.gpPerHour > a.gpPerHour ? b : a)) : null
  const tags = [meth.id === fastest.id ? 'fastest here' : '', top && meth.id === top.id ? 'MOST PROFITABLE' : meth.gpPerHour > 0 ? 'Profitable' : ''].filter(Boolean)
  const gp = meth.gpPerHour == null ? 'no gp data' : `${formatGp(meth.gpPerHour)}/h`
  return `${meth.name} · lvl ${meth.minLevel}+ · ~${rateLabel(meth)} xp/h · ${gp}${tags.length ? ` · ${tags.join(', ')}` : ''}`
}

// --- Player lookup ---
const player = ref(null)
function onPlayer(p) {
  player.value = p
  trackGuide('account_loaded', guide)
  const xp = p.latest?.skills?.[skill]?.xp
  if (xp != null) {
    currentXp.value = xp
    if (levelAtXp(xp, true) >= 99 && targetMode.value === 'level') targetLevel.value = Math.min(levelAtXp(xp, true) + 1, 126)
  }
}

// --- Sharing ---
function shareParams() {
  const p = new URLSearchParams()
  p.set('currentXp', String(currentXpNum.value))
  if (targetMode.value === 'level') p.set('targetLevel', String(targetLevel.value))
  else p.set('targetXp', String(targetXpNum.value))
  const idParam = methodChoice.value === 'strategy' ? { [AUTO_FAST]: 'fastest', [AUTO_CHEAP]: 'cheapest', [AUTO_BALANCED]: 'balanced', [AUTO_PROFIT]: 'profitable' }[strategy.value] : methodChoice.value === 'custom' ? 'custom' : methodChoice.value.replace(`${props.info.slug}-`, '')
  p.set('method', idParam)
  if (methodChoice.value === 'custom') {
    p.set('rate', String(customXp.value))
    if (customGp.value != null) p.set('gp', String(customGp.value))
  }
  if (hoursPerDay.value !== 2) p.set('hours', String(hoursPerDay.value))
  if (quests.value.length) p.set('quests', quests.value.join(','))
  if (excluded.value.size) p.set('skip', [...excluded.value].map((id) => id.replace(`${props.info.slug}-`, '')).join(','))
  return p
}
const pagePath = props.goalPage ? `/calculators/${props.info.slug}/${props.goalPage.slug}` : `/calculators/${props.info.slug}`
const shareUrl = () => `${window.location.origin}${pagePath}?${shareParams().toString()}`

watch(
  [currentXpNum, targetXpNum, targetMode, targetLevel, methodChoice, strategy, customXp, customGp, hoursPerDay, quests, excluded],
  () => window.history.replaceState(window.history.state, '', `${pagePath}?${shareParams().toString()}`),
  { deep: true },
)

// Copied links say they were shared, so the site can count the people who arrive through them.
function withShareMark(url) {
  try {
    const u = new URL(url, window.location.origin)
    u.searchParams.set('from', 'share')
    return u.toString()
  } catch {
    return url
  }
}

async function copyLink() {
  track('calc_share', { skill, item: String(skill) })
  try {
    await navigator.clipboard.writeText(withShareMark(shareUrl()))
    showToast('Calculator link copied')
    return true
  } catch {
    showToast('Could not copy, select and copy the address bar instead.')
    return false
  }
}

// The line under the title of the route picture: the picked method, or the best-route strategy.
const routeLabel = computed(() => {
  const method = methodChoice.value === 'strategy' ? null : getMethod(methodChoice.value)
  return method ? `Using ${method.name}` : `${STRATEGY_LABELS[strategy.value] || 'Fastest'} route`
})

// Adds (or replaces) this skill's goal in the Account Planner plan, then opens the planner.
function addToPlanner() {
  track('calc_add_to_planner', { skill })
  trackGuide('planner_open', guide)
  router.push(
    addGoalToPlan({
      goal: {
        skill,
        currentXp: currentXpNum.value,
        targetXp: targetXpNum.value,
        methodId: methodChoice.value === 'strategy' ? strategy.value : resolvedId.value,
        customXpPerHour: methodChoice.value === 'custom' ? customXp.value : 0,
        quests: [...quests.value],
        allowedMethodIds: allowedIds.value || undefined,
      },
      hoursPerDay: hoursPerDay.value,
      username: player.value?.username || '',
    }),
  )
}

// The training page funnel: seen, inputs changed by the visitor, a player loaded, the planner opened (see utils/guideTrack.js).
const guide = { template: props.goalPage ? 'goal' : 'calculator', skill }
watch([currentXp, targetLevel, targetXpInput, methodChoice, strategy], () => {
  if (!player.value) trackGuide('calc_used', guide)
})

const goalLinks = goalsForSkill(props.info)
const questXpLink = computed(() => questXpPath(props.info.name, props.info.slug))
const related = computed(() => SKILL_INFO.filter((x) => x.category === props.info.category && x.slug !== props.info.slug).slice(0, 6))

onMounted(() => {
  track('calc_view', { skill, goal: props.goalPage ? props.goalPage.label : 'default' })
  trackGuide('view', guide)
})
</script>
