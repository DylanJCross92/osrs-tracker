<template>
  <ol class="wr-rest is-acts">
    <li v-for="r in rows" :key="r.name">
      <img v-if="activityIcon(r.name)" :src="activityIcon(r.name)" alt="" width="24" height="24" @error="(e) => (e.target.style.visibility = 'hidden')" />
      <i v-else aria-hidden="true" />
      <span>{{ r.label }}</span>
      <b :class="{ up: r.value.startsWith('+') }">{{ r.value }}</b>
      <small v-if="r.change">{{ r.change }}</small>
    </li>
  </ol>
</template>

<script setup>
import { activityIcon } from '@/utils/hiscoreActivities'

// The boss and minigame rows on a Wrapped slide, worded by the server (server/src/utils/wrappedActivities.js).
defineProps({ rows: { type: Array, required: true } })
</script>
