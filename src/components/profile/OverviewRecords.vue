<template>
  <section class="ov-records" :class="{ card: !bare, 'is-bare': bare }" aria-label="Records">
    <header class="ov-head">
      <div>
        <h2 class="sec-title"><svg v-if="!bare" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path v-for="d in RECORD_ICONS.trophy" :key="d" :d="d" /></svg>Records to beat</h2>
        <p class="ov-sub">{{ subtitle }}</p>
      </div>
      <button type="button" :class="bare ? 'btn-text ov-all-link' : 'btn btn-ghost ov-all'" @click="$emit('records')">All records →</button>
    </header>

    <PageSkeleton v-if="loading" kind="records-grid" />
    <!-- Nothing to beat yet: show the three records as open slots, so a new profile has something to chase. -->
    <div v-else-if="!picked.length" class="ov-rec-open">
      <ul class="ov-rec-grid" aria-label="Records waiting to be set">
        <li v-for="s in OPEN_SLOTS" :key="s.key" class="ov-rec is-empty">
          <span class="ov-rec-head">
            <span class="ov-rec-ico"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path v-for="d in s.icon" :key="d" :d="d" /></svg></span>
            <span class="ov-rec-title">{{ s.title }}</span>
            <span class="ov-rec-tag is-open">Open</span>
          </span>
          <span class="ov-rec-value">0<small>{{ s.unit }}</small></span>
          <span class="ov-rec-note">{{ s.note }}</span>
          <span class="ov-rec-meter"><span class="ov-meter is-ghost"><i /></span><small>{{ s.chase }}</small></span>
        </li>
      </ul>
      <p class="ov-rec-start">
        <template v-if="startXp">The starting line is <b>{{ formatXp(startXp) }}</b> XP. Every point {{ name }} gains from here counts toward a record.</template>
        <template v-else>The starting line is drawn. Every point of XP {{ name }} gains from here counts toward a record.</template>
      </p>
      <p class="ov-rec-acts">
        <button type="button" class="ov-rec-act is-main" @click="$emit('refresh')">Check for new XP</button>
        <button type="button" class="ov-rec-act" @click="$emit('challenge')">Challenge a friend</button>
      </p>
    </div>

    <div v-else class="ov-rec-grid">
      <button v-for="r in picked" :key="r.key" type="button" class="ov-rec" :class="{ 'is-locked': r.locked, 'is-fire': r.onFire, 'is-close': r.close }" @click="$emit('records')">
        <span class="ov-rec-head">
          <span class="ov-rec-ico"><svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path v-for="d in iconForRecord(r)" :key="d" :d="d" /></svg></span>
          <span class="ov-rec-title">{{ r.title }}</span>
          <span v-if="r.onFire" class="ov-rec-tag is-fire">{{ recordNowTag(r) }}</span>
          <span v-else-if="r.close" class="ov-rec-tag">Within reach</span>
        </span>
        <template v-if="r.locked">
          <span class="ov-rec-note">{{ r.unlockHint }}</span>
        </template>
        <template v-else>
          <span class="ov-rec-value" :class="{ 'stat-gain': r.unit === 'xp' }">{{ recordValueText(r) }}<small>{{ recordUnitText(r) }}</small></span>
          <span class="ov-rec-note">{{ recordWhenText(r, today) }}</span>
          <span v-if="r.current" class="ov-rec-meter">
            <span class="ov-meter"><i :style="{ width: `${Math.max(r.pct * 100, r.pct > 0 ? 4 : 0)}%` }" /></span>
            <small>{{ recordChaseText(r) }}</small>
          </span>
        </template>
      </button>
    </div>
  </section>
</template>

<script setup>
import PageSkeleton from '@/components/PageSkeleton.vue'
import { computed } from 'vue'
import { formatXp } from '@/utils/osrsSkills'
import { RECORD_ICONS, iconForRecord, recordValueText, recordUnitText, recordWhenText, recordChaseText, recordNowNoun, recordNowTag } from '@/utils/recordText'

defineEmits(['records', 'refresh', 'challenge'])
const props = defineProps({
  records: { type: Array, default: () => [] },
  today: { type: String, default: '' },
  loading: { type: Boolean, default: false },
  name: { type: String, default: 'this player' },
  // Total XP when tracking began, for the empty state.
  startXp: { type: Number, default: 0 },
  // No box around the section, and the records sit on hairlines instead of in boxes of their own.
  bare: { type: Boolean, default: false },
})

const OPEN_SLOTS = [
  { key: 'best-day', title: 'Best day', icon: RECORD_ICONS.trophy, unit: 'XP', note: 'Any XP in a day takes it.', chase: 'The first day on the board wins' },
  { key: 'longest-streak', title: 'Longest streak', icon: RECORD_ICONS.flame, unit: 'days', note: 'Gain XP on back-to-back days.', chase: 'Day one starts it' },
  { key: 'best-week', title: 'Best week', icon: RECORD_ICONS.calendar, unit: 'XP', note: 'Seven days, added up.', chase: 'Nothing to beat yet' },
]

const FEATURED = ['best-day', 'longest-streak', 'best-week']

// The three headline records, each flagged when it is being broken right now or is within striking distance.
const picked = computed(() =>
  FEATURED.map((key) => props.records.find((r) => r.key === key))
    .filter(Boolean)
    .map((r) => ({
      ...r,
      onFire: !r.locked && r.fresh && r.end === props.today && r.current && r.current.value >= r.value,
      close: !r.locked && r.key !== 'best-day' && r.current && r.pct >= 0.5 && r.pct < 1,
    })),
)

const subtitle = computed(() => {
  const fire = picked.value.find((r) => r.onFire)
  if (fire) return `A ${recordNowNoun(fire)} is underway.`
  const close = picked.value.find((r) => r.close)
  if (close) return `${close.title} is within reach.`
  return 'The numbers to chase. A big session could break them.'
})
</script>
