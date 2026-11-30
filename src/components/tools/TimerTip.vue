<template>
  <span class="qt-timer-tip" role="presentation">
    <b class="qt-timer-tip-head">Running timers</b>
    <span v-for="t in shown" :key="t.id" class="qt-timer-tip-row" :class="{ ready: t.left <= 0 }">
      <span class="qt-timer-tip-name">{{ t.label }}</span>
      <span class="qt-timer-tip-left">{{ formatLeft(t.left) }}</span>
    </span>
    <small v-if="more > 0" class="qt-timer-tip-more">and {{ more }} more</small>
  </span>
</template>

<script setup>
import { computed } from 'vue'
import { formatLeft } from '@/utils/quickTools'

// The small note that opens over the timer beside the Tools button: every timer that is running and how long is left on each, soonest first. The
// times are the live ones the rest of the panel shows, so they move every second.
const props = defineProps({ timers: { type: Array, required: true } })
const MAX = 6
const shown = computed(() => props.timers.slice(0, MAX))
const more = computed(() => Math.max(props.timers.length - MAX, 0))
</script>
