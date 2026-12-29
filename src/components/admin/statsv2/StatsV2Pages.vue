<template>
  <section class="sv2-sec" aria-labelledby="sv2-pg2-h">
    <div class="sv2-sec-head">
      <h2 id="sv2-pg2-h" class="sv2-h">Pages</h2>
      <span>Last {{ rangeText(days) }}</span>
    </div>

    <div class="sv2-vis-tools">
      <input v-model="q" class="sv2-search" type="search" maxlength="60" placeholder="Find a page, like /player" aria-label="Find a page" />
      <div class="sv2-vis-filters">
        <SiteSelect v-model="day" :options="dayOptions" :aria-label="hourly ? 'Hour to show' : 'Day to show'" align="left" />
        <SiteSelect v-model="sort" :options="SORTS" aria-label="Sort pages" />
        <SiteSelect v-model="group" :options="GROUPS" aria-label="Alike pages" />
      </div>
    </div>

    <p v-if="error" class="sv2-empty" role="alert">{{ error }}</p>
    <div v-else-if="!data" class="sv2-table is-sk" aria-busy="true" aria-label="Loading the pages"><span v-for="i in 6" :key="i" class="sv2-sk-line" /></div>
    <p v-else-if="!data.pages.length" class="sv2-empty">{{ q.trim() ? 'No page matches that.' : 'No page views recorded in this time yet.' }}</p>
    <template v-else>
      <p class="sv2-lede"><b>{{ fmt(data.views) }}</b> {{ data.views === 1 ? 'view' : 'views' }} across <b>{{ fmt(data.count) }}</b> {{ data.count === 1 ? 'page' : 'pages' }}</p>
      <table class="sv2-table sv2-pgt">
        <thead>
          <tr>
            <th>Page</th>
            <th class="sv2-wide"><span class="sr-only">{{ hourly ? 'Per hour' : 'Per day' }}</span></th>
            <th class="is-num">Views</th>
            <th class="is-num">Visitors</th>
            <th class="is-num sv2-wide">Used it</th>
            <th class="is-num sv2-wide">Time</th>
            <th class="is-num sv2-wide">Came back</th>
          </tr>
        </thead>
        <tbody>
          <template v-for="p in shown" :key="p.path">
            <tr>
              <th scope="row">
                <button type="button" class="sv2-pgt-page" :aria-expanded="open === p.path" @click="open = open === p.path ? '' : p.path">
                  <b>{{ pageName(p.path) }}</b>
                  <small>{{ p.path }}</small>
                </button>
                <small class="sv2-pgt-figs">{{ figuresOf(p) }}</small>
              </th>
              <td class="sv2-wide" aria-hidden="true">
                <span class="sv2-pgt-spark"><i v-for="(n, i) in p.daily" :key="i" :style="{ height: barHeight(n, p) }" /></span>
              </td>
              <td class="is-num"><span class="sv2-pgt-views">{{ fmt(p.views) }}<i aria-hidden="true"><u :style="{ width: `${(p.views / topViews) * 100}%` }" /></i></span></td>
              <td class="is-num">{{ fmt(p.people) }}</td>
              <td class="is-num sv2-wide">{{ enough(p) ? pct(p.use.acted) : '–' }}</td>
              <td class="is-num sv2-wide">{{ enough(p) && p.use.ms ? duration(p.use.ms) : '–' }}</td>
              <td class="is-num sv2-wide">{{ enough(p) && p.use.cameBack != null ? pct(p.use.cameBack) : '–' }}</td>
            </tr>
            <tr v-if="open === p.path" class="sv2-pgt-detail">
              <td colspan="7">
                <div class="sv2-pgt-cols">
                  <div v-if="p.use">
                    <h3>What people used</h3>
                    <ol v-if="p.use.actions.length"><li v-for="a in p.use.actions" :key="a.name"><span>{{ describeEvent(a.name).text }}</span><b>{{ fmt(a.n) }}</b></li></ol>
                    <p v-else>Nothing recorded on this page.</p>
                  </div>
                  <div v-if="p.use">
                    <h3>Where they went next</h3>
                    <ol>
                      <li v-for="n in p.use.next" :key="n.path"><span>{{ n.path }}</span><b>{{ pct(n.share) }}</b></li>
                      <li><span>Left the site</span><b>{{ pct(p.use.left) }}</b></li>
                    </ol>
                  </div>
                  <div>
                    <h3>{{ hourly ? 'Hour by hour' : 'Day by day' }}</h3>
                    <ol>
                      <li v-for="d in daysOf(p, data.labels).slice(0, 8)" :key="d.label"><span>{{ dayLong(d.label) }}</span><b>{{ count(d.views, 'view') }}</b></li>
                    </ol>
                  </div>
                </div>
                <RouterLink v-if="!p.path.includes('…')" class="sv2-pgt-open" :to="p.path">Open this page →</RouterLink>
              </td>
            </tr>
          </template>
        </tbody>
      </table>
      <button v-if="shown.length < sorted.length" type="button" class="sv2-more" @click="limit += STEP">Show more</button>
      <p v-else-if="data.count > data.pages.length" class="sv2-note">The {{ data.pages.length }} most viewed are listed. Search to find any other.</p>
      <p class="sv2-note">
        Used it is the share of views where the person did something the site records, like a search or a share. Time is the typical time before they moved on or used something. Came back is the share of
        visitors who opened the page on two days or more. A page needs {{ ENOUGH }} views before these show.
      </p>
    </template>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import SiteSelect from '@/components/SiteSelect.vue'
import '@/assets/css/shared-dashboard+planner+4more.css'
import { statsApi } from '@/api/stats'
import { describeEvent } from '@/utils/describeEvent'
import { count, dayLong, duration, fmt, isHour, rangeText } from '../stats/statsFormat'
import { useStatsLoad } from '../stats/useStatsLoad'
import { ENOUGH, SORTS, daysOf, enough, figuresOf, pageName, pct, sortPages } from './pagesModel'

// Every page's visits and what people did there, for the range picked at the top: the whole of it or one day.
const props = defineProps({ days: { type: Number, required: true }, round: { type: Number, default: 0 } })
const STEP = 15
const GROUPS = [
  { value: 'on', label: 'Alike pages together' },
  { value: 'off', label: 'Every address' },
]
const day = ref('')
const q = ref('')
const sort = ref('views')
const group = ref('on')
const open = ref('')
const limit = ref(STEP)

const { data, error, load } = useStatsLoad((days, options) => statsApi.pages(days, options), 'Could not load the pages.')
const fetch = () => {
  limit.value = STEP
  open.value = ''
  load(props.days, { day: day.value, q: q.value.trim(), group: group.value === 'on' })
}
// A new range has its own days, so the one picked is let go (which asks again by itself).
watch(
  () => [props.days, props.round],
  (now, before) => (day.value && before && now[0] !== before[0] ? (day.value = '') : fetch()),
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
const dayOptions = computed(() => [
  { value: '', label: hourly.value ? 'All 24 hours' : `All ${props.days} days` },
  ...(data.value?.labels || []).filter((l) => isHour(l) === hourly.value).reverse().map((l) => ({ value: l, label: dayLong(l) })),
])
const sorted = computed(() => sortPages(data.value?.pages || [], sort.value))
const shown = computed(() => sorted.value.slice(0, limit.value))
const topViews = computed(() => Math.max(1, ...(data.value?.pages || []).map((p) => p.views)))
const barHeight = (n, p) => (n ? `${Math.max(12, (n / Math.max(...p.daily, 1)) * 100)}%` : '2px')
</script>
