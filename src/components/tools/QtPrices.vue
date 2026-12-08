<template>
  <div class="qtp">
    <ItemSearch ref="search" :rows="rows" placeholder="Search an item" @pick="show" @submit="onSubmit" />
    <p v-if="loading" class="qt-hint" role="status">Loading prices…</p>
    <p v-else-if="error" class="qt-hint is-bad" role="alert">{{ error }} <button type="button" class="qt-text-btn" @click="reload">Try again</button></p>

    <section v-if="item" class="qt-sec">
      <header class="qt-sec-head"><h3>Price</h3></header>
      <div class="qt-item" role="status">
        <div class="qt-item-top">
          <img :src="itemImage(item.icon, item.name)" alt="" width="36" height="36" @error="hideImage" />
          <div>
            <b>{{ item.name }}</b>
            <small v-if="item.members">Members</small>
          </div>
        </div>
        <p class="qt-price"><b>{{ gpText(item.price) }}</b> gp <span class="qt-change" :class="changeClass(item.change7)">{{ pctText(item.change7) }} this week</span></p>
        <dl class="qt-facts">
          <div><dt>Buy</dt><dd>{{ gpText(item.high) }}</dd></div>
          <div><dt>Sell</dt><dd>{{ gpText(item.low) }}</dd></div>
          <div v-if="item.limit"><dt>Limit</dt><dd>{{ gpText(item.limit) }} / 4h</dd></div>
        </dl>
        <button type="button" class="qt-text-btn" @click="openItemModal(item.slug, 'quick_tools')">Charts and details</button>
      </div>
    </section>
    <p v-else-if="!loading && !error" class="qt-hint">Search an item to see its Grand Exchange price, how it moved this week and its buy limit.</p>

    <section v-if="recents.length" class="qt-sec">
      <header class="qt-sec-head"><h3>Looked up</h3></header>
      <ul class="qt-pick qt-recent">
        <li v-for="r in recents" :key="r.slug"><button type="button" @click="show(r)"><span>{{ r.name }}</span><b>{{ gpText(r.price) }}</b></button></li>
      </ul>
    </section>
    <RouterLink class="qt-more" :to="{ name: 'items' }">Open Grand Exchange prices &rarr;</RouterLink>
  </div>
</template>

<script setup>
import '@/assets/css/tools-qt-prices+items.css'
import '@/assets/css/tools-qt-prices.css'
import { computed, onMounted, ref } from 'vue'
import ItemSearch from '@/components/ItemSearch.vue'
import { geApi } from '@/api/ge'
import { openItemModal } from '@/composables/useItemModal'
import { changeClass, gpText, itemImage, pctText, rowsFromIndex } from '@/utils/geFormat'
import { searchItems } from '@/utils/geTrending'
import { track } from '@/utils/analytics'

// A quick price check: the site's item search, then the price, buy and sell, the week's move and the buy limit. The price list is fetched the
// first time this tab opens, and kept while the site is open.
const search = ref(null)
const rows = computed(() => QT_PRICES.rows)
const loading = ref(false)
const error = ref('')
const item = computed(() => QT_PRICES.rows.find((r) => r.slug === QT_PRICES.slug) || null)
const recents = computed(() => QT_PRICES.recent.map((slug) => QT_PRICES.rows.find((r) => r.slug === slug)).filter(Boolean))

async function ensureLoaded() {
  if (QT_PRICES.rows.length || loading.value) return
  loading.value = true
  error.value = ''
  try {
    const res = await geApi.index()
    QT_PRICES.rows = rowsFromIndex(res.items)
  } catch {
    error.value = 'Could not load the prices right now.'
  } finally {
    loading.value = false
  }
}
const reload = () => ensureLoaded()
onMounted(() => {
  // Opening the tab is the intent to look something up, so the prices load now (once; they are kept while the site is open).
  ensureLoaded()
  if (window.matchMedia?.('(hover: hover)')?.matches) search.value?.focus()
})

function show(r) {
  QT_PRICES.slug = r.slug
  QT_PRICES.recent = [r.slug, ...QT_PRICES.recent.filter((s) => s !== r.slug)].slice(0, 5)
  track('quick_tool_price', { source: 'pick' })
}
// Enter on a name that has no suggestion list: the best match, if there is one.
function onSubmit(text) {
  const first = searchItems(QT_PRICES.rows, text, 1)[0]
  if (first) show(first)
}
const hideImage = (e) => {
  e.target.style.visibility = 'hidden'
}
</script>

<script>
import { shallowReactive as qtReactive } from 'vue'
// The price list (a long list, so not made deeply reactive) and the last items looked up, kept while the site is open.
const QT_PRICES = qtReactive({ rows: [], slug: '', recent: [] })
</script>
