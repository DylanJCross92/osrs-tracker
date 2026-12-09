<template>
  <section v-if="places.length || guide" class="mplaces" :aria-label="`Where to train ${method.name}`">
    <h4 v-if="heading && places.length" class="sec-title">Where to train</h4>
    <ol class="mplaces-list">
      <li v-for="(p, i) in places" :key="p.name">
        <span class="mplaces-n" :class="{ best: i === 0 }" aria-hidden="true">{{ i + 1 }}</span>
        <span class="mplaces-text">
          <b>{{ p.name }}</b>
          <small v-if="p.note">{{ p.note }}</small>
        </span>
        <a class="mplaces-wiki" :href="wikiUrl(p.name)" target="_blank" rel="noopener" :title="`Find ${p.name} on the OSRS Wiki, with its map`" :aria-label="`${p.name} on the OSRS Wiki`">Wiki map &#8599;</a>
      </li>
    </ol>
    <p v-if="places.length" class="mplaces-src">Best first, from the OSRS Wiki.</p>
    <p v-if="guide" class="mplaces-src"><RouterLink :to="{ path: guidePath(guide), query: { level: method.minLevel } }">See every {{ guide.skill }} spot on the map</RouterLink></p>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { locationsFor, wikiUrl } from '@/data/methodLocations'
import { guideBySlug, guidePath } from '@/data/guides'

// The best places to train a method, best first, each with a link to its page on the Wiki (where the map is).
const props = defineProps({ method: { type: Object, default: null }, heading: { type: Boolean, default: true } })
const places = computed(() => locationsFor(props.method))
// Skills with a map guide link to it.
const guide = computed(() => guideBySlug(props.method?.skill))
</script>
