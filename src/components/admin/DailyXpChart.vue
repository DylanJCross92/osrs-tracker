<template>
  <figure class="dxc" :aria-label="`XP gained on TickGains each day for the last ${days.length} days`">
    <figcaption class="dxc-read" aria-live="polite">
      <b>{{ shown.label }}</b>
      <span class="stat-gain">+{{ shown.xp.toLocaleString('en-US') }} XP</span>
      <small>{{ shown.players.toLocaleString('en-US') }} {{ shown.players === 1 ? 'player' : 'players' }}<template v-if="shown.today"> · so far today</template></small>
      <small v-if="hourRead" class="dxc-hour"><i :style="{ background: hourColor(hourRead.hour) }" aria-hidden="true" />{{ hourRange(hourRead.hour) }}: <b>+{{ formatXp(hourRead.xp) }}</b></small>
    </figcaption>
    <div class="dxc-plot">
      <span class="dxc-max" aria-hidden="true">{{ formatXp(max) }}</span>
      <span class="dxc-grid" aria-hidden="true" />
      <div class="dxc-cols" @mouseleave="hover = -1; hoverHour = -1">
        <button v-for="(d, i) in days" :key="d.day" type="button" class="dxc-col" :class="{ 'is-on': i === active, 'is-today': i === days.length - 1 }" :aria-label="`${longDay(d.day)}: ${d.xp.toLocaleString('en-US')} XP from ${d.players} players`" @mouseenter="hover = i" @focus="hover = i" @blur="hover = -1">
          <!-- The day's bar, stacked by the hour of the game day each part was gained in (the first hour at the bottom) -->
          <span class="dxc-stack" :style="{ height: barHeight(d.xp) }">
            <i v-for="seg in segments(d)" :key="seg.hour" :style="{ flexGrow: seg.xp, background: hourColor(seg.hour) }" @mouseenter="hoverHour = seg.hour" />
          </span>
        </button>
      </div>
    </div>
    <div class="dxc-axis" aria-hidden="true"><span>{{ shortDay(days[0].day) }}</span><span>{{ shortDay(days[days.length - 1].day) }}</span></div>
    <!-- What the colours mean: the hour of the game day, 6 AM to 6 AM Eastern, in the order they run -->
    <div class="dxc-key"><span>6 AM</span><i class="dxc-ramp" aria-hidden="true" :style="{ background: rampCss }" /><span>6 AM ET</span><small>Each bar is split by the hour its XP was found, when the hiscores were checked. Hover a part to read the hour.</small></div>
  </figure>
</template>

<script setup>
import { computed, ref } from 'vue'
import { formatXp } from '@/utils/osrsSkills'

// XP gained across the whole site on each day, one bar per day. Hover or tab to a bar to read it; it rests on today.
const props = defineProps({ days: { type: Array, required: true } })

const hover = ref(-1)
const hoverHour = ref(-1)
const active = computed(() => (hover.value >= 0 ? hover.value : props.days.length - 1))
const max = computed(() => Math.max(1, ...props.days.map((d) => d.xp)))
const barHeight = (xp) => (xp > 0 ? `${Math.max(3, (xp / max.value) * 100)}%` : '2px')

// The parts of one day's bar: its hours that gained something, first hour first (so the bottom of the bar is 6 AM).
const segments = (d) => (d.hours || []).map((xp, hour) => ({ xp, hour })).filter((x) => x.xp > 0)
// One colour for each of the 24 hours, from dark to light along the game day (a single hue, so the order reads without a legend of 24 swatches).
const hourColor = (h) => `hsl(112 ${34 + (h / 23) * 8}% ${28 + (h / 23) * 42}%)`
const rampCss = `linear-gradient(90deg, ${Array.from({ length: 24 }, (_, h) => hourColor(h)).join(', ')})`
// The hour of the game day as a clock range in Eastern time: hour 0 is 6 AM to 7 AM.
const clock = (h) => {
  const t = (h + 6) % 24
  return `${t % 12 || 12} ${t < 12 ? 'AM' : 'PM'}`
}
const hourRange = (h) => `${clock(h)} to ${clock(h + 1)} ET`
// The hour being pointed at on the day being shown, with what it gained.
const hourRead = computed(() => {
  if (hoverHour.value < 0 || hover.value < 0) return null
  const xp = props.days[hover.value]?.hours?.[hoverHour.value] || 0
  return xp > 0 ? { hour: hoverHour.value, xp } : null
})

const parse = (iso) => new Date(`${iso}T12:00:00Z`)
const shortDay = (iso) => parse(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
const longDay = (iso) => parse(iso).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' })
const shown = computed(() => {
  const d = props.days[active.value]
  return { label: longDay(d.day), xp: d.xp, players: d.players, today: active.value === props.days.length - 1 }
})
</script>
