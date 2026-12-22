<template>
  <QuestPage v-if="page" :key="page.path" :page="page" :checked="QUESTS_CHECKED" />
  <QuestHub v-else-if="hub" :key="hub.path" :hub="hub" :kind="kind" />
</template>

<script setup>
import '@/assets/css/shared-planner+player-detail+3more.css'
import '@/assets/css/shared-item+planner+4more.css'
import '@/assets/css/planner+skill-calculator+skill-goal.css'
import '@/assets/css/shared-dashboard+planner+4more.css'
import '@/assets/css/skill-calculator+skill-goal.css'
import '@/assets/css/training.css'
import '@/assets/css/quest-pages.css'
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { setPageMeta } from '@/utils/pageMeta'
import { QUESTS_CHECKED, questForSegment, questPage, questSkillHubs, questXpIndex, questListPage } from '@/data/questPages'
import QuestPage from '@/components/questpages/QuestPage.vue'
import QuestHub from '@/components/questpages/QuestHub.vue'

// /quests/<quest> (one quest), /quests/xp and /quests/xp/<skill> (the XP quests give), /quests/all (every quest). See data/questPages.js.
const route = useRoute()
const router = useRouter()

const kind = computed(() => (route.name === 'questAll' ? 'all' : route.name === 'questXp' ? (route.params.skill ? 'skill' : 'xp') : 'quest'))
const page = computed(() => {
  if (kind.value !== 'quest') return null
  const quest = questForSegment(route.params.slug)
  return quest ? questPage(quest) : null
})
const hub = computed(() => {
  if (kind.value === 'all') return questListPage()
  if (kind.value === 'xp') return questXpIndex()
  if (kind.value === 'skill') return questSkillHubs().find((h) => h.slug === String(route.params.skill).toLowerCase()) || null
  return null
})

watch(
  [page, hub],
  () => {
    const found = page.value || hub.value
    if (!found) return router.replace('/quests/all')
    setPageMeta({ title: found.title.replace(' | TickGains', ''), description: found.description, path: found.path })
  },
  { immediate: true },
)
</script>
