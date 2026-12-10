<template>
  <section v-if="tabs.length" id="gxo" class="gxo" aria-labelledby="gxo-h">
    <h2 id="gxo-h" class="gxo-h">Explore this item</h2>
    <div class="gxo-tabs" :class="{ 'is-many': tabs.length > 4 }" role="tablist" aria-label="What would you like to do?">
      <button
        v-for="t in tabs"
        :id="`gxo-tab-${t.id}`"
        :key="t.id"
        type="button"
        role="tab"
        class="gxo-tab"
        :class="{ on: active === t.id }"
        :aria-selected="active === t.id"
        :aria-controls="`gxo-panel-${t.id}`"
        :tabindex="active === t.id ? 0 : -1"
        @click="pick(t.id)"
        @keydown.right.prevent="move(1)"
        @keydown.left.prevent="move(-1)"
      >
        <svg class="gxo-ic" viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path v-for="d in ICONS[t.id]" :key="d" :d="d" /></svg>
        <span class="gxo-tx"><b>{{ t.label }}</b><small>{{ t.sub }}</small></span>
        <span class="gxo-go" aria-hidden="true">›</span>
      </button>
    </div>

    <!-- Every panel stays in the page (just hidden), so its words are there for anything that reads the page without clicking. -->
    <div v-for="t in tabs" v-show="active === t.id" :id="`gxo-panel-${t.id}`" :key="t.id" role="tabpanel" :aria-labelledby="`gxo-tab-${t.id}`" class="gxo-panel">
      <header class="gxo-ph">
        <svg class="gxo-pic" viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path v-for="d in ICONS[t.id]" :key="d" :d="d" /></svg>
        <div>
          <h3>{{ t.title }}</h3>
          <p v-if="t.lead">{{ t.lead }}</p>
        </div>
      </header>
      <ItemTraining v-if="t.id === 'train'" :item="item" :rows="facts.training" />
      <div v-else-if="t.id === 'make'" class="gxo-stack">
        <ItemMake v-for="r in makeRows" :key="r.method.id" :recipe="r" :item="item" />
      </div>
      <ItemFlipCalc v-else-if="t.id === 'flip'" :item="item" />
      <ItemUses v-else-if="t.id === 'uses'" :item="item" :facts="facts" />
      <ItemAlert v-else-if="t.id === 'alert'" :item="item" />
      <div v-else-if="t.id === 'alch'" class="gxtool">
        <p class="gxt-answer">
          <span class="gxt-answer-label">High alchemy makes</span>
          <b :class="changeClass(item.alchProfit)">{{ signedGp(item.alchProfit) }} gp</b>
          <span class="gxt-answer-sub">each, after the item and a nature rune</span>
        </p>
        <p class="gxt-fine">Casting it gives {{ gpText(item.highAlch) }} gp. Buying one costs {{ gpText(item.high) }} gp, plus a nature rune.</p>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, watch } from 'vue'
import ItemAlert from '@/components/items/ItemAlert.vue'
import ItemFlipCalc from '@/components/items/ItemFlipCalc.vue'
import ItemMake from '@/components/items/ItemMake.vue'
import ItemTraining from '@/components/items/ItemTraining.vue'
import ItemUses from '@/components/items/ItemUses.vue'
import { changeClass, gpText, signedGp } from '@/utils/geFormat'
import { itemCategory } from '@/data/itemUses'
import { trackItemOnce } from '@/utils/itemTrack'

// The tools for an item, one at a time: what is most useful for it comes first (training, then making), then the flip calculator, what the item is used for,
// and high alchemy when it is worth casting. A tab only exists when the data behind it does.
const props = defineProps({ item: { type: Object, required: true }, facts: { type: Object, required: true }, showAlch: { type: Boolean, default: false } })
const makeRows = computed(() => props.facts.makes.filter((r) => r.inputs.length))
const hasPrice = computed(() => props.item.high != null && props.item.low != null)
const ICONS = {
  train: ['M3 17l6-6 4 4 8-8', 'M15 7h6v6'],
  make: ['M7 7h12l-3-3', 'M17 17H5l3 3'],
  flip: ['M6 3h12v18H6z', 'M9 7h6', 'M9 12h.01M12 12h.01M15 12h.01', 'M9 16h.01M12 16h.01M15 16h.01'],
  uses: ['M4 5a2 2 0 012-2h6v18H6a2 2 0 01-2-2z', 'M20 5a2 2 0 00-2-2h-6v18h6a2 2 0 002-2z'],
  alch: ['M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z'],
  alert: ['M6 8a6 6 0 0112 0c0 7 3 8.5 3 8.5H3S6 15 6 8', 'M10.3 20a1.9 1.9 0 003.4 0'],
}
const tabs = computed(() => {
  const f = props.facts
  const name = props.item.name
  const out = []
  if (f.training.length) out.push({ id: 'train', label: `Train ${f.training[0].skill}`, sub: 'Gain XP with it', title: `Train ${f.training[0].skill} with ${name}`, lead: 'Compare methods, calculate your progress and plan your next goal.' })
  if (makeRows.value.length) out.push({ id: 'make', label: 'Make or buy', sub: 'Is it cheaper to make?', title: `Make or buy ${name}`, lead: 'What the ingredients cost against buying it.' })
  if (hasPrice.value) out.push({ id: 'flip', label: 'Flip calculator', sub: 'Check profit and margins', title: `Flip ${name}`, lead: 'Starts from today’s prices. Change any number to try your own offers.' })
  if (f.has && (f.gathered.length || f.usedIn.length || f.farm || f.places.length || f.makes.length || f.training.length)) out.push({ id: 'uses', label: 'Uses & sources', sub: 'Where to get and use it', title: `Uses and sources of ${name}`, lead: 'What the site tracks about where it comes from and what it is for.' })
  if (props.showAlch) out.push({ id: 'alch', label: 'High alchemy', sub: 'Profit from casting it', title: `High alchemy ${name}`, lead: 'What casting it makes, after the rune.' })
  if (hasPrice.value && props.item.slug) out.push({ id: 'alert', label: 'Price alerts', sub: 'Get notified at your price', title: `Price alerts for ${name}`, lead: '' })
  return out
})
const active = defineModel('active', { type: String, default: '' })
watch(() => [props.item.id, tabs.value.map((t) => t.id).join()], () => { if (!tabs.value.some((t) => t.id === active.value)) active.value = tabs.value[0]?.id || '' }, { immediate: true })
function pick(id) {
  active.value = id
  trackItemOnce(`item_tab_${id}`, props.item.id, { item_id: props.item.id, category: itemCategory(props.item.name)?.id || '', module: id })
}
function move(step) {
  const i = tabs.value.findIndex((t) => t.id === active.value)
  const next = tabs.value[(i + step + tabs.value.length) % tabs.value.length]
  pick(next.id)
  document.getElementById(`gxo-tab-${next.id}`)?.focus()
}
</script>
