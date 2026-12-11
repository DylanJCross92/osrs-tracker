<template>
  <section class="st-card stp" aria-labelledby="stp-h">
    <div class="st-card-head">
      <h2 id="stp-h" class="sec-title">Visits to each page</h2>
      <span class="st-hint">Last {{ rangeText(days) }}</span>
    </div>

    <div class="stp-tools">
      <label class="stp-day">
        <span class="sr-only">{{ hourly ? 'Hour' : 'Day' }} to show</span>
        <select v-model="day">
          <option value="">{{ hourly ? 'All 24 hours' : `All ${days} days` }}</option>
          <option v-for="l in newestFirst" :key="l" :value="l">{{ dayLong(l) }}</option>
        </select>
      </label>
      <input v-model="q" class="stp-find" type="search" maxlength="60" placeholder="Find a page, like /player" aria-label="Find a page" />
    </div>

    <p v-if="error" class="st-empty">{{ error }}</p>
    <p v-else-if="!data" class="st-empty">Loading…</p>
    <p v-else-if="!data.pages.length" class="st-empty">{{ q.trim() ? 'No page matches that.' : 'No page views recorded in this time yet.' }}</p>
    <template v-else>
      <p class="stp-sum"><b>{{ fmt(data.views) }}</b> {{ data.views === 1 ? 'view' : 'views' }} across <b>{{ fmt(data.count) }}</b> {{ data.count === 1 ? 'page' : 'pages' }}</p>
      <table class="st-table stp-table">
        <thead>
          <tr>
            <th>Page</th>
            <th class="stp-bars"><span class="sr-only">{{ hourly ? 'Per hour' : 'Per day' }}</span></th>
            <th>Views</th>
            <th>Visitors</th>
          </tr>
        </thead>
        <tbody>
          <template v-for="p in shown" :key="p.path">
            <tr>
              <th scope="row">
                <button type="button" class="stp-page" :aria-expanded="open === p.path" @click="open = open === p.path ? '' : p.path">{{ p.path }}</button>
              </th>
              <td class="stp-bars" aria-hidden="true">
                <span class="st-spark">
                  <i v-for="(n, i) in p.daily" :key="i" :class="{ on: data.labels[i] === data.day }" :style="{ height: barHeight(n, p) }" :title="`${dayLong(data.labels[i])}: ${count(n, 'view')}`" />
                </span>
              </td>
              <td>{{ fmt(p.views) }}</td>
              <td>{{ fmt(p.people) }}</td>
            </tr>
            <tr v-if="open === p.path" class="stp-detail">
              <td colspan="4">
                <ul>
                  <li v-for="d in daysOf(p)" :key="d.label">
                    <span>{{ dayLong(d.label) }}</span>
                    <b>{{ count(d.views, 'view') }}</b>
                    <small>{{ count(d.people, 'visitor') }}</small>
                  </li>
                </ul>
                <RouterLink :to="p.path">Open this page →</RouterLink>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
      <button v-if="shown.length < data.pages.length" type="button" class="btn btn-ghost stp-more" @click="limit += STEP">Show more</button>
      <p v-else-if="data.count > data.pages.length" class="st-note">The {{ data.pages.length }} most viewed are listed. Search to find any other.</p>
    </template>

    <p class="st-note">
      Press a page to see it {{ hourly ? 'hour by hour' : 'day by day' }}. A view is counted each time a page is opened, and again when a filter on it changes the address; visitors counts each
      person once. Days run midnight to midnight Eastern. Your own visits and other admins’ are left out.
    </p>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { statsApi } from '@/api/stats'
import { count, dayLong, fmt, isHour, rangeText } from './statsFormat'
import { useStatsLoad } from './useStatsLoad'

// Every page's visits, for the range picked at the top: the whole of it or one day, most viewed first.
const props = defineProps({ days: { type: Number, required: true } })
const STEP = 25
const day = ref('')
const q = ref('')
const open = ref('')
const limit = ref(STEP)

const { data, error, load } = useStatsLoad((days, options) => statsApi.pages(days, options), 'Could not load the pages.')
const fetch = () => {
  limit.value = STEP
  load(props.days, { day: day.value, q: q.value.trim() })
}
// A new range has its own days, so the one picked is let go (which asks again by itself).
watch(
  () => props.days,
  () => (day.value ? (day.value = '') : fetch()),
  { immediate: true },
)
watch(day, fetch)
let typing = null
watch(q, () => {
  clearTimeout(typing)
  typing = setTimeout(fetch, 250)
})
onBeforeUnmount(() => clearTimeout(typing))

const hourly = computed(() => props.days === 1)
const newestFirst = computed(() => (data.value?.labels || []).filter((l) => isHour(l) === hourly.value).reverse())
const shown = computed(() => (data.value?.pages || []).slice(0, limit.value))
const barHeight = (n, p) => (n ? `${Math.max(12, (n / Math.max(...p.daily, 1)) * 100)}%` : '2px')
// Only the days it was visited, newest first.
const daysOf = (p) => data.value.labels.map((label, i) => ({ label, views: p.daily[i], people: p.dailyPeople[i] })).filter((d) => d.views).reverse()
</script>
