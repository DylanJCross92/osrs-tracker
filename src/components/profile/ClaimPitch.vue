<template>
  <div class="cpitch" :class="{ compact }">
    <div class="cpitch-hero">
      <span class="cpitch-spark s1" aria-hidden="true" />
      <span class="cpitch-spark s2" aria-hidden="true" />
      <span class="cpitch-spark s3" aria-hidden="true" />
      <span class="cpitch-shield" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5l8-3z" /><path d="M9 12l2 2 4-4" /></svg>
      </span>
      <h3 class="cpitch-title">Make <span>{{ displayName }}</span> yours</h3>
      <p class="cpitch-sub">
        <template v-if="signedOut">Claiming proves this is your RuneScape account and makes you its owner. You need a free TickGains account first.</template>
        <template v-else>Claim it to become the owner. It takes one message in game.</template>
      </p>
    </div>
    <ul class="cpitch-tiles">
      <li v-for="b in CLAIM_BENEFITS" :key="b.key" :class="`t-${b.key}`">
        <span class="cpitch-ico" aria-hidden="true">
          <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" v-html="ICONS[b.key]" />
        </span>
        <b>{{ b.title }}</b>
        <span v-if="!compact">{{ b.text }}</span>
      </li>
    </ul>
  </div>
</template>

<script setup>
import { CLAIM_BENEFITS } from '@/data/claimBenefits'

defineProps({
  displayName: { type: String, required: true },
  signedOut: { type: Boolean, default: false },
  // A short version for when the claim form sits underneath: the shield beside the name, and the benefits as titles only.
  compact: { type: Boolean, default: false },
})

// Static icon paths, never user input.
const ICONS = {
  profile: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>',
  themes: '<path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5l-5.4 3 1.2-6-4.5-4.2 6.1-.7z"/>',
  goals: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
  name: '<path d="M12 2l8 3v6c0 5-3.4 9.4-8 11-4.6-1.6-8-6-8-11V5l8-3z"/><path d="M9 12l2 2 4-4"/>',
}
</script>
