<template>
  <section class="st-card pgf" aria-labelledby="pgf-title">
    <div class="st-card-head"><h2 id="pgf-title" class="sec-title">After a page</h2><span class="st-hint">Pick a page and see where people went next</span></div>

    <label class="pgf-pick">
      <span>Page</span>
      <select v-model="page" aria-label="Page to look at">
        <option value="">Choose a page…</option>
        <option v-for="p in pages" :key="p.page" :value="p.page">{{ p.page }} ({{ fmt(p.views) }} {{ p.views === 1 ? 'view' : 'views' }})</option>
      </select>
    </label>

    <p v-if="error" class="st-empty">{{ error }}</p>
    <p v-else-if="!page" class="st-note">Every player profile counts as <code>/player/:username</code>, every plan as <code>/plan/:slug</code>, and so on, so the numbers add up per page, not per address.</p>
    <p v-else-if="!data" class="st-empty">Loading…</p>
    <template v-else>
      <!-- The pages followed so far: each can be taken back -->
      <ol class="pgf-trail" aria-label="Pages followed">
        <li v-for="(p, i) in data.chain" :key="`${i}:${p}`">
          <span class="pgf-step">{{ p }}</span>
          <button v-if="i === data.chain.length - 1 && i > 0" type="button" class="pgf-back" :aria-label="`Stop following after ${data.chain[i - 1]}`" @click="back">×</button>
        </li>
      </ol>

      <p v-if="!data.visits" class="st-empty">No visits to {{ chainText }} in this range.</p>
      <template v-else>
        <p class="pgf-facts"><b>{{ fmt(data.visits) }} {{ data.visits === 1 ? 'visit' : 'visits' }}</b> by {{ peopleCount(data.people) }}. After {{ data.chain.length > 1 ? 'that' : 'it' }}:</p>
        <ul class="pgf-rows">
          <li v-for="r in rows" :key="r.page" :class="{ 'is-left': r.left, 'is-other': r.other }">
            <component :is="r.canFollow ? 'button' : 'div'" class="pgf-row" :type="r.canFollow ? 'button' : null" :title="r.canFollow ? `See where people went after ${r.page}` : null" @click="r.canFollow && follow(r.page)">
              <span class="pgf-name">{{ r.label }}</span>
              <span class="pgf-bar" aria-hidden="true"><i :style="{ width: `${Math.max(r.pct || 0, 1.5)}%` }" /></span>
              <b class="pgf-num">{{ fmt(r.visits) }}</b>
              <small class="pgf-pct">{{ pctText(r.pct) }}</small>
              <em class="pgf-time">{{ r.medianLabel ? `typ. ${r.medianLabel}` : '' }}</em>
            </component>
          </li>
        </ul>
        <p class="st-note">
          A visit is one time someone opened {{ chainText }}. The next page counts if it was opened within half an hour, otherwise they are counted as having left. Reloading a page is not counted as going anywhere.
          Choose a page in the list to follow it a step further.
        </p>
      </template>
      <p v-if="data.capped" class="st-note">Only the first 400,000 events are read, so the oldest people may be missing.</p>
    </template>
  </section>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { statsApi } from '@/api/stats'
import { fmt, peopleCount } from './statsFormat'
import { useStatsLoad } from './useStatsLoad'

const props = defineProps({
  days: { type: Number, default: 0 },
  segment: { type: String, default: 'all' },
})

const LEFT = '(left the site)'
const OTHER = '(other pages)'
const page = ref('')
const then = ref([])
const load = useStatsLoad((days, segment, p, t) => statsApi.pageFlow(days, segment, p, t), 'Could not load where people went.')
const data = load.data
const error = load.error
// The pages to pick from come with every answer, so they stay on the list while one page is followed.
const pages = ref([])

// Choosing another page starts again from it; a new range or group keeps the chosen page and the pages followed.
watch(page, () => {
  then.value = []
})
watch(
  [() => props.days, () => props.segment, page, then],
  () => load.load(props.days, props.segment, page.value, then.value),
  { immediate: true, deep: true },
)
watch(data, (d) => {
  if (d?.pages?.length) pages.value = d.pages
})

const chainText = computed(() => (data.value?.chain || []).join(' → '))
const pctText = (p) => (p == null ? '-' : `${Number.isInteger(p) ? p : p.toFixed(1)}%`)
const rows = computed(() => {
  const d = data.value
  if (!d) return []
  const list = d.next.map((r) => ({
    ...r,
    label: r.page === OTHER ? `Other pages (${r.rolled})` : r.page,
    other: r.page === OTHER,
    canFollow: r.page !== OTHER && d.chain.length < 5,
  }))
  if (d.left) list.push({ ...d.left, label: 'Left the site', left: true, canFollow: false })
  return list
})

const follow = (p) => {
  then.value = [...then.value, p]
}
const back = () => {
  then.value = then.value.slice(0, -1)
}
</script>
