<template>
  <div class="cwy-year">
    <div class="cwy-heat" role="img" :aria-label="`${year} at a glance: the XP the clan gained on each day, month by month. ${best ? `The busiest month was ${best.name}.` : ''}`">
      <div v-for="m in rows" :key="m.name" class="cwy-heat-row" :class="{ best: best && m.name === best.name }">
        <span class="cwy-heat-month">{{ m.name.slice(0, 3) }}</span>
        <span class="cwy-cells">
          <i v-for="d in 31" :key="d" class="cwy-cell" :class="d <= m.days.length ? `l${m.days[d - 1].level}` : 'off'" :title="d <= m.days.length ? `${m.name} ${d}: ${m.days[d - 1].xp ? `${formatXp(m.days[d - 1].xp)} XP` : 'no XP'}` : null" />
        </span>
        <span class="cwy-heat-total">{{ formatXp(m.xp) }}</span>
      </div>
      <p class="cwy-heat-key" aria-hidden="true">Less <i class="cwy-cell l0" /><i class="cwy-cell l1" /><i class="cwy-cell l2" /><i class="cwy-cell l3" /><i class="cwy-cell l4" /> More</p>
    </div>

    <div v-if="busiest" class="cwy-week">
      <p class="cwy-week-line"><b>{{ WEEKDAYS[busiest.i] }}s</b> were the clan's day: {{ busiest.share }}% of the year's XP came on a {{ WEEKDAYS[busiest.i] }}.</p>
      <ol class="cwy-week-bars" aria-label="XP gained by day of the week">
        <li v-for="(xp, i) in weekdays" :key="i" :class="{ best: busiest.i === i }" :title="`${WEEKDAYS[i]}: ${formatXp(xp)} XP`">
          <i :style="{ height: `${Math.max(Math.round((xp / busiest.xp) * 100), 4)}%` }" />
          <span>{{ WEEKDAYS[i].slice(0, 3) }}</span>
        </li>
      </ol>
    </div>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { WEEKDAYS } from '@/utils/clanWrappedText'
import { formatXp } from '@/utils/osrsSkills'

// The year at a glance: a row for each month with a square for each day, shaded by the XP the clan gained, and which day of the week it was busiest.
const props = defineProps({
  year: { type: Number, required: true },
  calendar: { type: Array, default: () => [] },
  months: { type: Array, default: () => [] },
  weekdays: { type: Array, default: () => [] },
})

const best = computed(() => (props.months.length ? [...props.months].sort((a, b) => b.xp - a.xp)[0] : null))

const rows = computed(() => {
  // Squares are shaded by where the day stands among the days the clan gained: the busiest quarter is brightest, so a year of similar days still shows its shape.
  const gained = props.calendar.filter((n) => n > 0).sort((a, b) => a - b)
  const at = (q) => gained[Math.min(gained.length - 1, Math.floor(gained.length * q))] ?? 0
  const [q1, q2, q3] = [at(0.25), at(0.5), at(0.8)]
  const level = (xp) => (xp <= 0 ? 0 : xp >= q3 ? 4 : xp >= q2 ? 3 : xp >= q1 ? 2 : 1)
  let i = 0
  return props.months.map((m, mi) => {
    const length = new Date(Date.UTC(props.year, mi + 1, 0)).getUTCDate()
    const days = Array.from({ length }, () => {
      const xp = props.calendar[i++] || 0
      return { xp, level: level(xp) }
    })
    return { ...m, days }
  })
})

const busiest = computed(() => {
  const total = props.weekdays.reduce((n, x) => n + x, 0)
  if (!total) return null
  const xp = Math.max(...props.weekdays)
  return { i: props.weekdays.indexOf(xp), xp, share: Math.round((xp / total) * 100) }
})
</script>
