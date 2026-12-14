<template>
  <div class="sx-head">
    <h2 id="sx-visitors-title">Visitors</h2>
    <div class="st-range" role="group" aria-label="Whose visits">
      <button v-for="r in RANGES" :key="r.days" type="button" class="st-range-btn" :class="{ on: days === r.days }" :aria-pressed="days === r.days" @click="days = r.days">{{ r.label }}</button>
    </div>
  </div>
  <div class="sx-tools">
    <input v-model.trim="search" class="st-search" type="search" maxlength="80" placeholder="Name, page or action" aria-label="Search visitors by name or by what they did" />
    <div class="sx-chips" role="group" aria-label="Show">
      <button v-for="f in FILTERS" :key="f.key" type="button" class="st-range-btn" :class="{ on: filter === f.key }" :aria-pressed="filter === f.key" @click="filter = f.key">{{ f.label }}</button>
    </div>
  </div>

  <p v-if="error" class="cl-banner is-error" role="alert">{{ error }}</p>
  <p v-else-if="!data" class="st-empty">Loading…</p>
  <template v-else>
    <p class="sx-note" role="status">{{ status }}</p>
    <ul class="sx-list">
      <li v-for="v in shown.slice(0, limit)" :key="v.key" class="sx-visitor">
        <button type="button" class="sx-row" :aria-expanded="open === v.key" @click="toggle(v.key)">
          <span class="sx-who">
            <b>{{ v.label }}</b>
            <em class="sx-tag" :class="{ 'is-back': v.returning }">{{ v.returning ? `Returning · ${v.daysEver} days` : 'New' }}</em>
            <em v-if="v.kind === 'account'" class="sx-tag">Signed in</em>
          </span>
          <span class="sx-when">{{ ago(v.last) }}<small v-if="from(v)">{{ from(v) }}</small></span>
          <span v-if="v.did.length" class="sx-did">
            <span v-for="d in v.did" :key="d.key"><b>{{ d.label }}<template v-if="d.n > 1"> ×{{ fmt(d.n) }}</template></b><template v-if="d.about.length">: {{ d.about.join(', ') }}</template></span>
          </span>
          <span class="sx-saw">{{ looked(v) }}</span>
          <span v-if="v.match" class="sx-match">Matched: {{ stepText(v.match) }}<template v-if="v.hits > 1"> · {{ fmt(v.hits) }} steps</template></span>
        </button>
        <div v-if="open === v.key" class="sx-journey">
          <p v-if="journeyError" class="cl-banner is-error" role="alert">{{ journeyError }}</p>
          <p v-else-if="!journey || journey.key !== v.key" class="st-empty">Loading…</p>
          <template v-else>
            <p v-if="v.sub" class="sx-note">{{ v.sub }}</p>
            <VisitorTimeline :key="v.key" :sessions="journey.sessions" :words="words" />
            <RouterLink class="sx-link" :to="{ query: { tab: 'visitors', v: v.key } }">Open their full record</RouterLink>
          </template>
        </div>
      </li>
    </ul>
    <button v-if="shown.length > limit" type="button" class="btn-text sx-link" @click="limit += 20">Show more ({{ fmt(shown.length - limit) }} left)</button>
  </template>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { statsApi } from '@/api/stats'
import VisitorTimeline from '../VisitorTimeline.vue'
import { ago, areaLabel, count, fmt } from '../statsFormat'
import { useStatsLoad } from '../useStatsLoad'
import { describeEvent } from '@/utils/describeEvent'
import { searchWords } from '@/utils/eventSearch'

// Each visitor and what they have been doing, readable without opening anything; opening one shows every step.
const RANGES = [{ days: 1, label: 'Today' }, { days: 7, label: '7 days' }]
const FILTERS = [{ key: 'all', label: 'All' }, { key: 'returning', label: 'Returning' }, { key: 'new', label: 'New' }, { key: 'account', label: 'Signed in' }]
const FIRST = 8

const days = ref(1)
const filter = ref('all')
const search = ref('')
const limit = ref(FIRST)

const list = useStatsLoad((d) => statsApi.homeVisitors(d), 'Could not load the visitors.')
const { data, error } = list
watch(days, (d) => list.load(d), { immediate: true })

// Names are matched straight away; the server then finds who did something matching.
const found = ref(null)
const searching = ref(false)
const searchError = ref('')
const words = computed(() => (search.value.length >= 2 ? searchWords(search.value) : []))
let run = 0
let typing = null
watch([search, days], ([q, d]) => {
  clearTimeout(typing)
  const mine = ++run
  found.value = null
  searchError.value = ''
  searching.value = q.length >= 2
  if (q.length < 2) return
  typing = setTimeout(async () => {
    try {
      const res = await statsApi.homeVisitors(d, q)
      if (mine === run) found.value = res
    } catch {
      if (mine === run) searchError.value = 'Could not search what people did. Names and emails still match.'
    } finally {
      if (mine === run) searching.value = false
    }
  }, 350)
})
onBeforeUnmount(() => clearTimeout(typing))
watch([search, filter, days], () => (limit.value = FIRST))

const shown = computed(() => {
  const q = search.value.toLowerCase()
  let rows = data.value?.visitors || []
  if (q) {
    const did = new Map((found.value?.visitors || []).map((v) => [v.key, v]))
    const named = (v) => String(v.label).toLowerCase().includes(q) || String(v.sub || '').toLowerCase().includes(q)
    const listed = new Set(rows.map((v) => v.key))
    rows = [...rows.filter((v) => named(v) || did.has(v.key)).map((v) => did.get(v.key) || v), ...[...did.values()].filter((v) => !listed.has(v.key))]
    rows.sort((a, b) => new Date(b.last) - new Date(a.last))
  }
  const keep = { all: () => true, returning: (v) => v.returning, new: (v) => !v.returning, account: (v) => v.kind === 'account' }[filter.value]
  return rows.filter(keep)
})
const status = computed(() => {
  if (searching.value) return 'Searching what people did…'
  if (searchError.value) return searchError.value
  const when = days.value === 1 ? 'today' : 'in the last 7 days'
  if (!shown.value.length) return search.value || filter.value !== 'all' ? `Nobody matches ${when}.` : `Nobody has visited ${when} yet.`
  const more = !search.value && filter.value === 'all' && data.value.total > data.value.visitors.length ? ` The ${fmt(data.value.visitors.length)} most recent are listed.` : ''
  return `${count(shown.value.length, 'visitor')} ${search.value ? 'matching' : when}, most recent first.${more}`
})

const stepText = (step) => {
  const e = describeEvent(step.name, step.props)
  return `${e.text}${e.detail ? ` ${e.detail}` : ''}`
}
function looked(v) {
  if (!v.areas.length) return 'No page views in this time.'
  const parts = v.areas.slice(0, 5).map((a) => `${areaLabel(a.area)}${a.n > 1 ? ` ×${fmt(a.n)}` : ''}`)
  return `Looked at ${parts.join(' · ')}${v.areas.length > 5 ? ` and ${v.areas.length - 5} more` : ''}`
}
function from(v) {
  if (v.link) return `via a ${v.link.kind.toLowerCase()} link${v.link.item ? ` (${v.link.item})` : ''}`
  if (!v.source) return ''
  return v.source === 'Direct or app' ? 'came directly' : `from ${v.source === 'Other sites' && v.referrer ? v.referrer : v.source}`
}

const open = ref('')
const one = useStatsLoad((key) => statsApi.journey(key, 30), 'Could not load this visitor.')
const { data: journey, error: journeyError } = one
function toggle(key) {
  open.value = open.value === key ? '' : key
  if (open.value) one.load(key)
}
</script>
