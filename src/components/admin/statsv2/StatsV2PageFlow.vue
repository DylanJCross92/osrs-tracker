<template>
  <section class="sv2-sec" aria-labelledby="sv2-flow-h">
    <div class="sv2-sec-head">
      <h2 id="sv2-flow-h" class="sv2-h">Where people go next</h2>
      <span>Pick a page, then follow it a step further</span>
    </div>

    <div class="sv2-vis-tools">
      <SiteSelect v-model="page" :options="pageOptions" aria-label="Page to look at" align="left" />
    </div>

    <p v-if="error" class="sv2-empty" role="alert">{{ error }}</p>
    <p v-else-if="!page && !pages.length && data" class="sv2-empty">No page views recorded yet.</p>
    <p v-else-if="!page" class="sv2-note sv2-flow-first">Every player profile counts as <code>/player/:username</code>, every plan as <code>/plan/:slug</code>, and so on, so the numbers add up per page, not per address.</p>
    <div v-else-if="!data" class="sv2-rank is-sk" aria-busy="true" aria-label="Loading"><span v-for="i in 5" :key="i" class="sv2-sk-line" /></div>
    <template v-else>
      <ol v-if="data.chain.length > 1" class="sv2-flow-trail" aria-label="Pages followed">
        <li v-for="(p, i) in data.chain" :key="`${i}:${p}`">
          <span>{{ p }}</span>
          <button v-if="i === data.chain.length - 1 && i > 0" type="button" :aria-label="`Stop following after ${data.chain[i - 1]}`" @click="back">×</button>
        </li>
      </ol>
      <p v-if="!data.visits" class="sv2-empty">No visits to {{ chainText }} in this time.</p>
      <template v-else>
        <p class="sv2-lede"><b>{{ fmt(data.visits) }}</b> {{ data.visits === 1 ? 'visit' : 'visits' }} by {{ peopleCount(data.people) }}. After {{ data.chain.length > 1 ? 'that' : 'it' }}:</p>
        <ul class="sv2-rank sv2-flow-rows">
          <li v-for="r in rows" :key="r.page" :class="{ 'is-left': r.left }">
            <component :is="r.canFollow ? 'button' : 'span'" class="sv2-rank-name sv2-flow-name" :type="r.canFollow ? 'button' : null" @click="r.canFollow && follow(r.page)">{{ r.label }}</component>
            <i class="sv2-bar-track" aria-hidden="true"><u :style="{ width: `${Math.max(r.pct || 0, 1.5)}%` }" /></i>
            <b>{{ fmt(r.visits) }}</b><small>{{ pctText(r.pct) }}</small>
          </li>
        </ul>
        <p class="sv2-note">The next page counts if it was opened within half an hour, otherwise the person is counted as having left. Choose a page in the list to follow it a step further.</p>
      </template>
    </template>
  </section>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import SiteSelect from '@/components/SiteSelect.vue'
import { statsApi } from '@/api/stats'
import { fmt, peopleCount } from '../stats/statsFormat'
import { useStatsLoad } from '../stats/useStatsLoad'
import { pctText } from './funnelModel'

// Where people went after one page, and after that, for the same people the funnels above look at.
const props = defineProps({ days: { type: Number, default: 0 }, segment: { type: String, default: 'all' } })
const LEFT = '(left the site)'
const OTHER = '(other pages)'
const page = ref('')
const then = ref([])
const { data, error, load } = useStatsLoad((days, segment, p, t) => statsApi.pageFlow(days, segment, p, t), 'Could not load where people went.')
// The pages to pick from come with every answer, so they stay on the list while one page is followed.
const pages = ref([])

watch(page, () => (then.value = []))
watch([() => props.days, () => props.segment, page, then], () => load(props.days, props.segment, page.value, then.value), { immediate: true, deep: true })
watch(data, (d) => {
  if (d?.pages?.length) pages.value = d.pages
})

const pageOptions = computed(() => [
  { value: '', label: 'Choose a page…' },
  ...pages.value.map((p) => ({ value: p.page, label: p.page, hint: fmt(p.views) })),
])
const chainText = computed(() => (data.value?.chain || []).join(' → '))
const rows = computed(() => {
  const d = data.value
  if (!d) return []
  const list = d.next.map((r) => ({
    ...r,
    label: r.page === OTHER ? `Other pages (${r.rolled})` : r.page,
    canFollow: r.page !== OTHER && r.page !== LEFT && d.chain.length < 5,
  }))
  if (d.left) list.push({ ...d.left, label: 'Left the site', left: true, canFollow: false })
  return list
})
const follow = (p) => (then.value = [...then.value, p])
const back = () => (then.value = then.value.slice(0, -1))
</script>
