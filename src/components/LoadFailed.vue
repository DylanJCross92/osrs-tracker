<template>
  <div class="lf" role="alert">
    <p><b>This part of TickGains has been updated.</b></p>
    <p class="lf-sub">The page you have open is from before the update, so this could not load. Reload to carry on, and nothing you saved is lost.</p>
    <button type="button" class="btn btn-primary" @click="reload">Reload now</button>
  </div>
</template>

<script setup>
// Shown in place of a part of the page whose file could not be loaded (see utils/lazyView.js).
const reload = () => window.location.reload()
</script>
