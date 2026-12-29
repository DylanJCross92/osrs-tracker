<template>
  <section class="sv2-sec sv2-usage" aria-labelledby="sv2-use-h">
    <div class="sv2-sec-head">
      <h2 id="sv2-use-h" class="sv2-h">What people use</h2>
      <span>Page views and actions in the last {{ rangeText(days) }}</span>
    </div>

    <!-- Tabs on the left; filter and download on the right. -->
    <div class="sv2-bar">
      <div class="sv2-tabs" role="group" aria-label="What to list">
        <button v-for="t in TABS" :key="t.key" type="button" :class="{ on: tab === t.key }" :aria-pressed="tab === t.key" @click="pickTab(t.key)">{{ t.label }}</button>
      </div>
      <div class="sv2-bar-tools">
        <label class="sv2-find">
          <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>
          <input v-model="query" type="search" placeholder="Filter" aria-label="Filter the list" />
        </label>
        <CopyButton class="sv2-export" :action="download" done-label="Saved" :disabled="!rows.length">Download CSV</CopyButton>
      </div>
    </div>

    <p v-if="error" class="sv2-empty">{{ error }}</p>
    <div v-else-if="!ready" class="sv2-table is-sk" aria-busy="true" aria-label="Loading"><span v-for="i in 6" :key="i" class="sv2-sk-line" /></div>
    <p v-else-if="!rows.length" class="sv2-empty">{{ query ? 'Nothing matches that.' : 'Nothing recorded in this time yet.' }}</p>
    <template v-else>
      <table class="sv2-table">
        <thead>
          <tr>
            <th scope="col"><button type="button" :class="{ on: by === 'name' }" @click="by = 'name'">Name</button></th>
            <th scope="col" class="sv2-col-area">{{ tab === 'actions' ? 'Part of the site' : 'Kind' }}</th>
            <th scope="col" class="is-num"><button type="button" :class="{ on: by === 'total' }" @click="by = 'total'">{{ tab === 'actions' ? 'Times' : 'Views' }}<span v-if="by === 'total'" aria-hidden="true"> ↓</span></button></th>
            <th scope="col" class="sv2-col-share">Share</th>
            <th scope="col" class="sv2-col-trend">Trend</th>
            <th scope="col" class="is-num"><button type="button" :class="{ on: by === 'change' }" :title="`Compared with the ${halfText} before`" @click="by = 'change'">Change<span v-if="by === 'change'" aria-hidden="true"> ↓</span></button></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in shown" :key="r.name">
            <th scope="row">{{ r.name }}</th>
            <td class="sv2-col-area">{{ r.area }}</td>
            <td class="is-num">{{ fmt(r.total) }}</td>
            <td class="sv2-col-share"><span class="sv2-meter"><i aria-hidden="true"><u :style="{ width: `${Math.max(2, Math.round((r.share / top) * 100))}%` }" /></i><b>{{ pct(r.share) }}</b></span></td>
            <td class="sv2-col-trend"><StatSpark :values="r.daily" /></td>
            <td class="is-num"><span class="sv2-delta" :class="`is-${r.change.dir}`">{{ trendLabel(r.change) || '–' }}</span></td>
          </tr>
        </tbody>
      </table>
      <div class="sv2-foot">
        <p>Showing <b>{{ shown.length }}</b> of {{ fmt(rows.length) }}</p>
        <button v-if="rows.length > PAGE" type="button" class="sv2-more" @click="all = !all">{{ all ? 'Show fewer' : 'Show all' }}</button>
      </div>
    </template>
  </section>
</template>

<script setup>
import { computed, ref } from 'vue'
import CopyButton from '@/components/CopyButton.vue'
import StatSpark from '../stats/StatSpark.vue'
import { trendLabel } from '../stats/overviewData'
import { fmt, rangeText } from '../stats/statsFormat'
import { downloadText } from './download'
import { rowsToCsv, sortedRows, usageRows } from './usageRows'

const props = defineProps({
  days: { type: Number, required: true },
  features: { type: Array, default: null },
  events: { type: Array, default: null },
  error: { type: String, default: '' },
})

const PAGE = 8
const TABS = [
  { key: 'parts', label: 'Parts of the site' },
  { key: 'actions', label: 'Actions' },
]
const tab = ref('parts')
const query = ref('')
const by = ref('total')
const all = ref(false)
function pickTab(key) {
  tab.value = key
  all.value = false
}

const ready = computed(() => (tab.value === 'actions' ? !!props.events : !!props.features))
const rows = computed(() => (ready.value ? sortedRows(usageRows(tab.value, props.features, props.events), { by: by.value, query: query.value }) : []))
const shown = computed(() => (all.value ? rows.value : rows.value.slice(0, PAGE)))
const top = computed(() => Math.max(1, ...rows.value.map((r) => r.share)))
const pct = (n) => (n > 0 && n < 1 ? '<1%' : `${Math.round(n)}%`)
const halfText = computed(() => (props.days === 1 ? '12 hours' : `${Math.floor(props.days / 2)} days`))

// The list as it is shown (filtered and ordered), saved as a spreadsheet file.
async function download() {
  downloadText(`tickgains-${tab.value}-${props.days}d.csv`, rowsToCsv(rows.value), 'text/csv')
  return true
}
</script>
