<template>
  <div class="gx">
    <nav class="gxi-crumbs" aria-label="Breadcrumb">
      <ol>
        <li><RouterLink :to="{ name: 'items' }">Grand Exchange</RouterLink></li>
        <li v-if="crumb.category"><span>{{ crumb.category }}</span></li>
        <li v-if="crumb.name" aria-current="page">{{ crumb.name }}</li>
      </ol>
    </nav>
    <ItemDetail :slug="slug" variant="page" @loaded="onLoaded" />
  </div>
</template>

<script setup>
import '@/assets/css/shared-item+planner+4more.css'
import '@/assets/css/item.css'
import '@/assets/css/item-tools.css'
import { computed, reactive } from 'vue'
import { useRoute } from 'vue-router'
import ItemDetail from '@/components/ItemDetail.vue'
import { gpText } from '@/utils/geFormat'
import { itemTitle } from '@/data/itemUses'
import { setPageMeta } from '@/utils/pageMeta'
import { resetItemTracking } from '@/utils/itemTrack'

const route = useRoute()
const slug = computed(() => String(route.params.slug || ''))
const crumb = reactive({ name: '', category: '' })

function onLoaded(res) {
  resetItemTracking()
  crumb.name = res.name
  crumb.category = res.facts?.category?.label || ''
  const bits = [`${res.name} Grand Exchange price: ${gpText(res.price)} gp${res.limit ? `, buy limit ${res.limit.toLocaleString('en-US')}` : ''}.`]
  bits.push(res.facts?.has ? 'Live OSRS price and history, a flip calculator after tax, and what it is used for in training.' : 'Live OSRS price, history and a flip calculator after tax.')
  setPageMeta({ title: itemTitle(res.name, !!res.facts?.has, res.high != null && res.low != null), description: bits.join(' '), path: `/items/${res.slug}` })
}
</script>
