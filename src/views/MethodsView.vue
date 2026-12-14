<template>
  <MethodGuide v-if="page" :key="page.path" :page="page" />
  <SkillMethods v-else-if="hub" :key="hub.path" :hub="hub" />
  <MethodsHome v-else :pages="pages" :hubs="hubs" />
</template>

<script setup>
import '@/assets/css/shared-planner+player-detail+3more.css'
import '@/assets/css/shared-item+planner+4more.css'
import '@/assets/css/planner+skill-calculator+skill-goal.css'
import '@/assets/css/shared-dashboard+planner+4more.css'
import '@/assets/css/skill-calculator+skill-goal.css'
import '@/assets/css/requirements.css'
import '@/assets/css/training.css'
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { setPageMeta } from '@/utils/pageMeta'
import { allMethodPages, methodHubs } from '@/data/methodPages'
import MethodGuide from '@/components/training/MethodGuide.vue'
import SkillMethods from '@/components/training/SkillMethods.vue'
import MethodsHome from '@/components/training/MethodsHome.vue'

const route = useRoute()
const router = useRouter()

const pages = allMethodPages()
const hubs = methodHubs(pages)
const skillSlug = computed(() => String(route.params.skill || '').toLowerCase())
const hub = computed(() => (skillSlug.value ? hubs.find((h) => h.slug === skillSlug.value) || null : null))
const page = computed(() => (route.params.id ? pages.find((p) => p.skillSlug === skillSlug.value && p.id === String(route.params.id).toLowerCase()) || null : null))

watch(
  [page, hub, () => route.params.skill, () => route.params.id],
  () => {
    if (route.params.id && !page.value) return router.replace('/methods')
    if (route.params.skill && !hub.value) return router.replace('/methods')
    if (page.value) setPageMeta({ title: page.value.title.replace(' | TickGains', ''), description: page.value.description, path: page.value.path })
    else if (hub.value) setPageMeta({ title: `OSRS ${hub.value.skill} Training Methods: XP/hr & GP`, description: `Every OSRS ${hub.value.skill} training method with XP per hour, GP per hour, levels and effort.`, path: hub.value.path })
    else setPageMeta({ title: 'OSRS Training Methods: XP per Hour & GP', description: 'OSRS training methods for every skill: XP per hour, GP per hour, levels and requirements, from the same catalog the Account Planner uses.', path: '/methods' })
  },
  { immediate: true },
)
</script>
