<template>
  <section class="frs" aria-labelledby="frs-h">
    <h5 id="frs-h" class="se-sub">Your farming runs</h5>
    <p class="se-hint">Pick the crop to grow on each kind of patch and how often you run it. Fastest gives the most XP a day whatever it costs; Cheapest costs the least gp for each XP. A patch can only be run again once its crop has grown.</p>
    <div class="frs-quick" role="group" aria-label="Pick a crop for every kind of patch">
      <span>Quick picks</span>
      <button type="button" class="btn-text" title="The crop that gives the most XP a day on each kind of patch, whatever it costs" @click="pickAll(fastestOf)">Fastest, whatever it costs</button>
      <button type="button" class="btn-text" title="The crop that costs the least gp for each XP on each kind of patch" @click="pickAll(cheapestOf)">Cheapest per XP</button>
    </div>
    <ul class="frs-list">
      <li v-for="p in patches" :key="p.id" class="frs-row">
        <span class="frs-name">
          <img class="frs-ico" :src="seedIcon(p.seedOf)" alt="" width="28" height="28" loading="lazy" @error="hide" />
          <span class="frs-name-text">
            {{ p.name }}
            <small>{{ p.note }}</small>
            <small class="frs-seed">{{ p.seedOf }} <b>{{ priceText(p.seedOf) }}</b> each at the Grand Exchange</small>
          </span>
        </span>
        <span class="frs-pick">
          <CropSelect v-if="p.crops.length > 1" :model-value="runs.pick?.[p.id] || BEST" :options="cropOptions(p)" :aria-label="`${p.name}: which crop`" @update:model-value="(v) => setCrop(p.id, v)" />
          <SiteSelect :model-value="String(runs[p.id])" :options="optionsFor(p)" :aria-label="`${p.name}: how often`" align="right" @update:model-value="(v) => set(p.id, Number(v))" />
        </span>
      </li>
    </ul>
    <p class="se-hint frs-sum">About <b>{{ formatNum(Math.round(perDay)) }}</b> XP a day at level {{ level }}, from <b>{{ Math.round(minutes) }}</b> minutes of runs<template v-if="gp">, for <b :class="gp[1] >= 0 ? 'planner-gain' : 'planner-cost'">{{ formatGpRange(gp) }}</b> a day</template>.
      <button v-if="changed" class="btn-text frs-reset" type="button" @click="$emit('update:modelValue', null)">Back to the usual runs</button>
    </p>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import SiteSelect from '@/components/SiteSelect.vue'
import CropSelect from '@/components/planner/CropSelect.vue'
import { FARM_PATCHES, RUN_CHOICES } from '@/data/farmingRuns'
import { cleanRuns, cropAt, gpPerDay, minutesPerDay, patchGp, xpPerDay } from '@/utils/farmingRuns'
import { formatGpRange, formatNum } from '@/utils/planner'
import { buyOf, iconOf } from '@/utils/priceBook'
import { gpText, itemImage } from '@/utils/geFormat'

// How often each kind of patch is run, as runs a day (null = the usual amount). `level` is the Farming level the figures are worked out at.
const props = defineProps({
  modelValue: { type: Object, default: null },
  level: { type: Number, default: 99 },
})
const emit = defineEmits(['update:modelValue'])

const runs = computed(() => cleanRuns(props.modelValue))
const changed = computed(() => props.modelValue != null)

const BEST = 'best'
// The seed or sapling's picture and its Grand Exchange price now (the live prices the rest of the planner uses).
const seedIcon = (name) => itemImage(iconOf(name), name)
const priceText = (name) => (buyOf(name) == null ? 'no price' : `${gpText(buyOf(name))} gp`)
const hide = (e) => (e.target.style.visibility = 'hidden')
const growthText = (p) => {
  const crop = cropAt(p, props.level, runs.value) || p.crops[0]
  const h = crop.growth / 60
  return h >= 48 ? `${Math.round(h / 24)} days to grow` : h >= 2 ? `${Math.round(h)} hours to grow` : `${Math.round(crop.growth)} minutes to grow`
}
const patches = computed(() => FARM_PATCHES.map((p) => ({ ...p, seedOf: (cropAt(p, props.level, runs.value) || p.crops[0]).seed, note: `${p.patches} patch${p.patches === 1 ? '' : 'es'} · ${growthText(p)}${cropAt(p, props.level, runs.value) ? '' : ` · from level ${p.crops[0].level}`}` })))

// A choice is shown for every kind, but one the crop cannot keep up with is left out (a hardwood tree cannot be run twice a day).
const optionsFor = (p) => {
  const crop = cropAt(p, props.level, runs.value) || p.crops[0]
  const cap = 1440 / crop.growth
  const list = RUN_CHOICES.filter((c) => c.value <= cap + 1e-9).map((c) => ({ value: String(c.value), label: c.label }))
  const cur = runs.value[p.id]
  if (!list.some((o) => Number(o.value) === cur)) list.push({ value: String(cur), label: `${Math.round(cur * 100) / 100} a day` })
  return list.sort((a, b) => Number(a.value) - Number(b.value))
}

// The crops to choose from: the best the level allows, or any of the ones the goal reaches.
// How each crop compares on its kind of patch: the XP a day it gives at the runs set (fastest, whatever it costs) and the gp each XP costs (cheapest), both from
// the Grand Exchange prices now (the middle of the worst and best case).
const statsOf = (p) =>
  p.crops
    .filter((c) => c.level <= props.level)
    .map((c) => {
      const g = patchGp(p, c)
      const mid = g ? (g.worst + g.best) / 2 : null
      return { crop: c, perDay: c.xp * p.patches * Math.min(runs.value[p.id], 1440 / c.growth), perXp: mid == null ? null : -mid / c.xp }
    })
const fastestOf = (p) => statsOf(p).reduce((best, s) => (!best || s.perDay >= best.perDay ? s : best), null)?.crop.name || null
const cheapestOf = (p) => statsOf(p).filter((s) => s.perXp != null).reduce((best, s) => (!best || s.perXp < best.perXp ? s : best), null)?.crop.name || null
// What a crop costs for each XP it gives, as a figure with its tone: a cost in red, or what it earns in green.
const perXpFact = (v) => {
  if (v == null) return null
  const a = Math.abs(v)
  const n = a >= 10 ? Math.round(a).toLocaleString('en-US') : a.toFixed(1)
  return v <= 0 ? { value: `+${n} gp`, tone: 'gain' } : { value: `${n} gp`, tone: 'cost' }
}
const cropOptions = (p) => {
  const fast = fastestOf(p)
  const cheap = cheapestOf(p)
  return [
    { value: BEST, label: 'Best open crop', crop: false },
    ...statsOf(p).map(({ crop: c, perXp }) => ({
      value: c.name,
      label: `${c.name} (${c.level})`,
      icon: seedIcon(c.seed),
      crop: true,
      xp: formatNum(c.xp),
      perXp: perXpFact(perXp),
      seed: buyOf(c.seed) == null ? '-' : gpText(buyOf(c.seed)),
      fastest: c.name === fast,
      cheapest: c.name === cheap,
    })),
  ]
}
// Picks the crop `choose` names for every kind of patch with a choice (a kind it cannot name one for is left on the best open crop).
const pickAll = (choose) => {
  const pick = {}
  for (const p of FARM_PATCHES) {
    if (p.crops.length < 2) continue
    const name = choose(p)
    if (name) pick[p.id] = name
  }
  emit('update:modelValue', { ...runs.value, ...(Object.keys(pick).length ? { pick } : { pick: undefined }) })
}

const set = (id, v) => emit('update:modelValue', { ...runs.value, [id]: v })
const setCrop = (id, v) => {
  const pick = { ...(runs.value.pick || {}) }
  if (v === BEST) delete pick[id]
  else pick[id] = v
  const next = { ...runs.value }
  if (Object.keys(pick).length) next.pick = pick
  else delete next.pick
  emit('update:modelValue', next)
}

const perDay = computed(() => xpPerDay(runs.value, props.level))
const minutes = computed(() => minutesPerDay(runs.value, props.level))
// The gp a day, worst case to best case (null while prices are not loaded).
const gp = computed(() => {
  const g = gpPerDay(runs.value, props.level)
  return g ? [Math.round(g.worst), Math.round(g.best)] : null
})
</script>

<style scoped>
.frs { margin-top: 18px; }
.frs-quick { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; margin-top: 10px; color: var(--muted); font-size: 0.82rem; }
.frs-list { list-style: none; margin: 8px 0 0; padding: 0; }
.frs-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 0; border-top: 1px solid var(--border); }
.frs-row:first-child { border-top: 0; }
.frs-name { display: flex; flex: 1 1 220px; align-items: center; gap: 10px; min-width: 0; font-weight: 600; }
.frs-name-text { display: flex; flex-direction: column; min-width: 0; }
.frs-ico { flex: none; width: 28px; height: 28px; object-fit: contain; image-rendering: pixelated; }
.frs-seed b { color: var(--gold-bright); font-weight: 700; }
.frs-name small { color: var(--muted); font-size: 0.78rem; font-weight: 400; }
.frs-pick { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 8px; }
.frs-sum { margin-top: 8px; }
.frs-reset { margin-left: 6px; padding: 0; }
</style>
