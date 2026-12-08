<template>
  <div class="shared-plan">
    <PageSkeleton v-if="loading" kind="plan" />

    <section v-else-if="error" class="card">
      <h1>Plan not found</h1>
      <p class="empty-hint">{{ error }}</p>
      <RouterLink class="btn btn-primary" to="/planner">Build your own plan</RouterLink>
    </section>

    <template v-else-if="share">
      <p v-if="adminRef" class="sp-admin" role="note">Admin view: a player's own plan, read-only. It is not shared publicly, and opening it is not counted.</p>
      <section class="card sp-head">
        <div class="sp-head-main">
          <p class="sp-kicker">
            Training plan
            <span class="sp-mode" :class="{ live: share.mode === 'live' }">{{ share.mode === 'live' ? 'Live progress' : 'Static plan' }}</span>
          </p>
          <h1>{{ share.name }}</h1>
          <p class="sp-by">
            <template v-if="share.rsn">by <RouterLink :to="{ name: 'playerDetail', params: { username: share.rsn } }">{{ share.rsn }}</RouterLink> · </template>
            <template v-if="share.updatedAt">Updated {{ fmtDate(share.updatedAt) }}</template>
          </p>
        </div>
        <div class="sp-head-actions">
          <button v-if="!adminRef" class="btn btn-primary" type="button" @click="useThisPlan">Use this plan</button>
          <CopyButton class="btn btn-ghost" :action="copyLink">Copy link</CopyButton>
        </div>
      </section>

      <section class="card sp-body">
        <PlanDetails :plan="plan" :mode="share.mode" :rsn="share.rsn" note="Estimates only. GP and time figures are approximate, from community rates, and assume the plan owner's choices. Visitors cannot change this plan." />
      </section>

      <section class="card sp-cta">
        <div>
          <h2>Want this plan for your account?</h2>
          <p class="empty-hint">Use it as a starting point. Enter your RSN and every goal is recalculated from your own stats. Nothing of {{ share.rsn || 'the owner' }}'s progress is copied.</p>
        </div>
        <button class="btn btn-primary" type="button" @click="useThisPlan">Use this plan</button>
      </section>
    </template>
  </div>
</template>

<script setup>
import '@/assets/css/shared-planner+player-detail+3more.css'
import '@/assets/css/shared-item+planner+4more.css'
import '@/assets/css/shared-dashboard+planner+2more.css'
import '@/assets/css/shared-dashboard+planner+4more.css'
import '@/assets/css/planner+player-detail+shared-plan.css'
import '@/assets/css/shared-plan.css'
import '@/assets/css/player-detail+shared-plan.css'
import CopyButton from '@/components/CopyButton.vue'
import PageSkeleton from '@/components/PageSkeleton.vue'
import { computed, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PlanDetails from '@/components/planner/PlanDetails.vue'
import { sharedPlansApi } from '@/api/sharedPlans'
import { recordPlanEvent } from '@/utils/planEvents'
import { useToast } from '@/composables/useToast'
import { setPageMeta } from '@/utils/pageMeta'
import { track } from '@/utils/analytics'

const route = useRoute()
const router = useRouter()
const { showToast } = useToast()

// Opened from the admin Player plans page: a player's private plan, read-only (route /admin/plans/view/:ref).
const adminRef = route.params.ref || ''
const share = ref(null)
const loading = ref(true)
const error = ref('')

setPageMeta({ title: 'Training plan', description: 'A shared Old School RuneScape training plan on TickGains.', path: route.path, noindex: true })

onMounted(async () => {
  try {
    share.value = (adminRef ? await sharedPlansApi.adminGet(adminRef) : await sharedPlansApi.get(route.params.slug)).plan
    setPageMeta({ title: `${share.value.name}${share.value.rsn ? ` by ${share.value.rsn}` : ''}`, description: `A shared Old School RuneScape training plan on TickGains.`, path: route.path, noindex: true })
    if (!adminRef) {
      track('shared_plan_viewed', { mode: share.value.mode })
      recordPlanEvent(route.params.slug, 'view')
    }
  } catch (err) {
    error.value = err?.status === 404 ? (adminRef ? 'That plan no longer exists.' : 'That plan is not shared, or the owner has turned sharing off.') : 'Could not load that plan right now. Please try again.'
  } finally {
    loading.value = false
  }
})

const plan = computed(() => share.value.plan)
const fmtDate = (d) => new Date(d).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })

function useThisPlan() {
  track('shared_plan_used', { mode: share.value.mode, goals: plan.value.goals.length })
  router.push({ name: 'planner', query: { template: route.params.slug } })
}
async function copyLink() {
  track('shared_plan_link_copied', { item: String(share.value?.name || '') })
  try {
    await navigator.clipboard.writeText(window.location.href)
    showToast('Link copied!')
    return true
  } catch {
    showToast('Could not copy the link.')
    return false
  }
}
</script>
