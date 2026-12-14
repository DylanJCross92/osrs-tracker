<template>
  <section v-if="shown.length" class="gxr" aria-labelledby="gxr-h">
    <h2 id="gxr-h" class="gxr-h">{{ title }}</h2>
    <ul class="gxr-list">
      <li v-for="r in shown" :key="r.slug">
        <RouterLink :to="`/items/${r.slug}`" class="gxr-item" @click="track('item_related_click', { item_id: item.id, to: r.slug })">
          <img :src="itemImage(r.icon, r.name)" alt="" width="36" height="36" loading="lazy" @error="hide" />
          <span class="gxr-tx"><span class="gxr-name">{{ r.name }}</span><b v-if="r.price != null" class="gxr-price">{{ gpText(r.price) }} gp</b></span>
          <span class="gxr-go" aria-hidden="true">›</span>
        </RouterLink>
      </li>
    </ul>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, watch } from 'vue'
import { gpText, itemImage } from '@/utils/geFormat'
import { iconOf, midOf, priceVersion, slugOf, usePrices } from '@/utils/priceBook'
import { track } from '@/utils/analytics'

// `names` come from data/itemUses.js relatedNames(). A name only shows when the price book knows the item's own address (so a link is never
// broken), with its price when there is one.
const props = defineProps({ item: { type: Object, required: true }, names: { type: Array, required: true }, title: { type: String, default: 'Related items' } })
let release = null
watch(
  () => props.names,
  (names) => {
    release?.()
    release = names.length ? usePrices(names) : null
  },
  { immediate: true },
)
onBeforeUnmount(() => release?.())
const shown = computed(() => {
  void priceVersion.value
  return props.names
    .map((name) => ({ name, slug: slugOf(name), icon: iconOf(name), price: midOf(name) }))
    .filter((r) => r.slug && r.slug !== props.item.slug)
})
const hide = (e) => {
  e.target.style.visibility = 'hidden'
}
</script>
