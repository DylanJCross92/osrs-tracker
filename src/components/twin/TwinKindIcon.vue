<template>
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
    <!-- Skill twin: two skills that overlap -->
    <template v-if="kind === 'skill'"><circle cx="9" cy="12" r="6" /><circle cx="15" cy="12" r="6" /></template>
    <!-- Evil twin: horns -->
    <template v-else-if="kind === 'evil'"><path d="M5 4c0 4 1 6 4 7M19 4c0 4-1 6-4 7" /><path d="M7 13h10l-1 6a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2z" /></template>
    <!-- Future self: a step forward in time -->
    <template v-else-if="kind === 'future'"><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></template>
    <!-- Pace twin: a gauge -->
    <template v-else-if="kind === 'pace'"><path d="M4 17a8 8 0 1 1 16 0" /><path d="M12 17l4-5" /></template>
    <!-- Same personality: a mask -->
    <template v-else-if="kind === 'archetype'"><path d="M4 6c5 2 11 2 16 0v6c0 5-3.5 8-8 8s-8-3-8-8z" /><path d="M8.5 11h.01M15.5 11h.01M9 15c2 1.3 4 1.3 6 0" /></template>
    <!-- Same first 99: a star -->
    <template v-else><path d="M12 3l2.7 5.8 6.3.7-4.7 4.3 1.3 6.2L12 17l-5.6 3 1.3-6.2L3 9.5l6.3-.7z" /></template>
  </svg>
</template>

<script setup>
defineProps({ kind: { type: String, default: 'skill' } })
</script>
