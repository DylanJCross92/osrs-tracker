<template>
  <span class="theme-tip" role="status">
    <button class="theme-tip-go" type="button" @click="$emit('open')"><i>New</i>Profile themes</button>
    <button class="theme-tip-close" type="button" aria-label="Dismiss" @click="$emit('close')">
      <svg viewBox="0 0 12 12" width="10" height="10" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" /></svg>
    </button>
  </span>
</template>

<script setup>
// Points up at the Theme button it hangs under, over whatever is below: it takes no room of its own.
defineEmits(['open', 'close'])
</script>
