<template>
  <div ref="root" class="mpick" :class="{ open: open || inline, inline, 'has-time': !!hoursFor }">
    <button v-if="!inline" class="mpick-trigger" type="button" :aria-expanded="open" aria-haspopup="listbox" @click="open = !open" @keydown.esc="open = false">
      <span class="mpick-trigger-main">
        <b>{{ current.name }}</b>
        <small v-if="current.sub">{{ current.sub }}</small>
      </span>
      <span v-if="current.method" class="mpick-trigger-stats">
        <span>{{ rateText(current.method) }} {{ current.method.runBased ? 'xp/day' : 'xp/h' }}</span>
        <span v-if="current.method.runBased" class="gp-figure" :class="farmGp(current.method) ? (farmGp(current.method)[1] >= 0 ? 'planner-gain' : 'planner-cost') : ''">{{ farmGp(current.method) ? `${formatGpRange(farmGp(current.method))}/day` : 'No GP data' }}</span>
        <span v-else class="gp-figure" :class="gpClass(current.method.gpPerHour)">{{ gpText(current.method.gpPerHour) }}</span>
      </span>
      <span class="mpick-caret" aria-hidden="true">▾</span>
    </button>

    <div v-if="open || inline" class="mpick-panel" role="listbox" @keydown.esc="open = false">
      <ul v-if="routes.length" class="mpick-routes">
        <li v-for="r in routes" :key="r.value">
          <button type="button" role="option" :aria-selected="modelValue === r.value" :class="{ active: modelValue === r.value }" @click="pick(r.value, true)">
            <b>{{ r.label }}</b><small v-if="r.sub">{{ r.sub }}</small>
          </button>
        </li>
      </ul>

      <div class="mpick-sortbar" role="group" aria-label="Sort methods">
        <span class="mpick-col-name">Method</span>
        <button v-for="c in columns" :key="c.key" type="button" :class="{ active: sortKey === c.key }" @click="setSort(c.key)">
          {{ c.label }}<i v-if="sortKey === c.key">{{ sortDir === 'desc' ? '↓' : '↑' }}</i>
        </button>
      </div>

      <ul class="mpick-list">
        <li v-for="m in sorted" :key="m.id" class="mpick-item">
          <button type="button" role="option" :aria-selected="modelValue === m.id" :aria-disabled="!!off(m)" :disabled="!!off(m)" class="mpick-row" :class="{ active: modelValue === m.id, 'is-off': !!off(m), 'has-map': !!placesLine(m) }" @click="pick(m.id)">
            <span class="mpick-first">
            <img v-if="iconOf(m)" class="mpick-ico" :src="iconOf(m)" alt="" width="32" height="32" />
            <!-- No picture for this one: keep its place, so the names line up with the rows that have one. -->
            <span v-else-if="anyIcon" class="mpick-ico" aria-hidden="true" />
            <span class="mpick-name">
              <b>{{ m.name }}</b>
              <span class="mpick-tags">
                <NewTag :id="m.id" />
                <i v-if="off(m)" class="mpick-tag tag-off">{{ off(m) }}</i>
                <i v-else-if="note(m)" class="mpick-tag tag-soft">{{ note(m) }}</i>
                <i v-if="m.id === fastestId" class="mpick-tag tag-xp">Fastest XP</i>
                <i v-if="m.id === topProfitId" class="mpick-tag tag-profit">Most profitable</i>
                <i v-else-if="m.gpPerHour > 0" class="mpick-tag tag-profit soft">Profitable</i>
                <i v-if="m.id === cheapestId && !(m.gpPerHour > 0)" class="mpick-tag tag-cheap">Cheapest per XP</i>
                <i v-if="avail(m).state === 'blocked'" class="mpick-tag tag-blocked" :title="`Missing: ${unmetText(avail(m))}`">Missing requirement</i>
              </span>
            </span>
            </span>
            <span class="mpick-cell mpick-lvl"><small>Level</small>{{ m.minLevel }}{{ m.maxLevel != null ? `-${m.maxLevel}` : '+' }}</span>
            <span class="mpick-cell mpick-xp">
              <small>{{ m.runBased ? 'XP/day' : 'XP/hr' }}</small>{{ rateText(m) }}
              <MethodRangeBar :method="m" :from-level="fromLevel" :to-level="toLevel" :max="maxXp" />
            </span>
            <!-- Farming runs: the gp a day is a range (worst to best case), since seeds, payments and crops all move in price -->
            <span v-if="m.runBased" class="mpick-cell mpick-gp gp-figure" :class="farmGp(m) ? (farmGp(m)[1] >= 0 ? 'planner-gain' : 'planner-cost') : ''">
              <small>GP/day</small>{{ farmGp(m) ? formatGpRange(farmGp(m)) : 'No GP data' }}
            </span>
            <span v-else class="mpick-cell mpick-gp gp-figure" :class="gpClass(m.gpPerHour)">
              <small>GP/hr</small>{{ gpText(m.gpPerHour) }}
              <span v-if="m.gpPerHour != null" class="mpick-bar" :class="m.gpPerHour >= 0 ? 'pos' : 'neg'"><span :style="{ width: `${(Math.abs(m.gpPerHour) / maxGp) * 100}%` }" /></span>
            </span>
            <!-- How long the whole goal takes on this method (the route may use other methods before or after it) -->
            <span v-if="hoursFor" class="mpick-cell mpick-time" :class="{ 'is-best': m.id === quickestId }"><small>Time</small>{{ timeText(m) }}</span>
            <span class="mpick-cell mpick-int"><small>Effort</small>{{ m.intensity || '-' }}</span>
            <!-- Farming runs: what opens up as the levels come, instead of the long note on herb patches -->
            <span v-if="m.runBased && opensUp(m).length" class="mpick-foot" :class="{ 'has-ico': anyIcon }">
              <small class="mpick-req">
                <span class="mpick-ladder-h">More opens up at</span>
                <span v-for="(o, k) in opensUp(m)" :key="o.short" class="mpick-req-item">{{ o.short }} {{ o.level }}<template v-if="k < opensUp(m).length - 1">, </template></span>
              </small>
            </span>
            <span v-else-if="!m.runBased && needs(m).length" class="mpick-foot" :class="{ 'has-ico': anyIcon }">
              <small v-if="needs(m).length" class="mpick-req">
                <span class="mpick-ladder-h">Needs</span>
                <span v-for="(i, k) in needs(m)" :key="i.req.id" class="mpick-req-item" :class="[`is-${i.status}`, { 'has-how': i.req.how && i.status !== 'met' }]">{{ i.req.label }}<template v-if="i.req.quests?.length"> ({{ i.req.quests.map((x) => x.label).join(' + ') }})</template><span v-if="i.req.how && i.status !== 'met'" class="mpick-req-how">{{ i.req.how }}</span><template v-else-if="k < needs(m).length - 1">, </template></span>
              </small>
            </span>
          </button>
          <!-- Farming runs: the crop on each kind of patch and how often it is run are chosen right here, so nobody has to find them elsewhere -->
          <div v-if="m.runBased && editRuns" class="mpick-farm">
            <button type="button" class="mpick-farm-toggle" :aria-expanded="farmOpen" @click="farmOpen = !farmOpen">
              <span>{{ farmRuns ? 'Your crops and runs' : 'Choose your crops and how often you run them' }}</span>
              <span aria-hidden="true">{{ farmOpen ? '↑' : '→' }}</span>
            </button>
            <FarmingRunsSetting v-if="farmOpen" :model-value="farmRuns" :level="Math.min(Math.max((hasLevels ? toLevel : 99) - 1, 9), 99)" @update:model-value="(v) => emit('update:farmRuns', v)" />
          </div>
          <!-- The player's own methods can be taken out of their list from the row -->
          <button v-if="removable && m.custom" type="button" class="mpick-map mpick-del" :aria-label="`Remove ${m.name} from your custom methods`" title="Remove it from your list. Plans that use it keep their own copy." @click="emit('remove', m)">✕</button>
          <!-- A map pin on the right of the row (outside the row's button, since a button cannot hold another): it opens where to train this method -->
          <template v-if="placesLine(m)">
            <button type="button" class="mpick-map" :class="{ on: whereOpen === m.id }" :aria-expanded="whereOpen === m.id" :aria-label="`Where to train ${m.name}`" :title="`Where to train: ${placesLine(m)}`" @click="toggleWhere(m.id, $event)">
              <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z" /><circle cx="12" cy="10" r="2.3" /></svg>
            </button>
            <!-- Drawn over the page, so the list's own scrolling never cuts it off -->
            <Teleport v-if="whereOpen === m.id" to="body">
              <MethodPlaces class="mpick-places" :style="wherePos" :method="m" @keydown.esc.stop="whereOpen = ''" />
            </Teleport>
          </template>
        </li>
      </ul>

      <button v-if="allowCustom" type="button" role="option" class="mpick-custom" :class="{ active: modelValue === 'custom' }" @click="pick('custom')">Custom XP/hour…</button>
    </div>
  </div>
</template>

<script setup>
import { computed, inject, nextTick, onBeforeUnmount, onMounted, ref } from 'vue'
import NewTag from '@/components/NewTag.vue'
import { placesLine } from '@/data/methodLocations'
import MethodPlaces from '@/components/planner/MethodPlaces.vue'
import MethodRangeBar from '@/components/planner/MethodRangeBar.vue'
import { formatNum, formatGp, formatGpRange, formatHours } from '@/utils/planner'
import { gpOverXp, withRuns } from '@/utils/farmingRuns'
import { xpAtLevel } from '@/utils/xpLevels'
import { averageBetween, hasTiers, rateRange, rateRangeBetween, typicalRangeText } from '@/utils/methodRates'
import { methodAvailability, unmetText } from '@/utils/requirements'
import { plannerRequirementContext } from '@/composables/plannerRequirementContext'
import { plannerAccountContext } from '@/composables/plannerAccountContext'
import { methodBlockReason } from '@/utils/builds'
import { methodIconSrc } from '@/data/methodIcons'
import { FARM_PATCHES } from '@/data/farmingRuns'
import FarmingRunsSetting from '@/components/planner/FarmingRunsSetting.vue'

// A readable replacement for the long method dropdown: every method in a table with XP/hr and GP/hr bars, sortable
// columns, and tags for the fastest, cheapest and most profitable options.
const props = defineProps({
  modelValue: { type: String, required: true },
  methods: { type: Array, required: true },
  // Route choices shown on top, for example Best route or Follow global: [{ value, label, sub }]
  routes: { type: Array, default: () => [] },
  allowCustom: { type: Boolean, default: true },
  // How many runs a day the goal does of each kind of farming patch (the usual amount when null).
  farmRuns: { type: Object, default: null },
  // Whether the runs can be changed from here (the goal's runs are then given in farmRuns and changes come back as update:farmRuns).
  editRuns: { type: Boolean, default: false },
  // Shown open as part of the page (no dropdown button), so it can sit inside a box without being cut off.
  inline: { type: Boolean, default: false },
  // Which column the list starts sorted by: 'level' (lowest first), 'xp' or 'gp' (highest first).
  initialSort: { type: String, default: 'level' },
  // Why a method cannot be picked here (a short text), or '' when it can. Methods with a reason are listed but greyed out, below the rest.
  reasonFor: { type: Function, default: null },
  // A short note for a method that can be picked but is not at its best here (for example, one meant for lower levels).
  noteFor: { type: Function, default: null },
  // The levels these methods are being picked for (reaching `toLevel` from `fromLevel`). A method whose xp rate rises with level then shows
  // the rates for those levels, and is ranked on their average, instead of the average over all of its levels.
  fromLevel: { type: Number, default: null },
  toLevel: { type: Number, default: null },
  // How long the goal takes on a method: (method) => hours, or null when there is no figure. Adds a Time column when given.
  hoursFor: { type: Function, default: null },
  // Rows that are the player's own methods (custom: true) get a button to remove them ('remove', with the method).
  removable: { type: Boolean, default: false },
})
const emit = defineEmits(['update:modelValue', 'update:farmRuns', 'remove'])
const farmOpen = ref(false)

const reqCtx = inject(plannerRequirementContext, null)
// Farming runs follow the runs the goal does (the usual amount when it has said nothing).
const items = computed(() => props.methods.map((m) => (m.runBased ? withRuns(m, props.farmRuns) : m)))
const availCache = computed(() => new Map(items.value.map((m) => [m.id, methodAvailability(m, reqCtx?.value || {})])))
const avail = (m) => availCache.value.get(m.id) || methodAvailability(m, {})
const open = ref(false)
const whereOpen = ref('')
const wherePos = ref({})
// The list opens under its pin, at the right edge of the row (or above it when there is no room below), and always inside the window
function toggleWhere(id, e) {
  if (whereOpen.value === id) {
    whereOpen.value = ''
    return
  }
  const r = e.currentTarget.getBoundingClientRect()
  const w = Math.min(380, window.innerWidth - 16)
  const left = Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8))
  const below = window.innerHeight - r.bottom
  wherePos.value = below >= 250 || below >= r.top ? { left: `${left}px`, top: `${r.bottom + 6}px`, width: `${w}px` } : { left: `${left}px`, bottom: `${window.innerHeight - r.top + 6}px`, width: `${w}px` }
  whereOpen.value = id
}
const closeWhere = () => { whereOpen.value = '' }
const root = ref(null)
const sortKey = ref(props.initialSort)
const sortDir = ref(props.initialSort === 'level' ? 'asc' : 'desc')
const iconOf = (m) => methodIconSrc(m)
// Whether any method in the list has a picture: only then do rows without one keep an empty slot for it.
const anyIcon = computed(() => items.value.some((m) => !!iconOf(m)))
const account = inject(plannerAccountContext, null)
const off = (m) => (props.reasonFor ? props.reasonFor(m) : '') || (account?.value ? methodBlockReason(m, account.value) : '')
// Tags and bars only compare the methods that can be picked.
const note = (m) => (props.noteFor ? props.noteFor(m) : '')
const usable = computed(() => items.value.filter((m) => !off(m) && !note(m)))
const columns = computed(() => [
  { key: 'level', label: 'Level' },
  { key: 'xp', label: 'XP/hr' },
  { key: 'gp', label: 'GP/hr' },
  ...(props.hoursFor ? [{ key: 'time', label: 'Time' }] : []),
])
// The time to the goal for a method, as the compare table works it out: hours, or null for a method with no figure.
const hoursOf = (m) => (props.hoursFor ? props.hoursFor(m) : null)
const timeText = (m) => { const h = hoursOf(m); return h == null ? '-' : formatHours(h) }

function setSort(key) {
  if (sortKey.value === key) sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc'
  else {
    sortKey.value = key
    sortDir.value = key === 'level' || key === 'time' ? 'asc' : 'desc'
  }
}

// What a method's xp rate is for ranking: the average over the levels in question when it has tiers, else its one rate.
const hasLevels = computed(() => props.fromLevel != null && props.toLevel != null && props.toLevel > props.fromLevel)
const rateOf = (m) => (hasTiers(m) && hasLevels.value ? averageBetween(m, props.fromLevel, props.toLevel) : m.xpPerHour)
// The gp a day from farming runs over the levels in question, worst case to best case (null when a price is missing).
const farmGp = (m) => {
  const run = withRuns(m, props.farmRuns)
  const from = Math.max(hasLevels.value ? props.fromLevel : m.minLevel, m.minLevel)
  const to = hasLevels.value ? props.toLevel : 99
  const g = to > from ? gpOverXp(run, xpAtLevel(from), xpAtLevel(to)) : null
  return g && g.days > 0 ? [Math.round(g.worst / g.days), Math.round(g.best / g.days)] : null
}
// The kinds of farming patch still to open, with the level each needs, from the level the plan starts at (all of them when no levels are given).
const opensUp = () => FARM_PATCHES.map((p) => ({ short: p.short, level: p.crops[0][0] })).filter((o) => o.level > (hasLevels.value ? props.fromLevel : 0)).sort((a, b) => a.level - b.level)
// What the method asks for. A place anyone can walk into (a Slayer master) asks for nothing.
const needs = (m) => avail(m).items.filter((i) => !i.req.free)
// What is shown: a range for a method whose rate rises with level ('98K-170K'), otherwise the plain figure.
const rateText = (m) => {
  // Farming runs are paced by the calendar, so their rate is shown for a day.
  if (m.runBased) {
    const r = hasLevels.value ? rateRangeBetween(m, props.fromLevel, props.toLevel - 1) : rateRange(m)
    const f = (n) => formatNum(Math.round(n * 24))
    return r.min === r.max ? f(r.max) : `${f(r.min)}-${f(r.max)}`
  }
  if (!hasTiers(m)) return typicalRangeText(m) || formatNum(m.xpPerHour)
  const r = hasLevels.value ? rateRangeBetween(m, props.fromLevel, props.toLevel - 1) : rateRange(m)
  return r.text
}
// The lowest and highest rate over the levels in question, for the bar (one rate twice for a method without steps).
const spanOf = (m) => {
  if (!hasTiers(m)) return { min: m.xpPerHour, max: m.xpPerHour }
  return hasLevels.value ? rateRangeBetween(m, props.fromLevel, props.toLevel - 1) : rateRange(m)
}
const valueOf = (m) => (sortKey.value === 'level' ? m.minLevel : sortKey.value === 'xp' ? rateOf(m) : sortKey.value === 'time' ? hoursOf(m) ?? Infinity : m.gpPerHour ?? -Infinity)
const sorted = computed(() => {
  const dir = sortDir.value === 'asc' ? 1 : -1
  return [...items.value].sort((a, b) => Number(!!off(a)) - Number(!!off(b)) || (valueOf(a) === valueOf(b) ? 0 : (valueOf(a) - valueOf(b)) * dir) || a.minLevel - b.minLevel)
})

const maxXp = computed(() => Math.max(...usable.value.map((m) => spanOf(m).max), 1))
const maxGp = computed(() => Math.max(...usable.value.map((m) => Math.abs(m.gpPerHour ?? 0)), 1))
// The method with the shortest time to the goal, among those that can be picked.
const quickestId = computed(() => {
  if (!props.hoursFor) return null
  const timed = usable.value.filter((m) => hoursOf(m) != null)
  return timed.length ? timed.reduce((a, b) => (hoursOf(b) < hoursOf(a) ? b : a)).id : null
})
const fastestId = computed(() => usable.value.reduce((a, b) => (rateOf(b) > (a ? rateOf(a) : 0) ? b : a), null)?.id)
const topProfitId = computed(() => {
  const p = usable.value.filter((m) => m.gpPerHour != null && m.gpPerHour > 0)
  return p.length ? p.reduce((a, b) => (b.gpPerHour > a.gpPerHour ? b : a)).id : null
})
const cheapestId = computed(() => {
  const priced = usable.value.filter((m) => m.gpPerHour != null)
  return priced.length ? priced.reduce((a, b) => (b.gpPerHour / rateOf(b) > a.gpPerHour / rateOf(a) ? b : a)).id : null
})

const current = computed(() => {
  const m = items.value.find((x) => x.id === props.modelValue)
  if (m) return { name: m.name, sub: '', method: m }
  const r = props.routes.find((x) => x.value === props.modelValue)
  if (r) return { name: r.label, sub: r.sub || '', method: null }
  if (props.modelValue === 'custom') return { name: 'Custom XP/hour', sub: '', method: null }
  return { name: 'Choose a method', sub: '', method: null }
})

const gpText = (gp) => (gp == null ? 'No GP data' : gp === 0 ? 'Break-even' : `${formatGp(gp)}/h`)
const gpClass = (gp) => (gp == null ? 'gp-none' : gp > 0 ? 'planner-gain' : gp < 0 ? 'planner-cost' : '')

// Switching between the route buttons at the top keeps the panel open, so you can flip through them. Picking an
// actual method closes it. Either way the page stays where it was while the results below re-render.
function pick(value, keepOpen = false) {
  const y = window.scrollY
  emit('update:modelValue', value)
  if (!keepOpen) open.value = false
  nextTick(() => {
    window.scrollTo(window.scrollX, y)
    requestAnimationFrame(() => window.scrollTo(window.scrollX, y))
  })
}

function onDoc(e) {
  if (whereOpen.value && !e.target.closest?.('.mpick-map, .mpick-places')) whereOpen.value = ''
  if (open.value && root.value && !root.value.contains(e.target)) open.value = false
}
onMounted(() => {
  document.addEventListener('mousedown', onDoc)
  window.addEventListener('scroll', closeWhere, true)
  window.addEventListener('resize', closeWhere)
})
onBeforeUnmount(() => {
  document.removeEventListener('mousedown', onDoc)
  window.removeEventListener('scroll', closeWhere, true)
  window.removeEventListener('resize', closeWhere)
})
</script>
