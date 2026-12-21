<template>
  <span class="sx-facts" :class="{ 'is-wide': wide }">
    <span v-for="f in facts" :key="f.key" class="sx-fact" :class="{ 'is-level': f.level, [`is-${f.key}`]: true }">
      <b class="sx-fl">{{ f.label }}</b>
      <span class="sx-fv">{{ f.text }}<small v-if="f.more">then {{ f.more }}</small></span>
    </span>
  </span>
</template>

<script setup>
import { computed } from 'vue'
import { visitorFacts } from './visitorFacts'

// The four things to know about a visitor, side by side (spans, so it can sit inside the list's button). `from` is the "Came from ..." line the list builds.
const props = defineProps({ visitor: { type: Object, required: true }, from: { type: String, default: '' }, wide: { type: Boolean, default: false } })
const facts = computed(() => visitorFacts(props.visitor, props.from))
</script>
