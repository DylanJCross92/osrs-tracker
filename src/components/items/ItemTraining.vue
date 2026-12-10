<template>
  <div v-if="rows.length" class="gxtool gxt-train">
    <div class="gxtr">
      <div class="gxtr-left">
        <div class="gxtr-player">
          <!-- The site's own player box: the avatar, name, overall level and "Change" once someone is chosen, the name search before that -->
          <QtPlayerBox mode="select" compact placeholder="Your OSRS name, to use your levels" />
          <p v-if="player" class="gxtr-lvline">Your {{ row.skill }} level <b>{{ level }}</b></p>
          <label v-else class="gxtr-level">
            <span>Your {{ row.skill }} level</span>
            <NumberInput :model-value="typedLevel ?? level" :min="1" :max="99" commit="blur" aria-label="Current level" @update:model-value="typedLevel = $event" />
          </label>
        </div>

        <h4 class="gxtr-h">Choose a training method</h4>
        <ul class="gxtr-methods" role="radiogroup" aria-label="Way to train">
          <li v-for="{ r, i } in visibleRows" :key="i">
            <button type="button" role="radio" :aria-checked="pick === i" :class="{ on: pick === i }" @click="pick = i">
              <span class="gxtr-radio" aria-hidden="true" />
              <span class="gxtr-mn"><b>{{ r.methods[0].name }}</b><small>{{ r.skill }} level {{ r.level }}+{{ r.perAction < 1 ? ' · saves some' : '' }}</small></span>
              <span class="gxtr-xp">{{ xpText(r.xp) }} XP {{ r.perAction === 1 ? 'each' : '/ action' }}</span>
            </button>
          </li>
        </ul>
        <button v-if="rows.length > FEW" type="button" class="btn-text gxtr-all" @click="showAll = !showAll">{{ showAll ? 'Show fewer methods' : `View all training methods (${rows.length}) →` }}</button>
      </div>

      <div class="gxtr-right">
        <div class="gxtr-head">
          <h4 class="gxtr-h">Your training estimate</h4>
          <span class="gxtr-lv">
            Level <b>{{ level }}</b> → 
            <NumberInput v-model="target" :min="2" :max="99" commit="blur" aria-label="Target level" @update:model-value="usedCalc" />
          </span>
        </div>

        <template v-if="need && target > level">
          <dl class="gxtr-tiles" aria-live="polite">
            <div><dt>Training time</dt><dd>{{ hours ? formatHours(hours) : '-' }}</dd><small>estimated</small></div>
            <div><dt>Needed</dt><dd>{{ need.items.toLocaleString('en-US') }}</dd><small>{{ item.name }}</small></div>
            <div><dt>Total cost</dt><dd>{{ need.complete ? gpText(need.cost) : '-' }}</dd><small>{{ need.complete ? 'gp' : 'no price for every item' }}</small></div>
          </dl>
          <div class="gxt-working">
            <dl class="gxt-out">
              <div><dt>XP to go</dt><dd>{{ need.xpNeeded.toLocaleString('en-US') }}</dd></div>
              <div v-for="e in need.extras" :key="e.name"><dt>{{ e.name }}</dt><dd>{{ e.qty.toLocaleString('en-US') }}<small v-if="e.each != null"> ({{ gpText(e.total) }} gp)</small></dd></div>
              <div v-if="need.complete && need.xpNeeded"><dt>Cost per XP</dt><dd>{{ (need.cost / need.xpNeeded).toFixed(1) }} gp</dd></div>
            </dl>
            <p class="gxt-fine">Assumes nothing fails or is lost{{ row.perAction < 1 ? ', and that the altar saves bones (an estimate)' : '' }}. Time is the planner's rate for {{ method.name }}.</p>
          </div>
        </template>
        <p v-else-if="need" class="gxt-lead">{{ player ? 'You are already past that level.' : 'Pick a target above your current level.' }}</p>

        <p v-if="level < row.level" class="gxt-warn">Needs {{ row.skill }} level {{ row.level }}{{ player ? `: you are ${row.level - level} short.` : '.' }}</p>
        <div v-if="avail && avail.items.length" class="gxtr-req">
          <p class="gxtr-req-h">Check training requirements</p>
          <RequirementList :items="avail.items" :method-name="method.name" />
          <p v-if="avail.unknown.length" class="gxt-fine">Hiscores cannot show quests or unlocks, so these stay unknown until you say you have them.</p>
        </div>

        <RouterLink v-if="planTo" class="btn btn-primary gxtr-plan" :to="planTo" @click="openedPlanner">Plan this in the Account Planner →</RouterLink>
        <RouterLink class="gxtr-calc" :to="calcTo">Open full {{ row.skill }} calculator</RouterLink>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, provide, ref, watch } from 'vue'
import { plannerRequirementContext } from '@/composables/plannerRequirementContext'
import NumberInput from '@/components/NumberInput.vue'
import QtPlayerBox from '@/components/tools/QtPlayerBox.vue'
import RequirementList from '@/components/planner/RequirementList.vue'
import { useTrackerPlayer } from '@/composables/useTrackerPlayer'
import { useRequirements } from '@/composables/useRequirements'
import { buyOf, priceVersion, priceOf, usePrices } from '@/utils/priceBook'
import { trainingNeeded } from '@/utils/itemMath'
import { methodAvailability } from '@/utils/requirements'
import { encodePlan, formatHours, planGoal, planQuery } from '@/utils/planner'
import { resolveGoal } from '@/utils/plannerTools'
import { levelAtXp, xpAtLevel } from '@/utils/xpLevels'
import { gpText } from '@/utils/geFormat'
import { itemCategory } from '@/data/itemUses'
import { SKILL_INFO } from '@/data/skillInfo'
import { trackItemOnce } from '@/utils/itemTrack'
import '@/assets/css/requirements.css'

// `rows` are data/itemUses.js trainingUses() for the item. The player's stats come from the shared tracker player, so someone already looked up elsewhere on the
// site is used without being asked again; anyone else can still type levels.
const props = defineProps({ item: { type: Object, required: true }, rows: { type: Array, required: true } })
const tracker = useTrackerPlayer()
const player = tracker.player
const { confirmations } = useRequirements()

const pick = ref(0)
// Three ways to train are shown, the rest behind "View all"; the one picked is always shown.
const FEW = 3
const showAll = ref(false)
const visibleRows = computed(() => props.rows.map((r, i) => ({ r, i })).filter(({ i }) => showAll.value || i < FEW || i === pick.value))
const row = computed(() => ({ ...props.rows[Math.min(pick.value, props.rows.length - 1)], itemName: props.item.name }))
const method = computed(() => row.value.methods[0])
const rowLabel = (r) => (r.skill === props.rows[0].skill && props.rows.filter((x) => x.skill === r.skill).length === 1 ? r.skill : `${r.skill}: ${r.methods[0].name}${r.perAction < 1 ? ' (saves some)' : ''}`)

// Where the player is now: their tracked XP, else a typed level (the lowest level this item can be used at by default).
const typedLevel = ref(null)
const playerXp = computed(() => player.value?.latest?.skills?.[row.value.skill]?.xp ?? null)
const level = computed(() => (playerXp.value != null ? levelAtXp(playerXp.value) : typedLevel.value || Math.max(1, row.value.level)))
const currentXp = computed(() => (playerXp.value != null ? playerXp.value : xpAtLevel(level.value)))
watch(() => row.value.skill, () => (typedLevel.value = null))
const target = ref(99)
function usedCalc() {
  trackItemOnce('item_calc_used', props.item.id, { item_id: props.item.id, category: itemCategory(props.item.name)?.id || '', module: 'training' })
}
watch([() => player.value?.username], () => {
  if (player.value) trackItemOnce('item_player_loaded', props.item.id, { item_id: props.item.id, category: itemCategory(props.item.name)?.id || '' })
})

const names = computed(() => [props.item.name, ...row.value.extra.map((e) => e.name)])
let release = null
watch(names, (n) => { release?.(); release = usePrices(n) }, { immediate: true })
onBeforeUnmount(() => release?.())
const price = (name) => {
  void priceVersion.value
  if (name.toLowerCase() === props.item.name.toLowerCase() && props.item.high != null) return { buy: props.item.high }
  return priceOf(name) ? { buy: buyOf(name) } : null
}
const need = computed(() => (target.value ? trainingNeeded(row.value, currentXp.value, xpAtLevel(Math.min(99, target.value)), price) : null))

// Time: the planner's own figure for the method over these levels.
const hours = computed(() => {
  if (!need.value || target.value <= level.value || need.value.xpNeeded <= 0) return 0
  try {
    return planGoal(resolveGoal({ skill: row.value.skill, currentXp: currentXp.value, targetXp: xpAtLevel(target.value), methodId: method.value.id, quests: [] }, 'auto-fast', 2_000_000)).hours || 0
  } catch {
    return 0
  }
})

// The requirement list below says "you are level 71" from this, so it needs the same levels the availability check used.
provide(plannerRequirementContext, computed(() => ({ levels: { ...(tracker.levels.value || {}), [row.value.skill]: level.value }, planned: {}, plannedQuests: [], confirmations: confirmations.value })))
const avail = computed(() => (method.value?.requirements ? methodAvailability(method.value, { levels: { ...(tracker.levels.value || {}), [row.value.skill]: level.value }, confirmations: confirmations.value }) : null))

const planTo = computed(() => {
  if (!(target.value > level.value)) return ''
  const params = encodePlan({ username: player.value?.displayName || '', hoursPerDay: 2, goals: [{ skill: row.value.skill, currentXp: currentXp.value, targetXp: xpAtLevel(target.value), methodId: method.value.id, quests: [], overrides: [] }] })
  params.set('from', 'item-page')
  return `/planner/new?${planQuery(params)}`
})
const xpText = (n) => (Number.isInteger(n) ? n.toLocaleString('en-US') : String(Math.round(n * 10) / 10))
const SKILL_SLUG = Object.fromEntries(SKILL_INFO.map((i) => [i.name, i.slug]))
const calcTo = computed(() => `/calculators/${SKILL_SLUG[row.value.skill] || row.value.skill.toLowerCase()}`)
function openedPlanner() {
  trackItemOnce('item_planner_open', props.item.id, { item_id: props.item.id, category: itemCategory(props.item.name)?.id || '', skill: row.value.skill, signed_player: !!player.value })
}
</script>
