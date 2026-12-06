<template>
  <div class="profile-overview">
    <OverviewWeek v-if="weekDays.length" flat :days="weekDays" :streak-info="streakInfo" :month-gain="monthGain" :usual="usual" @day="(d) => $emit('day', d)" @challenge="$emit('challenge')" />
    <TopGainerCard :username="player.username" :display-name="player.displayName" />
    <div class="pov-sec">
      <OverviewRecords bare :records="records" :today="recordsToday" :loading="recordsLoading" :name="player.displayName" :start-xp="latest?.overallXp || 0" @records="$emit('records')" @refresh="$emit('refresh')" @challenge="$emit('challenge')" />
    </div>
    <OverviewStory :player="player" :snapshot="latest" :streak="streakInfo" :first-at="snapshots[0]?.capturedAt || null" />
    <OverviewStrengths :snapshot="latest" :days="weekDays" @skill="(s) => $emit('skill', s)" />

    <section class="pov-sec" aria-labelledby="pov-journey-h">
      <h2 id="pov-journey-h" class="sec-title">The journey</h2>
      <ul v-if="featured.length" class="pov-marks" aria-label="Landmarks">
        <li v-for="a in featured" :key="a.key">
          <span class="pov-mark-ico"><img v-if="a.skill" :src="skillIconSrc(a.skill)" :alt="a.skill" width="22" height="22" /><span v-else aria-hidden="true">★</span></span>
          <b>{{ a.title }}</b>
          <small v-if="dateLabel(a)">{{ dateLabel(a) }}</small>
        </li>
      </ul>
      <ProfileHistory compact bare :limit="3" :profile="profile" :snapshots="snapshots" @view-history="$emit('view-history')" />
    </section>

    <section class="pov-sec" aria-labelledby="pov-climb-h">
      <header class="pov-head">
        <h2 id="pov-climb-h" class="sec-title">The climb</h2>
        <div class="pov-ranges" role="group" aria-label="Range">
          <button v-for="r in ranges" :key="r.key" type="button" :class="{ active: range === r.key }" :aria-pressed="range === r.key" @click="range = r.key">{{ r.label }}</button>
        </div>
      </header>
      <XpLineChart v-if="chartPoints.length > 1" :points="chartPoints" aria-label="Total experience over time" />
      <p v-else class="empty-hint">Not enough history in this range yet.</p>
    </section>

  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import XpLineChart from '@/components/XpLineChart.vue'
import ProfileHistory from '@/components/profile/ProfileHistory.vue'
import OverviewWeek from '@/components/profile/OverviewWeek.vue'
import TopGainerCard from '@/components/profile/TopGainerCard.vue'
import OverviewRecords from '@/components/profile/OverviewRecords.vue'
import OverviewStory from '@/components/profile/OverviewStory.vue'
import OverviewStrengths from '@/components/profile/OverviewStrengths.vue'
import { recordsApi } from '@/api/records'
import { skillIconSrc } from '@/utils/osrsSkills'
import { featuredAchievements } from '@/utils/profile'
import { trackedSnapshots } from '@/utils/compare'
import { usualByNow } from '@/utils/usualPace'
import { useHourNow } from '@/composables/useHourNow'

defineEmits(['view-history', 'day', 'skill', 'records', 'challenge', 'refresh'])
const props = defineProps({
  player: { type: Object, required: true },
  snapshots: { type: Array, required: true },
  profile: { type: Object, default: null },
  // The last 7 game days with per-skill gains (same numbers as the header chart and day recaps).
  weekDays: { type: Array, default: () => [] },
})

const latest = computed(() => props.snapshots[props.snapshots.length - 1])
const monthGain = computed(() => props.player.gains?.month?.xp || 0)
// What is usual for today by this time of day (the faint bar in the week chart), from the snapshots saved since tracking began.
const hourNow = useHourNow()
const usual = computed(() => usualByNow(trackedSnapshots(props.player, props.snapshots), hourNow.value))

// Personal records, loaded once here and shared with the records section and the streak.
const records = ref([])
const recordsToday = ref('')
const recordsLoading = ref(true)
watch(
  () => props.player.username,
  async (name) => {
    recordsLoading.value = true
    try {
      const data = await recordsApi.get(name)
      records.value = data.records || []
      recordsToday.value = data.today || ''
    } catch {
      records.value = []
    } finally {
      recordsLoading.value = false
    }
  },
  { immediate: true },
)
const streakInfo = computed(() => {
  const r = records.value.find((x) => x.key === 'longest-streak')
  return r ? { current: r.current?.value ?? 0, longest: r.value } : null
})

const featured = computed(() => featuredAchievements(props.profile?.achievements || []))
function dateLabel(a) {
  return a.dateKnown ? new Date(a.achievedAt).toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : ''
}

const ranges = [
  { key: '7', label: '7 days', days: 7 },
  { key: '30', label: '30 days', days: 30 },
  { key: '90', label: '90 days', days: 90 },
  { key: 'all', label: 'All', days: null },
]
const range = ref('all')
const chartPoints = computed(() => {
  const r = ranges.find((x) => x.key === range.value)
  const cutoff = r.days ? Date.now() - r.days * 86_400_000 : 0
  const all = props.snapshots.map((s) => ({ x: new Date(s.capturedAt).getTime(), y: s.overallXp }))
  const inRange = all.filter((p) => p.x >= cutoff)
  if (!r.days) return inRange
  // The line starts exactly at the window's left edge, at the value the player had then
  // (interpolated from the snapshot just before the window), so a short range really is short
  // even when the previous snapshot is months old.
  const before = all.filter((p) => p.x < cutoff).pop()
  if (!before) return inRange
  const next = inRange[0]
  const edge = next ? { x: cutoff, y: before.y + ((next.y - before.y) * (cutoff - before.x)) / (next.x - before.x) } : { x: cutoff, y: before.y }
  const now = Date.now()
  // With no snapshot inside the window, hold the last known value to today.
  return next ? [edge, ...inRange] : [edge, { x: now, y: before.y }]
})
</script>
