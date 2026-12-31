<template>
  <article class="trk-page">
    <header class="pgh">
      <div class="pgh-title">
        <h1>Quest and diary tracker</h1>
        <p class="pgh-sub">Tick off what you have done. The planner skips that XP and suggests what to do next. Looking something up? <RouterLink to="/quests/all">Quest guides</RouterLink> and <RouterLink to="/quests/xp">quest XP by skill</RouterLink>.</p>
      </div>
      <!-- The same membership choice as in the account settings and every planner: free-to-play shows the free quests only -->
      <div class="pgh-actions trk-acct">
        <AccountTypeToggle :model-value="members" @update:model-value="setMembersPref" />
      </div>
    </header>
    <RuneliteSoonLine place="quests" />
    <TrackerPanel v-model:tab="tab" />
  </article>
</template>

<script setup>
import '@/assets/css/tracker.css'
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { setPageMeta } from '@/utils/pageMeta'
import { useRequirements } from '@/composables/useRequirements'
import { useTrackerPlayer } from '@/composables/useTrackerPlayer'
import TrackerPanel from '@/components/tracker/TrackerPanel.vue'
import RuneliteSoonLine from '@/components/RuneliteSoonLine.vue'
import AccountTypeToggle from '@/components/AccountTypeToggle.vue'
import { useAccountType } from '@/composables/useAccountType'

setPageMeta({
  title: 'OSRS Quest and Achievement Diary Tracker',
  description: 'Free Old School RuneScape quest tracker and Achievement Diary checklist: tick off every quest and diary tier, see your quest points, and get suggestions for what to do next and which training methods they open up in the account planner.',
  path: '/quests',
})

const { setCharacter } = useRequirements()
// The tracker is for the player loaded under "What to do next": their quests and diaries are the ones shown and saved.
const { player: trackerPlayer } = useTrackerPlayer()
watch(() => trackerPlayer.value?.displayName, (n) => n && setCharacter(n), { immediate: true })
const { members, setMembersPref } = useAccountType()

const route = useRoute()
const router = useRouter()
// The section is in the address (?tab=quests or ?tab=diaries; Next up has none), so a link can land on it and the back button works.
const tab = computed({
  get: () => (['quests', 'diaries'].includes(route.query.tab) ? route.query.tab : 'next'),
  set: (v) => router.replace({ query: { ...route.query, tab: v === 'next' ? undefined : v } }),
})
</script>
