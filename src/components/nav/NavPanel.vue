<template>
  <section class="nv-panel" :aria-label="`${menu.name} pages`">
    <div class="nv-intro">
      <h2>{{ menu.name }}</h2>
      <p>{{ menu.blurb }}</p>
      <!-- The note again, in a few words, for narrow screens where there is no room beside the pages. -->
      <RouterLink v-if="fact" class="nv-short" :to="fact.link.to" :aria-label="`${fact.short}. ${fact.link.label}`" @click="$emit('pick', fact.link.label)">{{ fact.short }} <span aria-hidden="true">→</span></RouterLink>
    </div>

    <ul class="nv-pages">
      <li v-for="p in menu.pages" :key="p.name">
        <RouterLink class="nv-page" :class="{ 'is-here': isHere(p.to) }" :to="p.to" @click="$emit('pick', p.name)">
          <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path :d="p.icon" /></svg>
          <span><b>{{ p.name }}</b><small>{{ p.note }}</small></span>
        </RouterLink>
      </li>
    </ul>

    <!-- Something live about this section. Left empty when there is nothing to say, so the pages stay put. -->
    <div class="nv-now" :class="{ 'is-empty': fact === null }" :aria-busy="fact === undefined">
      <template v-if="fact">
        <span class="nv-now-label">{{ fact.label }}</span>
        <strong>{{ fact.big }}</strong>
        <span class="nv-now-text">{{ fact.text }}</span>
        <RouterLink class="nv-now-link" :to="fact.link.to" @click="$emit('pick', fact.link.label)">{{ fact.link.label }} <span aria-hidden="true">→</span></RouterLink>
      </template>
      <template v-else-if="fact === undefined"><i class="nv-wait is-short" /><i class="nv-wait is-big" /><i class="nv-wait" /></template>
    </div>
  </section>
</template>

<script setup>
import { useRoute } from 'vue-router'

// The dropdown under a header tab: its pages, with a line about what is happening there.
defineProps({
  menu: { type: Object, required: true },
  // undefined while it is being read, null when there is nothing to show (see utils/navFacts.js).
  fact: { type: Object, default: undefined },
})
defineEmits(['pick'])

const route = useRoute()
function isHere(to) {
  if (route?.name !== to.name) return false
  if (to.params?.slug && route.params?.slug !== to.params.slug) return false
  return !to.query?.new && String(route.query?.browse || '') === String(to.query?.browse || '')
}
</script>
