<template>
  <div ref="root" class="mpick" :class="{ open: open || inline, inline }">
    <button v-if="!inline" class="mpick-trigger" type="button" :aria-expanded="open" aria-haspopup="listbox" @click="open = !open" @keydown.esc="open = false">
      <span class="mpick-trigger-main">
        <b>{{ current.name }}</b>
        <small v-if="current.sub">{{ current.sub }}</small>
      </span>
      <span v-if="current.method" class="mpick-trigger-stats">
        <span>{{ rateText(current.method) }} xp/h</span>
        <span class="gp-figure" :class="gpClass(current.method.gpPerHour)">{{ gpText(current.method.gpPerHour) }}</span>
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
              <small>XP/hr</small>{{ rateText(m) }}
              <MethodRangeBar :method="m" :from-level="fromLevel" :to-level="toLevel" :max="maxXp" />
            </span>
            <span class="mpick-cell mpick-gp gp-figure" :class="gpClass(m.gpPerHour)">
              <small>GP/hr</small>{{ gpText(m.gpPerHour) }}
              <span v-if="m.gpPerHour != null" class="mpick-bar" :class="m.gpPerHour >= 0 ? 'pos' : 'neg'"><span :style="{ width: `${(Math.abs(m.gpPerHour) / maxGp) * 100}%` }" /></span>
            </span>
            <span class="mpick-cell mpick-int"><small>Effort</small>{{ m.intensity }}</span>
            <span v-if="avail(m).items.length" class="mpick-foot" :class="{ 'has-ico': anyIcon }">
              <small v-if="avail(m).items.length" class="mpick-req">
                <span class="mpick-ladder-h">Needs</span>
                <span v-for="(i, k) in avail(m).items" :key="i.req.id" class="mpick-req-item" :class="[`is-${i.status}`, { 'has-how': i.req.how && i.status !== 'met' }]">{{ i.req.label }}<template v-if="i.req.quests?.length"> ({{ i.req.quests.map((x) => x.label).join(' + ') }})</template><span v-if="i.req.how && i.status !== 'met'" class="mpick-req-how">{{ i.req.how }}</span><template v-else-if="k < avail(m).items.length - 1">, </template></span>
              </small>
            </span>
          </button>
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
import { formatNum, formatGp } from '@/utils/planner'
import { averageBetween, hasTiers, rateRange, rateRangeBetween } from '@/utils/methodRates'
import { methodAvailability, unmetText } from '@/utils/requirements'
import { plannerRequirementContext } from '@/composables/plannerRequirementContext'
import { plannerAccountContext } from '@/composables/plannerAccountContext'
import { methodBlockReason } from '@/utils/builds'
import { methodIconSrc } from '@/data/methodIcons'

// A readable replacement for the long method dropdown: every method in a table with XP/hr and GP/hr bars, sortable
// columns, and tags for the fastest, cheapest and most profitable options.
const props = defineProps({
  modelValue: { type: String, required: true },
  methods: { type: Array, required: true },
  // Route choices shown on top, for example Best route or Follow global: [{ value, label, sub }]
  routes: { type: Array, default: () => [] },
  allowCustom: { type: Boolean, default: true },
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
})
const emit = defineEmits(['update:modelValue'])

const reqCtx = inject(plannerRequirementContext, null)
const availCache = computed(() => new Map(props.methods.map((m) => [m.id, methodAvailability(m, reqCtx?.value || {})])))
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
const anyIcon = computed(() => props.methods.some((m) => !!iconOf(m)))
const account = inject(plannerAccountContext, null)
const off = (m) => (props.reasonFor ? props.reasonFor(m) : '') || (account?.value ? methodBlockReason(m, account.value) : '')
// Tags and bars only compare the methods that can be picked.
const note = (m) => (props.noteFor ? props.noteFor(m) : '')
const usable = computed(() => props.methods.filter((m) => !off(m) && !note(m)))
const columns = [
  { key: 'level', label: 'Level' },
  { key: 'xp', label: 'XP/hr' },
  { key: 'gp', label: 'GP/hr' },
]

function setSort(key) {
  if (sortKey.value === key) sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc'
  else {
    sortKey.value = key
    sortDir.value = key === 'level' ? 'asc' : 'desc'
  }
}

// What a method's xp rate is for ranking: the average over the levels in question when it has tiers, else its one rate.
const hasLevels = computed(() => props.fromLevel != null && props.toLevel != null && props.toLevel > props.fromLevel)
const rateOf = (m) => (hasTiers(m) && hasLevels.value ? averageBetween(m, props.fromLevel, props.toLevel) : m.xpPerHour)
// What is shown: a range for a method whose rate rises with level ('98K-170K'), otherwise the plain figure.
const rateText = (m) => {
  if (!hasTiers(m)) return formatNum(m.xpPerHour)
  const r = hasLevels.value ? rateRangeBetween(m, props.fromLevel, props.toLevel - 1) : rateRange(m)
  return r.text
}
// The lowest and highest rate over the levels in question, for the bar (one rate twice for a method without steps).
const spanOf = (m) => {
  if (!hasTiers(m)) return { min: m.xpPerHour, max: m.xpPerHour }
  return hasLevels.value ? rateRangeBetween(m, props.fromLevel, props.toLevel - 1) : rateRange(m)
}
const valueOf = (m) => (sortKey.value === 'level' ? m.minLevel : sortKey.value === 'xp' ? rateOf(m) : m.gpPerHour ?? -Infinity)
const sorted = computed(() => {
  const dir = sortDir.value === 'asc' ? 1 : -1
  return [...props.methods].sort((a, b) => Number(!!off(a)) - Number(!!off(b)) || (valueOf(a) - valueOf(b)) * dir || a.minLevel - b.minLevel)
})

const maxXp = computed(() => Math.max(...usable.value.map((m) => spanOf(m).max), 1))
const maxGp = computed(() => Math.max(...usable.value.map((m) => Math.abs(m.gpPerHour ?? 0)), 1))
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
  const m = props.methods.find((x) => x.id === props.modelValue)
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
