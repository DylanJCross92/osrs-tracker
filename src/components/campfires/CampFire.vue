<template>
  <!-- A campfire: flames over two crossed logs, or the logs alone when nothing has lit it -->
  <svg class="cf-art" :class="{ 'is-out': !lit }" :width="size" :height="Math.round(size * 1.1)" viewBox="0 0 100 110" aria-hidden="true" focusable="false">
    <template v-if="lit">
      <path class="cf-flame" fill="#e8763a" d="M50 4C58 26 80 36 80 62C80 82 67 94 50 94C33 94 20 82 20 64C20 50 28 42 34 32C36 44 40 48 44 49C40 33 44 18 50 4Z" />
      <path class="cf-flame is-mid" fill="#f2a93b" d="M52 32C58 48 70 54 70 70C70 84 61 93 50 93C39 93 30 84 30 72C30 62 36 56 40 50C42 58 45 60 48 61C46 50 48 42 52 32Z" />
      <path class="cf-flame is-core" fill="#ffe08a" d="M50 60C54 70 61 72 61 80C61 88 56 92 50 92C44 92 39 88 39 81C39 74 46 70 50 60Z" />
    </template>
    <rect x="14" y="90" width="72" height="11" rx="5" fill="#7a4f2a" transform="rotate(10 50 95)" />
    <rect x="14" y="90" width="72" height="11" rx="5" fill="#96623a" transform="rotate(-10 50 95)" />
  </svg>
</template>

<script setup>
defineProps({
  size: { type: Number, default: 100 },
  lit: { type: Boolean, default: true },
})
</script>
