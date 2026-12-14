<template>
  <div class="sx-now">
    <div v-for="p in periods" :key="p.key" class="sx-period">
      <h3>{{ p.title }}</h3>
      <p class="sx-big"><b>{{ fmt(p.now.people) }}</b> {{ p.now.people === 1 ? 'person' : 'people' }}</p>
      <p class="sx-split"><span class="is-back"><b>{{ fmt(p.now.returning) }}</b> returning</span><span><b>{{ fmt(p.now.fresh) }}</b> new</span><span><b>{{ fmt(p.now.signedIn) }}</b> signed in</span></p>
      <p v-if="p.before" class="sx-note">{{ p.beforeName }}: {{ fmt(p.before.people) }}, {{ fmt(p.before.returning) }} returning</p>
      <p class="sx-note">{{ count(p.accounts, 'new account') }}</p>
    </div>
  </div>
  <StatChart :labels="data.daily.map((d) => d.day)" :series="series" :height="170" legend />
  <p class="sx-note">
    "Returning" means they have been here on more than one day.<template v-if="data.week.leftAtOnce"> {{ count(data.week.leftAtOnce, 'visit') }} this week opened a page and left at once (usually link scanners) and are not counted.</template><template v-if="data.untrackedViews"> {{ count(data.untrackedViews, 'page view') }} came from browsers that ask not to be tracked.</template>
  </p>
</template>

<script setup>
import { computed } from 'vue'
import StatChart from '../StatChart.vue'
import { count, fmt, lastDays } from '../statsFormat'

// Who is here: today and the last 7 days, how many of them had been before, and the last two weeks day by day.
const props = defineProps({ data: { type: Object, required: true } })

// A comparison is only fair once the records reach back that far.
const reaches = (days) => !!props.data.since && props.data.since <= lastDays(days)[0]
const periods = computed(() => [
  { key: 'today', title: 'Active today', now: props.data.today, before: reaches(2) ? props.data.yesterday : null, beforeName: 'Yesterday', accounts: props.data.newAccounts.today },
  { key: 'week', title: 'Active this week', now: props.data.week, before: reaches(14) ? props.data.weekBefore : null, beforeName: 'The week before', accounts: props.data.newAccounts.week },
])
const series = computed(() => [
  { key: 'people', label: 'People', color: 'var(--st-a)', values: props.data.daily.map((d) => d.people) },
  { key: 'returning', label: 'Had been before', color: 'var(--st-b)', type: 'line', values: props.data.daily.map((d) => d.returning) },
])
</script>
