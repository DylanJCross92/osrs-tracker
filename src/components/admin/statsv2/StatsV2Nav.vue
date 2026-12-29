<template>
  <nav ref="root" class="sv2-nav" aria-label="Statistics sections">
    <button type="button" class="sv2-nav-toggle" :aria-expanded="open" aria-controls="sv2-nav-list" @click="open = !open">
      <span>{{ current.label }}</span>
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
    </button>
    <div id="sv2-nav-list" class="sv2-nav-list" :class="{ 'is-open': open }">
      <div v-for="(group, gi) in SECTIONS" :key="gi" class="sv2-nav-group">
        <p v-if="group.label" class="sv2-nav-label">{{ group.label }}</p>
        <template v-for="item in group.items" :key="item.key">
          <RouterLink class="sv2-nav-link" :class="{ on: item.key === section }" :aria-current="item.key === section ? 'page' : undefined" :to="sectionLink(item, route.query)" @click="open = false">
            <svg class="sv2-nav-ico" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="item.icon" /></svg><span class="sv2-nav-name">{{ item.label }}</span>
          </RouterLink>
        </template>
      </div>
    </div>
  </nav>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { SECTIONS, sectionLink } from './sections'

const props = defineProps({ section: { type: String, default: 'overview' } })
const route = useRoute()
// On a phone the list folds away behind the name of the section that is open.
const open = ref(false)
const root = ref(null)
// The drop-down closes on a click anywhere else, and on Escape.
const away = (e) => open.value && root.value && !root.value.contains(e.target) && (open.value = false)
const esc = (e) => e.key === 'Escape' && (open.value = false)
onMounted(() => {
  document.addEventListener('pointerdown', away)
  document.addEventListener('keydown', esc)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', away)
  document.removeEventListener('keydown', esc)
})
const current = computed(() => SECTIONS.flatMap((g) => g.items).find((i) => i.key === props.section) || SECTIONS[0].items[0])
</script>
