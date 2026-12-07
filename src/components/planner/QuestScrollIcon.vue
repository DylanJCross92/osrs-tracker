<template>
  <svg viewBox="0 0 24 24" :width="size" :height="size" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M8 4h10v13a3 3 0 0 1-3 3H6a3 3 0 0 0 3-3V5.5A1.5 1.5 0 0 0 7.5 4 1.5 1.5 0 0 0 6 5.5V7h3" />
    <path d="M12 9h3M12 12.5h3" />
  </svg>
</template>

<script setup>
// A rolled quest scroll, the planner's mark for quests.
defineProps({ size: { type: [Number, String], default: 22 } })
</script>
