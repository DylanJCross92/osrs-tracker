<template>
  <dl class="sv2-vsum-figs" :style="{ '--cols': items.length }">
    <div v-for="f in items" :key="f.label">
      <dt>{{ f.label }}</dt>
      <dd :class="{ 'is-good': f.good }">{{ f.value }}</dd>
      <small v-if="f.sub">{{ f.sub }}</small>
    </div>
  </dl>
</template>

<script setup>
// A row of big figures with a small line under each: the way every report opens. items: [{ label, value, sub?, good? }]
defineProps({ items: { type: Array, required: true } })
</script>
