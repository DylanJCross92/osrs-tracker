<template>
  <section class="ov-week" :class="flat ? 'is-flat' : 'card'" aria-label="This week">
    <header class="ov-week-head">
      <div>
        <h2 class="sec-title">This week</h2>
        <p class="ov-sub">Tap a day for its recap.</p>
      </div>
      <div class="ov-week-total">
        <b :class="{ 'stat-gain': total > 0 }">{{ total > 0 ? `+${total.toLocaleString('en-US')}` : '-' }}</b>
        <span>XP in 7 days<template v-if="monthGain > 0"> · <b class="stat-gain">+{{ formatXp(monthGain) }}</b> in 30</template></span>
      </div>
    </header>

    <div class="ov-week-body">
      <div class="ov-chart">
      <div class="ov-bars" role="list">
        <button v-for="d in bars" :key="d.key" type="button" role="listitem" class="ov-bar" :class="{ 'is-best': d.best, 'is-empty': d.xp === 0, 'is-today': d.today, 'is-unavailable': d.unavailable }" :title="d.unavailable ? 'Not on the hiscores, so TickGains could not track this day' : null" :aria-label="`${d.label}: ${d.unavailable ? 'unavailable, not on the hiscores' : d.xp > 0 ? '+' + d.xp.toLocaleString('en-US') + ' XP' : 'no XP'}${d.top.length ? ', mostly ' + d.top.map((s) => s.skill).join(', ') : ''}${d.today && usualLine ? '. ' + usualLine.text : ''}. Open day recap`" @click="$emit('day', openDay(d))">
          <span class="ov-bar-xp">{{ d.xp > 0 ? formatXp(d.xp) : d.unavailable ? 'n/a' : '-' }}</span>
          <span class="ov-bar-track"><i v-if="d.usualPct != null" class="ov-bar-usual" :style="{ height: `${d.usualPct}%` }" aria-hidden="true" /><i :style="{ height: `${d.pct}%` }" /></span>
          <span class="ov-bar-day">{{ d.today ? 'Today' : d.label }}</span>
          <span class="ov-bar-skills" aria-hidden="true"><img v-for="s in d.top" :key="s.skill" :src="skillIconSrc(s.skill)" :title="`${s.skill} +${s.xp.toLocaleString('en-US')} XP`" alt="" width="20" height="20" /></span>
          <span v-if="d.today && usualLine" class="ov-tip" :class="`is-${usualLine.status}`" role="tooltip" aria-hidden="true">
            <span class="ov-tip-how">{{ usualLine.headline }}</span>
            <span class="ov-tip-key"><i class="ov-usual-sw" />Usual for a {{ usual.dayType }} by now: <b>{{ formatXp(usual.expected) }} XP</b></span>
            <span class="ov-tip-note">Dashed line, based on {{ usual.samples }} {{ usual.dayType }}s</span>
          </span>
          <svg v-if="d.best" class="ov-bar-star" viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true"><path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.3 6L12 16.4 6.6 19.4l1.3-6L3.4 9.3l6-.7z" /></svg>
        </button>
      </div>
      <!-- The XP that came in while the player could not be tracked: not on any one day, so it is said here, with how long ago they were last seen. -->
      <p v-if="gapNote" class="ov-gap"><b class="stat-gain">+{{ gapNote.xp.toLocaleString('en-US') }} XP</b> gained since last tracked {{ gapNote.ago }}, so it is not counted on any one day.</p>
      </div>

      <div class="ov-facts">
        <div class="ov-fact ov-streak" :class="{ 'is-lit': streak > 0 }">
          <svg viewBox="0 0 24 24" width="26" height="26" fill="currentColor" fill-opacity="0.18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path v-for="d in RECORD_ICONS.flame" :key="d" :d="d" /></svg>
          <span><b>{{ streak > 0 ? `${streak}-day streak` : 'No streak yet' }}</b><small>{{ streakNote }}</small></span>
        </div>
        <!-- On the profile the second fact is the way to challenge a friend -->
        <button v-if="inviteInFacts" type="button" class="ov-fact ov-fact-challenge" @click="$emit('challenge')">
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2M14.5 6.5L18 3h3v3l-3.5 3.5M5 14l4 4M7 17l-3 3M3 19l2 2" /></svg>
          <span><b>Challenge a friend</b><small>See who gained more</small></span>
          <span class="ov-fact-go" aria-hidden="true">→</span>
        </button>
        <div v-if="topSkill" class="ov-fact">
          <img :src="skillIconSrc(topSkill.skill)" alt="" width="26" height="26" />
          <span><b>{{ topSkill.skill }} led the week</b><small class="stat-gain">+{{ formatXp(topSkill.xp) }} XP</small></span>
        </div>
        <slot name="facts" />
      </div>
    </div>
    <slot name="foot" />
    <button v-if="!hideChallenge && !flat" type="button" class="ov-challenge" title="Send them your week and see who gained more" @click="$emit('challenge')">
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 17.5L3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2M14.5 6.5L18 3h3v3l-3.5 3.5M5 14l4 4M7 17l-3 3M3 19l2 2" /></svg>
      <span><b>Challenge a friend</b><small>Send them your week and see who gained more</small></span>
      <span class="ov-challenge-go" aria-hidden="true">→</span>
    </button>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { skillIconSrc, formatXp } from '@/utils/osrsSkills'
import { RECORD_ICONS } from '@/utils/recordText'
import { compareToUsual } from '@/utils/usualPace'

defineEmits(['day', 'challenge'])
const props = defineProps({
  // The chart's 7 days, oldest first: { key, label, xp, skills }.
  days: { type: Array, required: true },
  // Streak numbers from the records, when they have loaded: { current, longest }.
  streakInfo: { type: Object, default: null },
  monthGain: { type: Number, default: 0 },
  // The dashboard shows the week without the challenge button.
  hideChallenge: { type: Boolean, default: false },
  // What is usual for today by this time of day, from usualByNow(): { dayType, expected, fullDay, samples }. Drawn as a faint bar
  // behind today's, so it shows at a glance whether today is ahead of or behind the usual pace.
  usual: { type: Object, default: null },
  // No box around the week, the days and the facts: the bars sit on the page itself (the profile's overview).
  flat: { type: Boolean, default: false },
})

const inviteInFacts = computed(() => props.flat && !props.hideChallenge)
const gapNote = computed(() => {
  const gaps = props.days.filter((d) => d.gap && d.gap.xp > 0).map((d) => d.gap)
  if (!gaps.length) return null
  const xp = gaps.reduce((s, g) => s + g.xp, 0)
  const n = Math.max(1, Math.round((Date.now() - new Date(gaps[0].since).getTime()) / 86_400_000))
  return { xp, ago: `${n} ${n === 1 ? 'day' : 'days'} ago` }
})
const total = computed(() => props.days.reduce((s, d) => s + d.xp, 0))
const activeDays = computed(() => props.days.filter((d) => d.xp > 0).length)
const max = computed(() => Math.max(...props.days.map((d) => d.xp), props.usual?.expected || 0, 1))
const bestXp = computed(() => Math.max(...props.days.map((d) => d.xp), 0))

const bars = computed(() =>
  props.days.map((d, i) => ({
    key: d.key,
    label: d.label,
    xp: d.xp,
    unavailable: Boolean(d.unavailable),
    raw: d,
    // The four skills that gained the most that day (days come with their skills sorted, biggest first).
    top: (d.skills || []).filter((s) => s.xp > 0).slice(0, 4),
    today: i === props.days.length - 1,
    best: d.xp > 0 && d.xp === bestXp.value && activeDays.value > 1,
    pct: d.xp > 0 ? Math.max((d.xp / max.value) * 100, 6) : 0,
    // Only today's bar carries the faint "usual by now" bar.
    usualPct: i === props.days.length - 1 && props.usual?.expected > 0 ? Math.min((props.usual.expected / max.value) * 100, 100) : null,
  })),
)

// What today's bar says about the usual pace, or nothing while it is too early in the day to compare. `headline` is the first line of
// the hover box on today's bar; `text` is the whole thing as a sentence for screen readers.
const usualLine = computed(() => {
  const today = props.days[props.days.length - 1]
  const c = today ? compareToUsual(today.xp, props.usual) : null
  if (!c) return null
  const headline = c.status === 'on' ? 'On your usual pace' : `${formatXp(c.diff)} XP ${c.status === 'ahead' ? 'ahead of' : 'behind'} usual`
  const short = c.status === 'on' ? 'On pace' : `${formatXp(c.diff)} XP ${c.status}`
  return { status: c.status, headline, short, text: `${headline}. A usual ${props.usual.dayType} has ${formatXp(props.usual.expected)} XP by this time, shown as the dashed line` }
})

// Today's recap carries the same usual-pace comparison as the dashed line, so the modal can explain it too.
const openDay = (d) =>
  d.today && usualLine.value
    ? { ...d.raw, usual: { status: usualLine.value.status, short: usualLine.value.short, expected: props.usual.expected, dayType: props.usual.dayType, samples: props.usual.samples } }
    : d.raw

// Days in a row with XP, counting back from today (a day still in progress does not break it).
const weekStreak = computed(() => {
  let n = 0
  let i = props.days.length - 1
  if (props.days[i] && props.days[i].xp === 0) i--
  while (i >= 0 && props.days[i].xp > 0) {
    n++
    i--
  }
  return n
})
const streak = computed(() => props.streakInfo?.current ?? weekStreak.value)
const streakNote = computed(() => {
  const longest = props.streakInfo?.longest
  if (streak.value === 0) return 'Gain some XP to start one'
  if (longest && streak.value >= longest) return 'Your longest yet'
  return longest ? `Longest: ${longest} ${longest === 1 ? 'day' : 'days'}` : 'Keep it going'
})

// The skill that gained the most XP over the week, from the same per-day numbers as the recaps.
const topSkill = computed(() => {
  const sums = {}
  for (const d of props.days) for (const s of d.skills || []) sums[s.skill] = (sums[s.skill] || 0) + s.xp
  const top = Object.entries(sums).sort((a, b) => b[1] - a[1])[0]
  return top ? { skill: top[0], xp: top[1] } : null
})
</script>
