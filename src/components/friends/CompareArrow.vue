<template>
  <svg class="frc-arrow" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true" :class="{ 'is-down': !up }"><path d="M6 1.5l5 6.5H7.4v2.5H4.6V8H1z" /></svg>
</template>

<script setup>
// A small solid arrow, pointing up or (without `up`) down; the colour comes from where it sits.
defineProps({ up: { type: Boolean, default: false } })
</script>
