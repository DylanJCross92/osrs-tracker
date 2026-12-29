<template>
  <div class="sv2-sk-block" aria-busy="true" :aria-label="label"><span v-for="i in lines" :key="i" class="sv2-sk-line" :class="{ 'is-short': i === lines }" /></div>
</template>

<script setup>
// Loading shapes for any report: a few grey lines.
defineProps({ lines: { type: Number, default: 5 }, label: { type: String, default: 'Loading' } })
</script>
