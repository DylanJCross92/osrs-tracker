<template>
  <img class="item-pic" :src="src" alt="" :data-icon="small ? '1' : null" @error="lost" />
</template>

<script setup>
// An item's picture: the wiki's large drawing at the width needed (see itemArt), or, for the few items that have none, the small inventory icon
// (drawn crisp). Give it a width and height like an img; `size` is how many pixels across it is shown, so the right width is asked for.
import { computed, ref, watch } from 'vue'
import { itemArt, itemImage } from '@/utils/geFormat'

const props = defineProps({
  icon: { type: String, default: '' },
  name: { type: String, default: '' },
  size: { type: Number, default: 28 },
})

const small = ref(false)
const src = computed(() => (small.value ? itemImage(props.icon, props.name) : itemArt(props.icon, props.name, props.size)))
watch(() => [props.icon, props.name], () => (small.value = false))

const lost = (e) => {
  if (!small.value) small.value = true
  else e.target.style.visibility = 'hidden'
}
</script>
