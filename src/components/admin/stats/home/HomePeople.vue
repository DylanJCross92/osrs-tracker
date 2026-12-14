<template>
  <div class="sx-now">
    <div class="sx-live">
      <h3><i class="sa-dot" :class="{ on: live?.online > 0 }" aria-hidden="true" />Online now</h3>
      <p class="sx-big"><b>{{ live ? fmt(live.online) : '–' }}</b> {{ live?.online === 1 ? 'person' : 'people' }}</p>
      <p v-if="lastHour != null" class="sx-split"><span><b>{{ fmt(lastHour) }}</b> in the last hour</span></p>
      <p class="sx-note">Active in the last 5 minutes. Updates every minute.</p>
    </div>
    <div v-for="p in periods" :key="p.key" class="sx-period">
      <h3>{{ p.title }}</h3>
      <p class="sx-big">
        <b>{{ fmt(p.now.people) }}</b> {{ p.now.people === 1 ? 'person' : 'people' }}
        <em v-if="p.change" class="st-delta" :class="`is-${p.change.dir}`"><span aria-hidden="true">{{ p.change.arrow }}</span><span class="sr-only">{{ p.change.said }}</span> {{ p.change.text }}</em>
      </p>
      <ul v-if="p.before" class="sx-compare">
        <li v-for="bar in p.bars" :key="bar.label" :class="{ 'is-before': bar.before }">
          <span>{{ bar.label }}</span><i aria-hidden="true"><u :style="{ width: bar.width }" /></i><b>{{ fmt(bar.n) }}</b>
        </li>
      </ul>
      <dl class="sx-stats">
        <div v-for="t in p.stats" :key="t.label" :class="{ 'is-back': t.back }">
          <dt>{{ t.label }}</dt>
          <dd>
            <b>{{ fmt(t.n) }}</b>
            <small v-if="t.change" :class="`is-${t.change.dir}`"><span aria-hidden="true">{{ t.change.arrow }}</span><span class="sr-only">{{ t.change.said }}</span> {{ t.change.by }}</small>
          </dd>
        </div>
      </dl>
      <p class="sx-note">{{ p.foot }}</p>
    </div>
  </div>
  <StatChart :labels="data.daily.map((d) => d.day)" :series="series" :height="170" legend />
  <p class="sx-note">{{ footnote }}</p>
</template>

<script setup>
import { computed } from 'vue'
import StatChart from '../StatChart.vue'
import { count, fmt, lastDays } from '../statsFormat'

// Who is here: right now, today and the last 7 days, how many of them had been before, and the last two weeks day by day.
const props = defineProps({ data: { type: Object, required: true }, live: { type: Object, default: null } })
const lastHour = computed(() => props.live?.windows.find((w) => w.key === 'hour')?.people ?? null)

// A comparison is only fair once the records reach back that far.
const reaches = (days) => !!props.data.since && props.data.since <= lastDays(days)[0]
// How one figure moved: `text` in per cent for the headline, `by` in people for the small ones.
function changeOf(now, before) {
  if (now === before) return { dir: 'flat', arrow: '●', said: '', text: 'Same', by: 'same' }
  const up = now > before
  const by = fmt(Math.abs(now - before))
  return { dir: up ? 'up' : 'down', arrow: up ? '▲' : '▼', said: up ? 'Up' : 'Down', text: before ? `${Math.round((Math.abs(now - before) / before) * 100) || '<1'}%` : by, by }
}
function periodOf({ key, title, now, before, accounts, accountsBefore, nowLabel, beforeLabel, foot }) {
  const most = Math.max(1, now.people, before?.people || 0)
  const width = (n) => `${n ? Math.max(2, Math.round((n / most) * 100)) : 0}%`
  const stat = (label, n, was, back = false) => ({ label, n, back, change: before ? changeOf(n, was) : null })
  return {
    key,
    title,
    now,
    before,
    foot,
    change: before ? changeOf(now.people, before.people) : null,
    bars: before ? [{ label: nowLabel, n: now.people, width: width(now.people) }, { label: beforeLabel, n: before.people, width: width(before.people), before: true }] : [],
    stats: [
      stat('Returning', now.returning, before?.returning, true),
      stat('New', now.fresh, before?.fresh),
      stat('Signed in', now.signedIn, before?.signedIn),
      stat('Signed up', accounts, accountsBefore),
    ],
  }
}
// The earlier stretch is counted only up to this time of day: a morning set against the whole of yesterday would always look like a fall.
const periods = computed(() => {
  const d = props.data
  const time = new Date(d.generatedAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  const day = reaches(2) ? d.yesterdayByNow : null
  const week = reaches(14) ? d.weekBeforeByNow : null
  return [
    periodOf({ key: 'today', title: 'Active today', now: d.today, before: day, accounts: d.newAccounts.today, accountsBefore: d.newAccounts.yesterdayByNow, nowLabel: 'Today', beforeLabel: `Yesterday by ${time}`, foot: day ? `Yesterday ended at ${fmt(d.yesterday.people)}.` : 'No yesterday to compare with yet.' }),
    periodOf({ key: 'week', title: 'Active this week', now: d.week, before: week, accounts: d.newAccounts.week, accountsBefore: d.newAccounts.weekBeforeByNow, nowLabel: 'Last 7 days', beforeLabel: '7 days before', foot: week ? 'Both counted up to this time of day.' : 'No earlier week to compare with yet.' }),
  ]
})

// Built as one string: spaces at the start of a <template> are dropped, which ran the sentences together.
const footnote = computed(() => {
  const { week, untrackedViews } = props.data
  return [
    '"Returning" means they have been here on more than one day.',
    week.leftAtOnce && `${count(week.leftAtOnce, 'visit')} this week opened a page and left at once (usually link scanners) and are not counted.`,
    untrackedViews && `${count(untrackedViews, 'page view')} came from browsers that ask not to be tracked.`,
  ].filter(Boolean).join(' ')
})
const series = computed(() => [
  { key: 'people', label: 'People', color: 'var(--st-a)', values: props.data.daily.map((d) => d.people) },
  { key: 'returning', label: 'Had been before', color: 'var(--st-b)', type: 'line', values: props.data.daily.map((d) => d.returning) },
])
</script>
