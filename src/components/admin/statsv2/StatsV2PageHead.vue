<template>
  <header class="sv2-pghead">
    <div class="sv2-sec-head">
      <h2 class="sv2-h">{{ title }}</h2>
      <span v-if="aside || $slots.aside"><slot name="aside">{{ aside }}</slot></span>
    </div>
    <p v-if="parts.length" class="sv2-headline">
      <template v-for="(p, i) in parts" :key="i"><b v-if="p.tone !== undefined" class="sv2-ln" :class="p.tone ? `is-${p.tone}` : ''">{{ p.t }}</b><template v-else>{{ p }}</template></template>
    </p>
    <p v-else-if="line === null" class="sv2-headline is-sk" aria-busy="true" aria-label="Loading"><span class="sv2-sk-line" /></p>
  </header>
</template>

<script setup>
import { computed } from 'vue'

// The top of every statistics page, the same on all of them: the name of the page, then one line with the most important facts about its numbers.
// line: a sentence, or a list of text and numbers made with pageLine.js (the numbers are green, red or gold); null while the numbers load (a skeleton
// holds its place); '' when there is nothing to say (the page shows its own message).
const props = defineProps({ title: { type: String, required: true }, line: { type: [String, Array], default: '' }, aside: { type: String, default: '' } })
const parts = computed(() => (Array.isArray(props.line) ? props.line : props.line ? [props.line] : []))
</script>
