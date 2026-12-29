<template>
  <StatsV2VisitorSummary :days="days" :round="round" />
  <section class="sv2-sec" aria-labelledby="sv2-vis-h">
    <div class="sv2-sec-head">
      <h2 id="sv2-vis-h" class="sv2-h">Who visited</h2>
      <span>{{ days === 1 ? 'Today' : 'The last 7 days' }}</span>
    </div>

    <div class="sv2-vis-tools">
      <input v-model.trim="search" class="sv2-search" type="search" maxlength="80" placeholder="Search a name, page or action" aria-label="Search visitors by name or by what they did" />
      <div class="sv2-vis-filters">
        <SiteSelect v-model="origin" :options="originOptions" aria-label="Where visitors came from" align="left" />
        <SiteSelect v-model="filter" :options="filterOptions" aria-label="Which visitors" />
        <SiteSelect v-model="sort" :options="SORTS" aria-label="Sort visitors" />
      </div>
    </div>

    <p v-if="error" class="sv2-empty" role="alert">{{ error }}</p>
    <div v-else-if="!data" class="sv2-vis is-sk" aria-busy="true" aria-label="Loading the visitors"><span v-for="i in 6" :key="i" class="sv2-sk-line" /></div>
    <template v-else>
      <p v-if="!shown.length" class="sv2-empty" role="status">{{ search || filter !== 'all' || origin !== 'all' ? 'Nobody matches.' : `Nobody has visited ${days === 1 ? 'today' : 'in the last 7 days'} yet.` }}</p>
      <div v-else class="sv2-vis" role="list" aria-label="Visitors">
        <button v-for="v in shown.slice(0, limit)" :key="v.key" type="button" class="sv2-vis-row" role="listitem" aria-haspopup="dialog" @click="show(v)">
          <span class="sv2-vis-top">
            <span class="sv2-vis-who">
              <b>{{ v.label }}</b>
              <em :class="{ 'is-back': v.returning }">{{ rows.get(v.key).tag }}</em>
              <em v-if="v.kind === 'account'">Signed in</em>
            </span>
            <span class="sv2-vis-when">{{ ago(v.last) }}</span>
          </span>
          <dl class="sv2-vis-facts">
            <div class="sv2-fact" :class="`is-${rows.get(v.key).originKey}`">
              <dt>Came from</dt>
              <dd>{{ rows.get(v.key).origin }}<small v-if="rows.get(v.key).detail">{{ rows.get(v.key).detail }}</small></dd>
            </div>
            <div class="sv2-fact">
              <dt>Most time on</dt>
              <dd>{{ rows.get(v.key).where }}<small v-if="rows.get(v.key).more">{{ rows.get(v.key).more }}</small></dd>
            </div>
            <div class="sv2-fact" :class="{ 'is-action': rows.get(v.key).isAction }">
              <dt>Latest</dt>
              <dd>{{ rows.get(v.key).latest }}</dd>
            </div>
            <div class="sv2-fact is-level" :class="{ 'is-lo': rows.get(v.key).meter < 3 }">
              <dt>{{ rows.get(v.key).level }} <i class="sv2-meter" aria-hidden="true"><u v-for="n in 4" :key="n" :class="{ on: n <= rows.get(v.key).meter }" /></i></dt>
              <dd>{{ rows.get(v.key).active }}</dd>
            </div>
          </dl>
          <span v-if="v.match" class="sv2-vis-match">Matched: {{ stepText(v.match) }}<template v-if="v.hits > 1"> · {{ fmt(v.hits) }} steps</template></span>
        </button>
      </div>
      <button v-if="shown.length > limit" type="button" class="sv2-more sv2-vis-more" @click="limit += 25">Show more ({{ fmt(shown.length - limit) }} left)</button>
      <p v-if="data.total > data.visitors.length && !search && filter === 'all' && origin === 'all'" class="sv2-note">The {{ fmt(data.visitors.length) }} most recent of {{ fmt(data.total) }} are listed.</p>
    </template>

    <p v-if="deleteError" class="sv2-empty" role="alert">{{ deleteError }}</p>
    <StatsV2VisitorPanel v-if="open" :visitor="open" :sessions="journey?.key === open.key ? journey.sessions : null" :error="journeyError" :words="words" @close="close" @remove="asking = true" />
    <ConfirmDelete :open="asking" title="Delete this visitor?" :name="open?.label || ''" :text="`and their ${fmt(open?.events || 0)} steps will be deleted for good. This cannot be undone.`" cancel-label="Keep visitor" confirm-label="Delete visitor" @cancel="asking = false" @confirm="removeVisitor" />
  </section>
</template>

<script setup>
// The site's own dropdown is styled in this shared sheet.
import '@/assets/css/shared-dashboard+planner+4more.css'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ApiError } from '@/api/client'
import ConfirmDelete from '@/components/ConfirmDelete.vue'
import { statsApi } from '@/api/stats'
import { ago, fmt } from '../stats/statsFormat'
import { stepText } from '../stats/home/visitorFacts'
import { useStatsLoad } from '../stats/useStatsLoad'
import { searchWords } from '@/utils/eventSearch'
import SiteSelect from '@/components/SiteSelect.vue'
import StatsV2VisitorPanel from './StatsV2VisitorPanel.vue'
import StatsV2VisitorSummary from './StatsV2VisitorSummary.vue'
import { FILTERS, ORIGINS, filterCounts, originCounts, originKey, sortVisitors, visitorRow } from './visitorRows'

// Everyone who visited, one line each, newest first: who they are, where they came from, where they stayed longest, what they did last and how
// busy they were. Opening one shows the rest in a panel. "24h" on the page is today; anything longer is the last 7 days (the most the list keeps).
const props = defineProps({ days: { type: Number, required: true }, round: { type: Number, default: 0 } })
const emit = defineEmits(['loaded'])
const FIRST = 15
const SORTS = [{ value: 'recent', label: 'Most recent' }, { value: 'active', label: 'Most active' }]
const span = computed(() => (props.days === 1 ? 1 : 7))

const filter = ref('all')
const origin = ref('all')
const sort = ref('recent')
const search = ref('')
const limit = ref(FIRST)

const list = useStatsLoad((d) => statsApi.homeVisitors(d), 'Could not load the visitors.')
const { data, error } = list
watch(() => [span.value, props.round], () => list.load(span.value), { immediate: true })
watch(data, (d) => d && emit('loaded', new Date()))

// Names match straight away; the server then finds who did something matching.
const found = ref(null)
const searching = ref(false)
const words = computed(() => (search.value.length >= 2 ? searchWords(search.value) : []))
let run = 0
let typing = null
watch([search, span], ([q, d]) => {
  clearTimeout(typing)
  const mine = ++run
  found.value = null
  searching.value = q.length >= 2
  if (q.length < 2) return
  typing = setTimeout(async () => {
    try {
      const res = await statsApi.homeVisitors(d, q)
      if (mine === run) found.value = res
    } catch {
      /* names still match */
    } finally {
      if (mine === run) searching.value = false
    }
  }, 350)
})
onBeforeUnmount(() => clearTimeout(typing))
watch([search, filter, origin, span, sort], () => (limit.value = FIRST))

const base = computed(() => {
  const q = search.value.toLowerCase()
  let all = data.value?.visitors || []
  if (q) {
    const did = new Map((found.value?.visitors || []).map((v) => [v.key, v]))
    const named = (v) => String(v.label).toLowerCase().includes(q) || String(v.sub || '').toLowerCase().includes(q)
    const listed = new Set(all.map((v) => v.key))
    all = [...all.filter((v) => named(v) || did.has(v.key)).map((v) => did.get(v.key) || v), ...[...did.values()].filter((v) => !listed.has(v.key))]
  }
  return all
})
// The kind of visitor (all, returning, new, signed in) and the kind of place they came from narrow the list together; each one's counts follow the other.
const byOrigin = computed(() => (origin.value === 'all' ? base.value : base.value.filter((v) => originKey(v) === origin.value)))
const counts = computed(() => filterCounts(byOrigin.value))
const byKind = computed(() => base.value.filter(FILTERS.find((f) => f.key === filter.value).keep))
const originRows = computed(() => {
  const n = originCounts(byKind.value)
  const total = byKind.value.length || 1
  return ORIGINS.map((o) => ({ ...o, n: n[o.key], pct: Math.round((n[o.key] / total) * 100) })).filter((o) => o.n > 0 || origin.value === o.key)
})
// The two dropdowns: the kind of place they came from (each with how many) and the kind of visitor.
const originOptions = computed(() => [{ value: 'all', label: 'All sources', hint: fmt(byKind.value.length) }, ...originRows.value.map((o) => ({ value: o.key, label: o.label, hint: fmt(o.n) }))])
const filterOptions = computed(() => FILTERS.map((f) => ({ value: f.key, label: f.key === 'all' ? 'All visitors' : f.label, hint: fmt(counts.value[f.key]) })))
const shown = computed(() => sortVisitors(byOrigin.value.filter(FILTERS.find((f) => f.key === filter.value).keep), sort.value))
const rows = computed(() => new Map(base.value.map((v) => [v.key, visitorRow(v)])))

// The visitor whose panel is open.
const open = ref(null)
const one = useStatsLoad((key) => statsApi.journey(key, 30), 'Could not load this visitor.')
const { data: journey, error: journeyError } = one
function show(visitor) {
  open.value = visitor
  one.load(visitor.key)
}
function close() {
  open.value = null
  if (route?.query?.v) router?.replace({ query: { ...route.query, v: undefined } })
}

// A link from another page (the Player plans and Users pages) opens one visitor: ?s=visitors&v=<key>. The list only reaches back a week, so a visitor who
// is not in it is shown from their own record (which goes back 30 days).
const route = useRoute()
const router = useRouter()
onMounted(async () => {
  const key = typeof route?.query?.v === 'string' ? route.query.v : ''
  if (!key) return
  one.load(key)
  await new Promise((resolve) => {
    const stop = watch([journey, journeyError], () => {
      if (journey.value?.key === key || journeyError.value) {
        stop()
        resolve()
      }
    })
  })
  const j = journey.value
  if (!j || j.key !== key) return
  const listed = (data.value?.visitors || []).find((v) => v.key === key)
  open.value = listed || { key, kind: j.kind, label: j.label, sub: j.sub, last: j.last, events: j.count, areas: [], did: [], partial: true }
})

// Deleting one browser visitor (their steps and the plans copied from their browser).
const asking = ref(false)
const deleteError = ref('')
async function removeVisitor() {
  asking.value = false
  deleteError.value = ''
  const key = open.value?.key
  try {
    await statsApi.deleteVisitor(key)
    close()
    list.load(span.value)
  } catch (err) {
    deleteError.value = err instanceof ApiError ? err.message : 'Could not delete this visitor. Try again.'
  }
}
</script>
