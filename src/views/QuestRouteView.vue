<template>
  <article class="trk-page">
    <RouterLink class="qr-back" :to="{ name: 'quests' }">← Quest tracker</RouterLink>
    <QuestRoute v-if="valid" :target="slug" />
    <div v-else class="qp qr-missing">
      <h3>We do not have that quest</h3>
      <p>Pick one of your goals, or add a quest, on the tracker.</p>
      <RouterLink class="btn btn-primary" :to="{ name: 'quests' }">Open the tracker</RouterLink>
    </div>
  </article>
</template>

<script setup>
import '@/assets/css/tracker.css'
import { computed, watchEffect } from 'vue'
import { useRoute } from 'vue-router'
import { getQuest } from '@/data/quests'
import { setPageMeta } from '@/utils/pageMeta'
import QuestRoute from '@/components/tracker/QuestRoute.vue'

// One quest goal's full route, at /quests/route/<quest>. The quest need not be one of the person's goals: the page offers to add it.
const route = useRoute()
const slug = computed(() => String(route.params.slug || ''))
const valid = computed(() => !!getQuest(slug.value))
watchEffect(() =>
  setPageMeta({
    title: `${getQuest(slug.value)?.name || 'Quest'} quest route`,
    description: 'The quests to finish first, in order, and the levels to train before each, for one quest goal.',
    path: `/quests/route/${slug.value}`,
    noindex: true,
  }),
)
</script>
