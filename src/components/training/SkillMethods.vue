<template>
  <div class="calc-dir planner tr">
    <header class="tr-head">
      <nav class="calc-crumbs" aria-label="Breadcrumb"><RouterLink to="/methods">Training methods</RouterLink> <span aria-hidden="true">/</span> <span>{{ hub.skill }}</span></nav>
      <h1><img :src="skillIconSrc(hub.skill)" :alt="`${hub.skill} icon`" width="28" height="28" />OSRS {{ hub.skill }} Training Methods</h1>
      <p class="calc-lead">Compare {{ hub.methods.length }} ways to train {{ hub.skill }}, from level {{ hub.methods[0].minLevel }} to 99, with XP per hour, GP per hour and effort for each.</p>
      <p v-if="afkGuide" class="tr-jump"><RouterLink :to="afkGuide.path">{{ afkGuide.label }}</RouterLink></p>
    </header>

    <section class="tr-account" aria-label="Your account">
      <h2 class="sec-title">Make it about your account <small>optional</small></h2>
      <CalcPlayerLookup :skill="hub.skill" @loaded="onPlayer" @cleared="clearPlayer" />
    </section>

    <section class="tr-picks" aria-label="Recommended methods">
      <div v-for="p in picks" :key="p.kind" class="tr-pick" :class="{ 'gp-figure': p.kind === 'profit' }">
        <span class="tr-pick-kind">{{ p.label }}</span>
        <RouterLink :to="methodPath(p.method)" class="tr-pick-name">{{ p.method.name }}</RouterLink>
        <b>{{ p.kind === 'profit' ? gpLabel(p.gp) : `${shortRate(p.rate)} XP/h` }}</b>
        <small>{{ player ? `At your level ${level}` : `At level ${p.level}` }} · {{ p.status.text }}</small>
        <button class="btn btn-ghost" type="button" @click="planMethod(p.method)">Plan this</button>
      </div>
    </section>

    <section class="tr-sec" aria-labelledby="tr-all-h">
      <h2 id="tr-all-h">All training methods</h2>
      <div class="tr-chips" role="group" aria-label="Quick filters">
        <button type="button" :class="{ on: isAll }" :aria-pressed="isAll" @click="reset">All methods</button>
        <button type="button" :class="{ on: effort === 'AFK' }" :aria-pressed="effort === 'AFK'" @click="effort = effort === 'AFK' ? '' : 'AFK'">AFK</button>
        <button type="button" :class="{ on: sort === 'xp' }" :aria-pressed="sort === 'xp'" @click="toggleSort('xp')">Fastest</button>
        <button v-if="!iron" type="button" :class="{ on: gp === 'profit' }" :aria-pressed="gp === 'profit'" @click="toggleProfit">Profitable</button>
        <button type="button" :class="{ on: unlockedOnly }" :aria-pressed="unlockedOnly" @click="unlockedOnly = !unlockedOnly">Unlocked</button>
      </div>
      <div class="tr-filters">
        <label><span>Level</span><NumberInput v-model="levelFilter" :min="1" :max="99" allow-empty /></label>
        <label>
          <span>Effort</span>
          <select v-model="effort"><option value="">Any</option><option v-for="e in EFFORTS" :key="e" :value="e">{{ e }}</option></select>
        </label>
        <label class="gp-figure">
          <span>Budget</span>
          <select v-model="gp"><option value="">Any cost</option><option value="nocost">Costs nothing</option><option value="profit">Makes gp</option></select>
        </label>
        <label class="tr-check"><input v-model="noSupplies" type="checkbox" /> <span>Nothing to gather first</span></label>
        <AccountTypeToggle v-model="members" v-model:iron="iron" />
      </div>
      <p class="planner-hint" role="status">
        Showing {{ rows.length }} of {{ all.length }} methods.
        <template v-if="unlockedOnly && unconfirmed"> {{ unconfirmed }} more need something not confirmed yet.</template>
      </p>

      <table class="planner-table tr-table">
        <thead>
          <tr>
            <th v-for="c in COLUMNS" :key="c.key" :class="c.cls" :aria-sort="sort === c.key ? (dir > 0 ? 'ascending' : 'descending') : 'none'">
              <button type="button" @click="toggleSort(c.key)">{{ c.label }}<span aria-hidden="true">{{ sort === c.key ? (dir > 0 ? ' ▲' : ' ▼') : '' }}</span></button>
            </th>
            <th><span class="sr-only">Plan</span></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in rows" :key="r.method.id">
            <td class="tr-name">
              <RouterLink :to="methodPath(r.method)">{{ r.method.name }}</RouterLink>
              <small v-if="r.status.state !== 'open'" :class="`is-${r.status.state}`">{{ r.status.text }}</small>
            </td>
            <td data-label="Levels">{{ r.method.maxLevel == null ? `${r.method.minLevel}+` : `${r.method.minLevel} to ${r.method.maxLevel}` }}</td>
            <td class="num" data-label="XP/h">{{ rateLabel(r.method) }}</td>
            <td class="num gp-figure" data-label="GP/h">{{ gpLabel(r.method.gpPerHour) }}</td>
            <td data-label="Effort">{{ r.method.intensity }}</td>
            <td class="tr-plan"><button class="btn-text" type="button" :aria-label="`Plan ${r.method.name}`" @click="planMethod(r.method)">Plan</button></td>
          </tr>
        </tbody>
      </table>
      <p v-if="!rows.length" class="empty-hint">No method matches. <button class="btn-text" type="button" @click="reset">Show them all</button></p>
      <button class="btn btn-primary tr-cta" type="button" @click="planSkill">Build a complete {{ level }}–99 {{ hub.skill }} plan →</button>
      <p>
        <template v-if="hub.hasCalc"><RouterLink :to="`/calculators/${hub.slug}`">{{ hub.skill }} calculator</RouterLink> · </template>
        <template v-if="questXpLink"><RouterLink :to="questXpLink">Quests that give {{ hub.skill }} XP</RouterLink> · </template>
        <RouterLink to="/methods">All training methods</RouterLink> · <RouterLink to="/planner">Account Planner</RouterLink>
      </p>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import NumberInput from '@/components/NumberInput.vue'
import AccountTypeToggle from '@/components/AccountTypeToggle.vue'
import CalcPlayerLookup from '@/components/calculators/CalcPlayerLookup.vue'
import { methodsForSkill } from '@/data/trainingMethods'
import { hasMethodPage, methodPath } from '@/data/methodPages'
import { afkGuideFor } from '@/data/trainingLists'
import { questXpPath } from '@/data/questPaths'
import { useRequirements } from '@/composables/useRequirements'
import { useAccountType } from '@/composables/useAccountType'
import { useLivePrices } from '@/composables/useLivePrices'
import { EFFORTS, eligibility, filterMethods, gpLabel, lastLevel, pickMethods, sortMethods } from '@/utils/trainingGuide'
import { rateLabel, shortRate } from '@/utils/methodRates'
import { ironStrategy } from '@/utils/ironman'
import { AUTO_FAST, levelAtXp, xpAtLevel } from '@/utils/planner'
import { skillIconSrc } from '@/utils/osrsSkills'
import { addGoalToPlan } from '@/utils/addGoalToPlan'
import { trackGuide } from '@/utils/guideTrack'

const props = defineProps({ hub: { type: Object, required: true } })
const router = useRouter()
useLivePrices()
const { confirmations } = useRequirements()
const { members: membersRef, iron: ironRef, setMembersPref, setIronPref } = useAccountType()
const members = computed({ get: () => membersRef.value, set: (v) => setMembersPref(v) })
const iron = computed({ get: () => ironRef.value, set: (v) => setIronPref(v) })

const guide = { template: 'skill', skill: props.hub.skill }
const afkGuide = afkGuideFor(props.hub.skill)
const questXpLink = computed(() => questXpPath(props.hub.skill, props.hub.slug))
const all = computed(() => methodsForSkill(props.hub.skill).filter(hasMethodPage))
const firstLevel = props.hub.skill === 'Hitpoints' ? 10 : 1

const player = ref(null)
const level = computed(() => (player.value ? levelAtXp(player.value.latest?.skills?.[props.hub.skill]?.xp || 0, true) : firstLevel))
const levels = computed(() =>
  player.value ? Object.fromEntries(Object.entries(player.value.latest?.skills || {}).map(([skill, s]) => [skill, levelAtXp(s.xp, true)])) : levelFilter.value ? { [props.hub.skill]: levelFilter.value } : null,
)
const ctx = computed(() => ({ levels: levels.value, confirmations: confirmations.value }))
function onPlayer(p) {
  player.value = p
  levelFilter.value = null
  trackGuide('account_loaded', guide)
}
function clearPlayer() {
  player.value = null
}

const picks = computed(() => {
  const pool = members.value ? all.value : filterMethods(all.value, { members: false })
  return pickMethods(pool, { level: player.value ? Math.min(level.value, 99) : null, ctx: ctx.value, iron: iron.value }).map((p) => ({ ...p, status: eligibility(p.method, ctx.value) }))
})

// --- The table's filters and sorting ---
const effort = ref('')
const gp = ref('')
const levelFilter = ref(null)
const noSupplies = ref(false)
const unlockedOnly = ref(false)
const sort = ref('level')
const dir = ref(1)
const COLUMNS = [
  { key: 'name', label: 'Method' },
  { key: 'level', label: 'Levels' },
  { key: 'xp', label: 'XP/h', cls: 'num' },
  { key: 'gp', label: 'GP/h', cls: 'num gp-figure' },
  { key: 'effort', label: 'Effort' },
]
const used = () => trackGuide('calc_used', guide)
function toggleSort(key) {
  used()
  if (sort.value === key) {
    // Fastest and most gp read best from the top, so a second press on those puts the table back.
    if (dir.value < 0 && (key === 'xp' || key === 'gp')) {
      sort.value = 'level'
      dir.value = 1
      return
    }
    dir.value = -dir.value
    return
  }
  sort.value = key
  dir.value = key === 'xp' || key === 'gp' ? -1 : 1
}
function toggleProfit() {
  used()
  const on = gp.value !== 'profit'
  gp.value = on ? 'profit' : ''
  sort.value = on ? 'gp' : 'level'
  dir.value = on ? -1 : 1
}
const isAll = computed(() => !effort.value && !gp.value && !levelFilter.value && !noSupplies.value && !unlockedOnly.value && sort.value === 'level')
function reset() {
  effort.value = ''
  gp.value = ''
  levelFilter.value = null
  noSupplies.value = false
  unlockedOnly.value = false
  sort.value = 'level'
  dir.value = 1
}
const filters = computed(() => ({
  // A loaded player's own level counts for "Unlocked"; the level box narrows the list to methods usable at it.
  level: levelFilter.value,
  effort: effort.value,
  gp: iron.value ? '' : gp.value,
  members: members.value,
  noSupplies: noSupplies.value,
  unlockedOnly: unlockedOnly.value,
  ctx: ctx.value,
}))
const rows = computed(() => sortMethods(filterMethods(all.value, filters.value), sort.value, dir.value).map((method) => ({ method, status: eligibility(method, ctx.value) })))
const unconfirmed = computed(() => filterMethods(all.value, { ...filters.value, unlockedOnly: false }).filter((m) => eligibility(m, ctx.value).state === 'unconfirmed').length)

// --- Into the planner ---
const currentXp = () => player.value?.latest?.skills?.[props.hub.skill]?.xp ?? xpAtLevel(levelFilter.value || firstLevel)
function open(goal) {
  trackGuide('planner_open', guide)
  router.push(addGoalToPlan({ goal, username: player.value?.username || '' }))
}
function planMethod(method) {
  const from = currentXp()
  const end = xpAtLevel(Math.max(lastLevel(method), 2))
  open({ skill: props.hub.skill, currentXp: from, targetXp: end > from ? end : xpAtLevel(Math.min(levelAtXp(from, true) + 1, 126)), methodId: method.id })
}
function planSkill() {
  const from = currentXp()
  const to = from < xpAtLevel(99) ? xpAtLevel(99) : xpAtLevel(Math.min(levelAtXp(from, true) + 1, 126))
  open({ skill: props.hub.skill, currentXp: from, targetXp: to, methodId: iron.value ? ironStrategy(AUTO_FAST) : AUTO_FAST })
}

onMounted(() => trackGuide('view', guide))
</script>
