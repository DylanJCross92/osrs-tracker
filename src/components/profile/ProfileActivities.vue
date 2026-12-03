<template>
  <div class="pa">
    <p v-if="error" class="cl-banner is-error" role="alert">{{ error }}</p>
    <p v-else-if="!data" class="pa-note">Loading…</p>
    <p v-else-if="!data.since" class="pa-note">Boss and minigame scores haven't been saved for {{ displayName }} yet. They arrive with the next refresh from the hiscores.</p>
    <p v-else-if="!data.items.length" class="pa-note">{{ displayName }} isn't on a boss, clue or minigame hiscore yet. The hiscores leave out very low scores.</p>
    <template v-else>
      <div class="stats-toolbar pa-toolbar">
        <label class="period-select">
          <span class="period-select-label">Show gains for</span>
          <select v-model="period">
            <option value="day">Today</option>
            <option value="week">Last 7 Days</option>
            <option value="month">Last 30 Days</option>
          </select>
        </label>
        <label v-if="groups.bosses.length > 1" class="period-select">
          <span class="period-select-label">Sort bosses by</span>
          <select v-model="sort">
            <option value="score">Most kills</option>
            <option value="gain">Most gained</option>
            <option value="rank">Best rank</option>
          </select>
        </label>
      </div>
      <p v-if="shortHistory" class="pa-note">TickGains started saving these scores on {{ sinceText }}, so gains are counted from then.</p>

      <section v-for="s in sections" :key="s.key" :aria-labelledby="`pa-${s.key}`">
        <h2 :id="`pa-${s.key}`" class="sec-title pa-head">{{ s.title }}<small v-if="s.summary">{{ s.summary }}</small></h2>
        <ul class="pa-grid">
          <li v-for="a in s.items" :key="a.name">
            <span class="pa-icon" aria-hidden="true"><img v-if="activityIcon(a.name) && !broken.has(a.name)" :src="activityIcon(a.name)" alt="" loading="lazy" @error="broken.add(a.name)" /></span>
            <span class="pa-main">
              <span class="pa-name">{{ activityLabel(a.name) }}</span>
              <small>{{ a.rank ? `Rank ${fmt(a.rank)}` : 'Unranked' }}</small>
            </span>
            <span class="pa-nums">
              <b>{{ fmt(a.score) }}</b>
              <small v-if="a.gains[period] > 0" class="stat-gain">+{{ fmt(a.gains[period]) }}</small>
              <small v-else-if="a.gains[period] === null" class="pa-new" :title="`First appeared on the hiscores ${phrase}`">New</small>
            </span>
          </li>
        </ul>
      </section>
      <p class="pa-note">From the OSRS hiscores, which leave out very low scores, so a few may be missing.</p>
    </template>
  </div>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { playersApi } from '@/api/players'
import { useGainPeriod } from '@/composables/useGainPeriod'
import { useFeatureNotice } from '@/composables/useFeatureNotice'
import { activityIcon, activityLabel, groupActivities } from '@/utils/hiscoreActivities'
import { startOfGameDay } from '@/utils/gameDay'
import { withYearIfNotCurrent } from '@/utils/time'

const props = defineProps({
  playerId: { type: Number, required: true },
  displayName: { type: String, required: true },
  // Changes when the player is checked again, so scores picked up by a refresh show without reloading the page.
  checkedAt: { type: String, default: '' },
})

const { period } = useGainPeriod()
// Someone looking at this has found the feature, so the note about it has nothing left to say.
useFeatureNotice().dismiss()
const sort = ref('score')
const data = ref(null)
const error = ref('')
const broken = reactive(new Set())
const fmt = (n) => Number(n).toLocaleString('en-US')

async function load() {
  const id = props.playerId
  try {
    const got = await playersApi.activities(id)
    if (id !== props.playerId) return
    data.value = got
    error.value = ''
  } catch {
    // A failed re-read keeps what is already shown.
    if (!data.value) error.value = 'Could not load the boss and minigame scores.'
  }
}
watch(
  () => props.playerId,
  () => {
    data.value = null
    error.value = ''
    load()
  },
  { immediate: true },
)
watch(() => props.checkedAt, load)

const phrase = computed(() => ({ day: 'today', week: 'in the last 7 days', month: 'in the last 30 days' })[period.value])
const DAYS_BACK = { day: 0, week: 6, month: 29 }
const shortHistory = computed(() => new Date(data.value.since).getTime() > startOfGameDay(Date.now() - DAYS_BACK[period.value] * 86_400_000))
const sinceText = computed(() => {
  const d = new Date(data.value.since)
  return d.toLocaleDateString(undefined, withYearIfNotCurrent(d, { month: 'long', day: 'numeric' }))
})

const groups = computed(() => groupActivities(data.value?.items, { sort: sort.value, period: period.value }))
const bossSummary = computed(() => {
  const list = groups.value.bosses
  const kills = list.reduce((n, a) => n + a.score, 0)
  const gained = list.reduce((n, a) => n + (a.gains[period.value] || 0), 0)
  return `${fmt(kills)} kills${gained ? `, +${fmt(gained)} ${phrase.value}` : ''}`
})
const sections = computed(() =>
  [
    { key: 'bosses', title: 'Bosses', items: groups.value.bosses, summary: groups.value.bosses.length ? bossSummary.value : '' },
    { key: 'clues', title: 'Clue scrolls', items: groups.value.clues },
    { key: 'others', title: 'Minigames and more', items: groups.value.others },
  ].filter((s) => s.items.length),
)
</script>
