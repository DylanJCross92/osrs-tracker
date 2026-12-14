<template>
  <div class="gxi" :class="`is-${variant}`">
    <p v-if="notFound" class="card empty-hint">No item with that address. <RouterLink :to="{ name: 'items' }">Browse all items</RouterLink>.</p>
    <p v-else-if="error" class="card empty-hint">{{ error }}</p>
    <PageSkeleton v-else-if="!item" kind="items" />
    <template v-else>
      <header class="gxp">
        <span class="gxp-icon"><img :src="itemImage(item.icon, item.name)" alt="" width="56" height="56" @error="hideImage" /></span>
        <div class="gxp-name">
          <component :is="variant === 'page' ? 'h1' : 'h2'" class="gxp-h">{{ item.name }}<span v-if="variant === 'page'" class="gxp-sub"> – OSRS Grand Exchange</span></component>
          <p class="gxp-meta">
            <span v-if="kindLabel">{{ kindLabel }}</span>
            <span v-if="kindLabel" aria-hidden="true">·</span>
            <span class="gxp-mem" :class="{ on: item.members }">{{ item.members ? 'Members' : 'Free to play' }}</span>
          </p>
          <p v-if="item.examine" class="gxp-examine">{{ item.examine }}</p>
        </div>
        <div class="gxp-actions">
          <WatchButton :slug="slug" :name="item.name" :source="variant" />
          <button v-if="variant === 'page' && hasAlert" type="button" class="gxp-btn" @click="openTool('alert')">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8a6 6 0 0112 0c0 7 3 8.5 3 8.5H3S6 15 6 8" /><path d="M10.3 20a1.9 1.9 0 003.4 0" /></svg>
            Set price alert
          </button>
          <details v-if="variant === 'page'" class="gxp-menu">
            <summary aria-label="More">⋮</summary>
            <div class="gxp-menu-body">
              <a :href="wikiUrl" target="_blank" rel="noopener">OSRS Wiki page</a>
              <button type="button" @click="copyLink">Copy link</button>
            </div>
          </details>
        </div>
      </header>

      <p v-if="item.price == null" class="gx-stale" role="status">There are no recent trades for this item, so it has no price right now. It may be rarely traded.</p>

      <div class="gxd">
        <section class="gxd-card gxd-price" aria-label="Price">
          <div class="gxd-top">
            <div>
              <p class="gxd-k">Current GE price</p>
              <div class="gxd-now"><b>{{ gpText(item.price) }}<small> gp</small></b></div>
              <ul v-if="trend.length" class="gxd-moves" aria-label="Price change">
                <li v-for="c in trend" :key="c.label" :class="c.tone" :title="c.tip">
                  <span>{{ c.short === '1d' ? 'Today' : c.short === '7d' ? 'Week' : 'Month' }}</span>
                  <b>{{ c.value > 0 ? '↑' : c.value < 0 ? '↓' : '' }} {{ pctText(c.value) }}</b>
                </li>
              </ul>
            </div>
            <p class="gxd-live" :class="{ stale: item.stale }">
              <span class="gxd-livetag"><span class="gxd-dot" aria-hidden="true" />{{ item.stale ? 'Prices a little behind' : 'Live market data' }}</span>
              <small v-if="item.updatedAt">Updated {{ ago(item.updatedAt) }}</small>
            </p>
          </div>
          <dl class="gxd-tiles">
            <div title="What you pay to buy right away"><dt>Instant buy</dt><dd>{{ gpText(item.high) }} <small v-if="item.high != null">gp</small></dd></div>
            <div title="What you get selling right away"><dt>Instant sell</dt><dd>{{ gpText(item.low) }} <small v-if="item.low != null">gp</small></dd></div>
            <div :title="item.flip ? `${item.flip.roi}% of the sell price, after the 2% Grand Exchange tax` : 'Needs both prices'"><dt>Flip margin</dt><dd :class="changeClass(item.flip?.margin)">{{ item.flip ? signedGp(item.flip.margin) : '-' }} <small v-if="item.flip">gp</small></dd></div>
            <div title="How many you can buy every 4 hours"><dt>Buy limit</dt><dd>{{ item.limit ? item.limit.toLocaleString('en-US') : '-' }}</dd></div>
          </dl>
          <div class="gxd-chart" :class="{ 'is-loading': historyLoading }">
            <div class="gx-chart-head">
              <h2 class="gxd-h">Price history</h2>
              <div class="gx-seg gx-seg-sm" role="group" aria-label="Range">
                <button v-for="r in ranges" :key="r.key" type="button" :class="{ on: range === r.key }" :aria-pressed="range === r.key" @click="range = r.key">{{ r.label }}</button>
              </div>
            </div>
            <p v-if="historyError" class="empty-hint">{{ historyError }}</p>
            <div v-else-if="!history" class="gx-chart-sk sk" aria-busy="true" aria-label="Loading the chart" />
            <PriceLineChart v-else :points="history.points" :height="200" :show-time="range === '1d' || range === '1w'" :aria-label="`${item.name} price over the ${rangeLabel}`" />
            <p v-if="verdict" class="gxn-verdict" :class="verdict.tone">{{ verdict.text }}</p>
          </div>
        </section>

        <aside class="gxd-card gxd-side" aria-label="Item details">
          <h2 class="gxd-h">Item details</h2>
          <dl class="gxd-rows">
            <div><dt>Buy limit</dt><dd>{{ item.limit ? item.limit.toLocaleString('en-US') : '-' }}</dd></div>
            <div><dt>Members item</dt><dd>{{ item.members ? 'Yes' : 'No' }}</dd></div>
            <div><dt>GE trade volume (24h)</dt><dd>{{ item.volume ? item.volume.toLocaleString('en-US') : '-' }}</dd></div>
            <div v-if="item.highAlch" title="The coins High Level Alchemy turns it into"><dt>High alch</dt><dd>{{ gpText(item.highAlch) }} gp</dd></div>
            <div v-if="usedSkills.length"><dt>Used in</dt><dd>{{ usedSkills.join(', ') }}</dd></div>
            <div v-if="variant === 'page' && facts.has"><dt>Item sources</dt><dd><button type="button" class="btn-text" @click="openTool('uses')">View →</button></dd></div>
          </dl>
          <template v-if="insights.length">
            <h3 class="gxd-h gxd-h2">Market summary ({{ ranges.find((r) => r.key === range)?.label }})</h3>
            <dl class="gxd-rows">
              <div v-for="i in insights" :key="i.label" :title="i.tip"><dt>{{ i.name }}</dt><dd :class="i.tone === 'up' ? 'planner-gain' : i.tone === 'down' ? 'planner-cost' : ''">{{ i.value }}</dd></div>
              <div v-if="item.volume"><dt>Daily volume</dt><dd>{{ item.volume.toLocaleString('en-US') }}</dd></div>
            </dl>
          </template>
        </aside>
      </div>

      <template v-if="variant === 'page'">
        <ItemTools v-model:active="tool" :item="item" :facts="facts" :show-alch="showAlch" />
        <!-- The same questions and answers the server writes into the page -->
        <section v-if="item.faq?.length" class="gxr gxfaq" aria-labelledby="gxfaq-h">
          <h2 id="gxfaq-h" class="gxr-h">Common questions</h2>
          <div v-for="f in item.faq" :key="f.q" class="gxfaq-item">
            <h3>{{ f.q }}</h3>
            <p>{{ f.a }}</p>
          </div>
        </section>
        <ItemRelated :item="item" :names="facts.related.length ? facts.related : item.similar || []" :title="facts.related.length ? 'Related items' : 'Similar items'" />
      </template>
      <section v-else-if="methods.length" class="gxi-sec gxu">
        <h2 class="sec-title">Used in training</h2>
        <ul class="gx-method-list">
          <li v-for="m in methods" :key="m.id"><RouterLink :to="m.path" class="gxh-chip">{{ m.name }} <small>{{ m.skill }}</small></RouterLink></li>
        </ul>
      </section>

      <p class="st-note gx-note">Prices from the <a href="https://oldschool.runescape.wiki/w/RuneScape:Real-time_Prices" target="_blank" rel="noopener">OSRS Wiki real-time prices</a>. A fan project, not affiliated with Jagex.</p>
    </template>
  </div>
</template>

<script setup>
import '@/assets/css/shared-item+planner+4more.css'
import '@/assets/css/item.css'
import '@/assets/css/item-tools.css'
import WatchButton from '@/components/WatchButton.vue'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import PageSkeleton from '@/components/PageSkeleton.vue'
import PriceLineChart from '@/components/PriceLineChart.vue'
import { geApi } from '@/api/ge'
import { ApiError } from '@/api/client'
import { track } from '@/utils/analytics'
import { ago } from '@/components/admin/stats/statsFormat'
import { changeClass, gpAxis, gpText, itemImage, pctText, signedGp } from '@/utils/geFormat'
import { MIN_PRICE } from '@/utils/geTrending'
import { summarizeHistory } from '@/utils/geSummary'
import { methodsUsingItem } from '@/utils/itemMethods'
import { itemFacts } from '@/data/itemUses'
import ItemTools from '@/components/items/ItemTools.vue'
import ItemRelated from '@/components/items/ItemRelated.vue'

// One item's details: its price, the numbers around it and its price history. The item page and the popup over the planner both show this.
const props = defineProps({
  slug: { type: String, required: true },
  // page: the item's own page; modal: the popup, where the item's name is not the page heading.
  variant: { type: String, default: 'page' },
})
const emit = defineEmits(['loaded'])
const ranges = [
  { key: '1d', label: '1D', long: 'day' },
  { key: '1w', label: '1W', long: 'week' },
  { key: '1m', label: '1M', long: 'month' },
  { key: '3m', label: '3M', long: '3 months' },
  { key: '1y', label: '1Y', long: 'year' },
]
const range = ref('1m')
const rangeLabel = computed(() => ranges.find((r) => r.key === range.value)?.long || '')

const item = ref(null)
const notFound = ref(false)
const error = ref('')
const history = ref(null)
const historyError = ref('')
const historyLoading = ref(false)
// A move from 1 gp to 2 gp reads as "up 100%", so the note about where the price sits against its average only shows for items that cost something.
const pricey = computed(() => (item.value?.price ?? 0) >= MIN_PRICE)
const tone = (v) => (v > 0 ? 'up' : v < 0 ? 'down' : 'flat')
// Alchemy is only worth a card when it makes money or is close to it.
const showAlch = computed(() => {
  const i = item.value
  if (!i || i.highAlch == null || i.price == null) return false
  return i.alchProfit != null ? i.alchProfit > -25 : i.highAlch >= i.price * 0.7
})
const trend = computed(() => {
  const i = item.value
  if (!i) return []
  return [
    { label: 'Yesterday', short: '1d', value: i.change1, tip: 'Against the average price yesterday' },
    { label: '7 days', short: '7d', value: i.change7, tip: 'Against the average price 7 days ago' },
    { label: '30 days', short: '30d', value: i.change30, tip: 'Against the average price 30 days ago' },
  ]
    .filter((c) => c.value != null)
    .map((c) => ({ ...c, tone: tone(c.value) }))
})
// The range's lowest, highest and average price, and where the price is now against that average.
const summary = computed(() => (history.value?.points ? summarizeHistory(history.value.points, item.value?.price) : null))
// The numbers under "Market insights": the range's low, high, average and change.
const kindLabel = computed(() => category.value?.label || (usedSkills.value[0] ? `${usedSkills.value[0]} item` : ''))
const usedSkills = computed(() => [...new Set([...facts.value.training.map((t) => t.skill), ...facts.value.makes.map((m) => m.method.skill), ...facts.value.usedIn.map((m) => m.method.skill)])])
const hasAlert = computed(() => !!item.value && item.value.high != null && item.value.low != null)
const wikiUrl = computed(() => `https://oldschool.runescape.wiki/w/${encodeURIComponent((item.value?.name || '').replace(/ /g, '_'))}`)
function copyLink() {
  navigator.clipboard?.writeText(window.location.href.split('#')[0]).catch(() => {})
}
// The tool under the price (training, flip, uses...) and a way for the short list of uses to open one.
const tool = ref('')
function openTool(id) {
  tool.value = id
  nextTick(() => document.getElementById('gxo')?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
}

const insights = computed(() => {
  const out = []
  const sm = summary.value
  if (sm) {
    out.push({ label: 'low', name: 'Low', value: `${gpText(sm.low)} gp`, tip: `The lowest price in the last ${rangeLabel.value}` })
    out.push({ label: 'high', name: 'High', value: `${gpText(sm.high)} gp`, tip: `The highest price in the last ${rangeLabel.value}` })
    out.push({ label: 'average', name: 'Average price', value: `${gpText(sm.avg)} gp`, tip: `The average price over the last ${rangeLabel.value}` })
    if (sm.change != null) out.push({ label: 'change', name: 'Change', value: pctText(sm.change), tone: tone(sm.change), tip: `From the first price to the last over the ${rangeLabel.value}` })
  }
  return out
})
const verdict = computed(() => {
  const v = summary.value?.vsAvg
  if (v == null || !pricey.value || Math.abs(v) < 3) return null
  return { tone: v < 0 ? 'good' : 'bad', text: `${Math.abs(v)}% ${v < 0 ? 'below' : 'above'} its ${rangeLabel.value} average right now` }
})
const methods = computed(() => (item.value ? methodsUsingItem(item.value.name) : []))
// What the site's data says about the item beyond its price (data/itemUses.js); empty for an item it knows nothing about.
const facts = computed(() => itemFacts(item.value?.name || ''))
const category = computed(() => facts.value.category)
let itemTicket = 0
let historyTicket = 0

async function loadItem() {
  const mine = ++itemTicket
  const slug = props.slug
  item.value = null
  history.value = null
  notFound.value = false
  error.value = ''
  try {
    const res = await geApi.item(slug)
    if (mine !== itemTicket) return
    item.value = res
    emit('loaded', { ...res, facts: itemFacts(res.name) })
    track('item_view', { has_methods: methodsUsingItem(res.name).length > 0, via: props.variant, item_id: res.id, category: itemFacts(res.name).category?.id || '' })
    loadHistory()
  } catch (err) {
    if (mine !== itemTicket) return
    if (err instanceof ApiError && err.status === 404) notFound.value = true
    else error.value = 'Could not load this item. Try again in a minute.'
  }
}

async function loadHistory() {
  if (!item.value) return
  const mine = ++historyTicket
  historyError.value = ''
  // The chart on screen stays (a little faded) until the new range arrives, so switching ranges never collapses and regrows the card.
  historyLoading.value = true
  try {
    const res = await geApi.history(item.value.slug, range.value)
    if (mine === historyTicket) history.value = res
  } catch (err) {
    if (mine === historyTicket) historyError.value = err instanceof ApiError && err.status === 503 ? 'The price history is not available right now.' : 'Could not load the price history.'
  } finally {
    if (mine === historyTicket) historyLoading.value = false
  }
}

const hideImage = (e) => {
  e.target.style.visibility = 'hidden'
}

watch(() => props.slug, loadItem)
watch(range, () => {
  track('item_range', { range: range.value })
  loadHistory()
})

let refreshTimer = null
onMounted(() => {
  loadItem()
  refreshTimer = setInterval(() => item.value && geApi.item(item.value.slug).then((res) => (item.value = res)).catch(() => {}), 5 * 60_000)
})
onBeforeUnmount(() => clearInterval(refreshTimer))
</script>
