<template>
  <!-- What it costs to buy instead, with its price over time: the same chart as the item's Grand Exchange page -->
  <div class="gxd-chart ip-chart" :class="{ 'is-loading': loading }">
    <div class="gx-chart-head">
      <p class="ip-price"><b>{{ gpText(price) }} gp</b> on the Grand Exchange now</p>
      <div class="gx-seg gx-seg-sm" role="group" aria-label="Range">
        <button v-for="r in ranges" :key="r.key" type="button" :class="{ on: range === r.key }" :aria-pressed="range === r.key" @click="range = r.key">{{ r.label }}</button>
      </div>
    </div>
    <p v-if="error" class="empty-hint">{{ error }}</p>
    <div v-else-if="!history" class="gx-chart-sk sk" aria-busy="true" aria-label="Loading the chart" />
    <PriceLineChart v-else :points="history.points" :height="200" :show-time="range === '1d' || range === '1w'" :aria-label="`${name} price over the ${rangeLabel}`" />
  </div>
</template>

<script setup>
import '@/assets/css/shared-item+planner+4more.css'
import '@/assets/css/item.css'
import '@/assets/css/item-tools.css'
import { computed, ref, watch } from 'vue'
import PriceLineChart from '@/components/PriceLineChart.vue'
import { geApi } from '@/api/ge'
import { ApiError } from '@/api/client'
import { gpText } from '@/utils/geFormat'

const props = defineProps({
  // The item's address on the price pages.
  slug: { type: String, required: true },
  name: { type: String, required: true },
  price: { type: Number, required: true },
})

const ranges = [
  { key: '1d', label: '1D', long: 'day' },
  { key: '1w', label: '1W', long: 'week' },
  { key: '1m', label: '1M', long: 'month' },
  { key: '3m', label: '3M', long: '3 months' },
  { key: '1y', label: '1Y', long: 'year' },
]
const range = ref('1m')
const rangeLabel = computed(() => ranges.find((r) => r.key === range.value)?.long || '')
const history = ref(null)
const error = ref('')
const loading = ref(false)
let ticket = 0

watch(
  [() => props.slug, range],
  async ([slug], [was] = []) => {
    const mine = ++ticket
    error.value = ''
    // Another item's line goes at once; a new range keeps the old one (faded) until it arrives, so the page does not jump.
    if (slug !== was) history.value = null
    loading.value = true
    try {
      const res = await geApi.history(slug, range.value)
      if (mine === ticket) history.value = res
    } catch (err) {
      if (mine === ticket) error.value = err instanceof ApiError && err.status === 503 ? 'The price history is not available right now.' : 'Could not load the price history.'
    } finally {
      if (mine === ticket) loading.value = false
    }
  },
  { immediate: true },
)
</script>
