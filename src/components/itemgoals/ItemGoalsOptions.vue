<template>
  <div v-if="goals.length" class="ig igo">
    <!-- Not signed in with nobody chosen: the name box, for kill counts -->
    <GuideWho v-if="!mine && !player" />
    <p class="ig-fine ig-source-note">Drop rates are from the OSRS Wiki. Kill counts come from the OSRS hiscores, which leave out very low scores. Raid odds are worked out from the wiki's figures and shown as "about".</p>
  </div>
</template>

<script setup>
import '@/assets/css/requirements.css'
import '@/assets/css/guides.css'
import '@/assets/css/item-goals.css'
import GuideWho from '@/components/guides/GuideWho.vue'
import { computed } from 'vue'
import { useItemGoals } from '@/composables/useItemGoals'
import { useTrackerPlayer } from '@/composables/useTrackerPlayer'
import { useAuth } from '@/composables/useAuth'

// What goes with the item goals on My plan, under the cards: who the kill counts are for, and where the figures come from.
const { goals } = useItemGoals()
const { selectedProfile, loggedIn } = useAuth()
const { player } = useTrackerPlayer()
// Signed in with a profile, that is who the counts are for.
const mine = computed(() => (loggedIn.value ? selectedProfile.value?.username || '' : ''))
</script>
