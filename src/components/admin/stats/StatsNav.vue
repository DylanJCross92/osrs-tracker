<template>
  <nav ref="nav" class="st-nav" :class="{ 'is-stuck': stuck }" aria-label="Statistics reports">
    <RouterLink v-for="g in groups" :key="g.label" class="st-nav-link" :class="{ on: g.tabs.some((t) => t.key === tab) }" :aria-current="g.tabs.some((t) => t.key === tab) ? 'page' : undefined" :to="{ query: g.tabs[0].key ? { tab: g.tabs[0].key } : {} }" @click="$emit('pick')">{{ g.label }}</RouterLink>
  </nav>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'

// The one bar across the statistics page: the summary and every report. `tab` is what is open ('' for the summary).
defineProps({ groups: { type: Array, required: true }, tab: { type: String, default: '' } })
defineEmits(['pick'])

// The bar has no background of its own. It only takes one once it is pinned under the header, so the page does not show through it.
const nav = ref(null)
const stuck = ref(false)
function check() {
  if (!nav.value) return
  stuck.value = window.scrollY > 0 && nav.value.getBoundingClientRect().top <= parseFloat(getComputedStyle(nav.value).top) + 0.5
}
onMounted(() => {
  window.addEventListener('scroll', check, { passive: true })
  check()
})
onBeforeUnmount(() => window.removeEventListener('scroll', check))
</script>
