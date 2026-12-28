<template>
  <section class="st-card stp" aria-labelledby="stp-h">
    <div class="st-card-head">
      <h2 id="stp-h" class="sec-title">Visits to each page</h2>
      <span class="st-hint">Last {{ rangeText(days) }}</span>
    </div>

    <div class="stp-tools">
      <label class="stp-pick">
        <span class="sr-only">{{ hourly ? 'Hour' : 'Day' }} to show</span>
        <select v-model="day" class="stp-day">
          <option value="">{{ hourly ? 'All 24 hours' : `All ${days} days` }}</option>
          <option v-for="l in newestFirst" :key="l" :value="l">{{ dayLong(l) }}</option>
        </select>
      </label>
      <label class="stp-pick">
        <span class="sr-only">Sort by</span>
        <select v-model="sort" class="stp-sort">
          <option v-for="s in SORTS" :key="s.key" :value="s.key">{{ s.label }}</option>
        </select>
      </label>
      <div class="st-range" role="group" aria-label="Alike pages">
        <button v-for="g in GROUPS" :key="g.label" type="button" class="st-range-btn" :class="{ on: group === g.on }" :aria-pressed="group === g.on" @click="group = g.on">{{ g.label }}</button>
      </div>
      <input v-model="q" class="stp-find" type="search" maxlength="60" placeholder="Find a page, like /player" aria-label="Find a page" />
    </div>

    <p v-if="error" class="st-empty">{{ error }}</p>
    <p v-else-if="!data" class="st-empty">Loading…</p>
    <p v-else-if="!data.pages.length" class="st-empty">{{ q.trim() ? 'No page matches that.' : 'No page views recorded in this time yet.' }}</p>
    <template v-else>
      <p class="stp-sum"><b>{{ fmt(data.views) }}</b> {{ data.views === 1 ? 'view' : 'views' }} across <b>{{ fmt(data.count) }}</b> {{ data.count === 1 ? 'page' : 'pages' }}</p>
      <div class="st-table-wrap"><table class="st-table stp-table">
        <thead>
          <tr>
            <th>Page</th>
            <th class="stp-wide"><span class="sr-only">{{ hourly ? 'Per hour' : 'Per day' }}</span></th>
            <th>Views</th>
            <th>Visitors</th>
            <th class="stp-wide" title="Views where the person used something on the page">Used it</th>
            <th class="stp-wide" title="The typical time spent on a view">Time</th>
            <th class="stp-wide" title="Visitors who opened it on more than one day">Came back</th>
          </tr>
        </thead>
        <tbody>
          <template v-for="p in shown" :key="p.path">
            <tr>
              <th scope="row">
                <button type="button" class="stp-page" :aria-expanded="open === p.path" @click="open = open === p.path ? '' : p.path">{{ p.path }}</button>
                <small class="stp-narrow">{{ figures(p) }}</small>
              </th>
              <td class="stp-wide" aria-hidden="true">
                <span class="st-spark">
                  <i v-for="(n, i) in p.daily" :key="i" :class="{ on: data.labels[i] === data.day }" :style="{ height: barHeight(n, p) }" :title="`${dayLong(data.labels[i])}: ${count(n, 'view')}`" />
                </span>
              </td>
              <td>{{ fmt(p.views) }}</td>
              <td>{{ fmt(p.people) }}</td>
              <td class="stp-wide">{{ enough(p) ? pct(p.use.acted) : '–' }}</td>
              <td class="stp-wide">{{ enough(p) && p.use.ms ? duration(p.use.ms) : '–' }}</td>
              <td class="stp-wide">{{ enough(p) && p.use.cameBack != null ? pct(p.use.cameBack) : '–' }}</td>
            </tr>
            <tr v-if="open === p.path" class="stp-detail">
              <td colspan="7">
                <div class="stp-cols">
                  <div v-if="p.use">
                    <h3 class="so-sub">What people used</h3>
                    <ol v-if="p.use.actions.length">
                      <li v-for="a in p.use.actions" :key="a.name"><span>{{ describeEvent(a.name).text }}</span><b>{{ fmt(a.n) }}</b></li>
                    </ol>
                    <p v-else>Nothing recorded on this page.</p>
                  </div>
                  <div v-if="p.use">
                    <h3 class="so-sub">Where they went next</h3>
                    <ol>
                      <li v-for="n in p.use.next" :key="n.path"><span>{{ n.path }}</span><b>{{ pct(n.share) }}</b></li>
                      <li><span>Left the site</span><b>{{ pct(p.use.left) }}</b></li>
                    </ol>
                  </div>
                  <div>
                    <h3 class="so-sub">{{ hourly ? 'Hour by hour' : 'Day by day' }}</h3>
                    <ol class="stp-days">
                      <li v-for="d in daysOf(p)" :key="d.label">
                        <span>{{ dayLong(d.label) }}</span>
                        <b>{{ count(d.views, 'view') }}</b>
                        <small>{{ count(d.people, 'visitor') }}</small>
                      </li>
                    </ol>
                  </div>
                </div>
                <RouterLink v-if="!p.path.includes('…')" :to="p.path">Open this page →</RouterLink>
              </td>
            </tr>
          </template>
        </tbody>
      </table></div>
      <button v-if="shown.length < sorted.length" type="button" class="btn btn-ghost stp-more" @click="limit += STEP">Show more</button>
      <p v-else-if="data.count > data.pages.length" class="st-note">The {{ data.pages.length }} most viewed are listed. Search to find any other.</p>
    </template>

    <p class="st-note">
      <b>Used it</b> is the share of views where the person did something the site records on that page, such as a search, a share or opening a popup (scrolling and reading are not recorded).
      <b>Time</b> is the typical time until they moved on or used something, so it leans low. <b>Came back</b> is the share of visitors who opened it on two days or more. A page needs {{ ENOUGH }} views before these show.
    </p>
    <p class="st-note">
      A view is counted each time a page is opened, and again when a filter on it changes the address. Days run midnight to midnight Eastern. Your own visits and other admins’ are left out.
    </p>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { statsApi } from '@/api/stats'
import { describeEvent } from '@/utils/describeEvent'
import { count, dayLong, duration, fmt, isHour, rangeText } from './statsFormat'
import { useStatsLoad } from './useStatsLoad'

// Every page's visits and what people did there, for the range picked at the top: the whole of it or one day.
const props = defineProps({ days: { type: Number, required: true } })
const STEP = 25
// Fewer views than this make a share or a typical time mean very little.
const ENOUGH = 10
const SORTS = [
  { key: 'views', label: 'Most viewed' },
  { key: 'acted', label: 'Most used' },
  { key: 'ms', label: 'Longest time' },
  { key: 'cameBack', label: 'Most came back' },
]
const GROUPS = [
  { on: true, label: 'Group alike' },
  { on: false, label: 'Every address' },
]
const day = ref('')
const q = ref('')
const sort = ref('views')
const group = ref(true)
const open = ref('')
const limit = ref(STEP)

const { data, error, load } = useStatsLoad((days, options) => statsApi.pages(days, options), 'Could not load the pages.')
const fetch = () => {
  limit.value = STEP
  open.value = ''
  load(props.days, { day: day.value, q: q.value.trim(), group: group.value })
}
// A new range has its own days, so the one picked is let go (which asks again by itself).
watch(
  () => props.days,
  () => (day.value ? (day.value = '') : fetch()),
  { immediate: true },
)
watch([day, group], fetch)
let typing = null
watch(q, () => {
  clearTimeout(typing)
  typing = setTimeout(fetch, 250)
})
onBeforeUnmount(() => clearTimeout(typing))

const hourly = computed(() => props.days === 1)
const newestFirst = computed(() => (data.value?.labels || []).filter((l) => isHour(l) === hourly.value).reverse())
const enough = (p) => (p.use?.followed || 0) >= ENOUGH
// Pages with too few views to judge go to the bottom of the other orders.
const score = (p) => (enough(p) ? p.use[sort.value] ?? -1 : -2)
const sorted = computed(() => {
  const pages = data.value?.pages || []
  return sort.value === 'views' ? pages : [...pages].sort((a, b) => score(b) - score(a) || b.views - a.views)
})
const shown = computed(() => sorted.value.slice(0, limit.value))
const pct = (n) => `${n > 0 && n < 0.01 ? '<1' : Math.round(n * 100)}%`
// A phone has no room for the columns, so the same figures go under the page's name.
const figures = (p) => {
  if (!enough(p)) return ''
  return [`${pct(p.use.acted)} used it`, p.use.ms ? duration(p.use.ms) : '', p.use.cameBack != null ? `${pct(p.use.cameBack)} came back` : ''].filter(Boolean).join(' · ')
}
const barHeight = (n, p) => (n ? `${Math.max(12, (n / Math.max(...p.daily, 1)) * 100)}%` : '2px')
// Only the days it was visited, newest first.
const daysOf = (p) => data.value.labels.map((label, i) => ({ label, views: p.daily[i], people: p.dailyPeople[i] })).filter((d) => d.views).reverse()
</script>
