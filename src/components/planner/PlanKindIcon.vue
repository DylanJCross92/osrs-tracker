<template>
  <!-- The picture for each kind of goal on the planner's start page: a sparkle for what is recommended, a checklist for plans, bars for skills, a scroll for quests, a gem for items -->
  <svg class="plan-kind" :class="`plan-kind-${kind}`" viewBox="0 0 24 24" :width="size" :height="size" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <template v-if="kind === 'ready'"><path d="M11 4l1.8 5.2L18 11l-5.2 1.8L11 18l-1.8-5.2L4 11l5.2-1.8z" /><path d="M18.5 16l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" /></template>
    <path v-else-if="kind === 'plan'" d="M10 6h10M10 12h10M10 18h10M4 6l1 1 2-2M4 12l1 1 2-2M4 18l1 1 2-2" />
    <path v-else-if="kind === 'skills'" d="M5 20v-6M12 20V9M19 20V4" />
    <template v-else-if="kind === 'quests'"><path d="M6 4h11a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V4" /><path d="M9 9h6M9 13h6" /></template>
    <path v-else d="M7 4h10l4 6-9 10L3 10zM3 10h18" />
  </svg>
</template>

<script setup>
defineProps({
  kind: { type: String, required: true },
  size: { type: Number, default: 16 },
})
</script>
