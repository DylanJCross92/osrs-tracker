<template>
  <div class="clan cst">
    <div v-if="loading" class="dash-sk" aria-busy="true" aria-label="Loading">
      <div class="cst-head"><h1 class="sk sk-w200">Start a competition</h1><p class="sk sk-w300">Pick a kind and set it up.</p></div>
      <div class="cst-modes"><div v-for="n in 4" :key="n" class="cmt-mode"><span class="cmt-mode-icon sk" /><span class="cmt-mode-text"><b class="sk sk-w80">Kind</b><small class="sk sk-w120">What it is</small></span></div></div>
    </div>

    <section v-else-if="notFound" class="card clan-empty">
      <h1>Clan not found</h1>
      <p>That clan does not exist, or the link is wrong.</p>
      <RouterLink class="btn btn-primary" :to="{ name: 'clans' }">See clans</RouterLink>
    </section>

    <section v-else-if="view && !view.viewer.canManage" class="cst-denied">
      <h1>Only owners and moderators can start these</h1>
      <p>Ask an owner or moderator of {{ view.clan.name }} to start one.</p>
      <RouterLink class="btn btn-primary" :to="{ name: 'clan', params: { slug: view.clan.slug }, query: { tab: 'competitions' } }">Back to {{ view.clan.name }}</RouterLink>
    </section>

    <template v-else-if="view">
      <header class="cst-head">
        <RouterLink class="cmt-clan" :to="{ name: 'clan', params: { slug: view.clan.slug }, query: { tab: 'competitions' } }">← {{ view.clan.name }}</RouterLink>
        <h1>Start a competition</h1>
        <p>Pick a kind, set it up, and everyone in the clan can follow it.</p>
      </header>

      <div class="cst-modes" role="radiogroup" aria-label="Kind of competition">
        <button type="button" class="cmt-mode" :class="{ on: kind === 'sotw' }" role="radio" :aria-checked="kind === 'sotw'" @click="setKind('sotw')">
          <span class="cmt-mode-icon" aria-hidden="true"><img :src="skillIconSrc(weekSkill)" alt="" width="30" height="30" /></span>
          <span class="cmt-mode-text"><b>Skill of the Week</b><small>This week: {{ weekSkill }}</small></span>
        </button>
        <button type="button" class="cmt-mode" :class="{ on: kind === 'botw' }" role="radio" :aria-checked="kind === 'botw'" @click="setKind('botw')">
          <span class="cmt-mode-icon" aria-hidden="true"><img :src="activityIcon(weekBoss, 30)" alt="" width="30" height="30" /></span>
          <span class="cmt-mode-text"><b>Boss of the Week</b><small>This week: {{ weekBoss }}</small></span>
        </button>
        <button type="button" class="cmt-mode" :class="{ on: kind === 'bingo' }" role="radio" :aria-checked="kind === 'bingo'" @click="setKind('bingo')">
          <span class="cmt-mode-icon is-custom" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M9 3v18M15 3v18M3 9h18M3 15h18" /></svg>
          </span>
          <span class="cmt-mode-text"><b>Bingo</b><small>A board, teams or solo</small></span>
        </button>
        <button type="button" class="cmt-mode" :class="{ on: kind === 'custom' }" role="radio" :aria-checked="kind === 'custom'" @click="setKind('custom')">
          <span class="cmt-mode-icon is-custom" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h10M18 6h2M4 12h4M12 12h8M4 18h12M20 18h0" /><circle cx="16" cy="6" r="2" /><circle cx="10" cy="12" r="2" /><circle cx="18" cy="18" r="2" /></svg>
          </span>
          <span class="cmt-mode-text"><b>Custom</b><small>Your own skill and dates</small></span>
        </button>
      </div>

      <BingoCreateForm v-if="kind === 'bingo'" :clan="view.clan" :members="view.members" @cancel="back" @created="onBingoCreated" />
      <ClanCompetitionForm v-else class="cst-narrow" :clan="view.clan" :kind="kind" @cancel="back" @created="onCreated" />
    </template>
  </div>
</template>

<script setup>
import '@/assets/css/clan.css'
import '@/assets/css/competition.css'
import { onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import BingoCreateForm from '@/components/clans/BingoCreateForm.vue'
import ClanCompetitionForm from '@/components/clans/ClanCompetitionForm.vue'
import { ApiError } from '@/api/client'
import { clansApi } from '@/api/clans'
import { useToast } from '@/composables/useToast'
import { bossOfTheWeek, skillOfTheWeek } from '@/utils/competitionForm'
import { activityIcon } from '@/utils/hiscoreActivities'
import { SKILL_NAMES, skillIconSrc } from '@/utils/osrsSkills'
import { setPageMeta } from '@/utils/pageMeta'

// Starting a competition or a bingo has a page of its own, with room for the bingo board. The kind rides in the address (?kind=bingo).
const KINDS = ['sotw', 'botw', 'bingo', 'custom']
const route = useRoute()
const router = useRouter()
const { showToast } = useToast()

const view = ref(null)
const loading = ref(true)
const notFound = ref(false)
const kind = ref(KINDS.includes(route.query.kind) ? route.query.kind : 'sotw')

const weekSkill = skillOfTheWeek(SKILL_NAMES.filter((s) => s !== 'Overall'))
const weekBoss = bossOfTheWeek()

function setKind(k) {
  kind.value = k
  router.replace({ query: { ...route.query, kind: k } })
}
const back = () => router.push({ name: 'clan', params: { slug: route.params.slug }, query: { tab: 'competitions' } })
function onCreated(competition) {
  showToast(`"${competition.title}" is set up.`)
  router.push({ name: 'competition', params: { id: competition.id } })
}
function onBingoCreated(event) {
  showToast(`"${event.title}" is set up.`)
  router.push({ name: 'clanBingo', params: { slug: route.params.slug, id: event.id } })
}

onMounted(async () => {
  try {
    view.value = await clansApi.get(route.params.slug)
    setPageMeta({ title: `Start a competition, ${view.value.clan.name}`, description: 'Start a competition or a bingo for your clan.', path: `/clans/${view.value.clan.slug}/start`, noindex: true })
  } catch (err) {
    notFound.value = err instanceof ApiError && err.status === 404
    if (!notFound.value) showToast('Could not load the clan right now.')
  } finally {
    loading.value = false
  }
})
</script>
