<template>
  <!-- How someone measures up to what a clan asks: one small line per requirement, with what they have -->
  <ul class="crq-checks" :class="{ 'is-compact': compact }" :aria-label="label">
    <li v-for="c in checks" :key="`${c.kind}|${c.name || ''}`" class="crq-chip" :class="c.met === true ? 'is-met' : c.met === false ? 'is-short' : 'is-unknown'">
      <svg v-if="c.met === true" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M20 6L9 17l-5-5" /></svg>
      <svg v-else-if="c.met === false" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
      <svg v-else viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M5 12h14" /></svg>
      <span>{{ c.text }}</span>
      <small v-if="plain" />
      <small v-else-if="typeof c.have === 'string' && c.met !== true">is {{ c.have }}</small>
      <small v-else-if="c.have != null && c.met !== true">has {{ fmt(c.have) }}</small>
      <small v-else-if="c.have == null">not checked yet</small>
      <span v-if="!plain" class="sr-only">{{ c.met === true ? 'met' : c.met === false ? 'not met' : 'unknown' }}</span>
    </li>
  </ul>
</template>

<script setup>
import '@/assets/css/clan-requirements.css'

defineProps({ checks: { type: Array, required: true }, compact: { type: Boolean, default: false }, plain: { type: Boolean, default: false }, label: { type: String, default: 'Requirements' } })
const fmt = (n) => Number(n).toLocaleString('en-US')
</script>
