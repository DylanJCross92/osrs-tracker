<template>
  <svg class="cwy-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
    <path :d="ICONS[name] || ICONS.star" />
  </svg>
</template>

<script setup>
import { ICONS } from '@/utils/clanWrappedText'

// One of the small line pictures of the Clan Wrapped page (see utils/clanWrappedText.js).
defineProps({ name: { type: String, default: 'star' } })
</script>
