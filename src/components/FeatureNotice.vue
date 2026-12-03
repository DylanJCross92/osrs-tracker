<template>
  <aside v-if="show" class="whatsnew" aria-labelledby="whatsnew-title">
    <span class="whatsnew-art" aria-hidden="true">
      <i v-for="name in NOTICE.pictures" :key="name"><img :src="activityIcon(name)" alt="" @error="(e) => (e.target.style.visibility = 'hidden')" /></i>
    </span>
    <p class="whatsnew-text">
      <small>{{ NOTICE.kicker }}</small>
      <b id="whatsnew-title">{{ NOTICE.title }}</b>
      <span>{{ target ? NOTICE.text : 'Open any player and choose Bosses & more.' }}</span>
    </p>
    <RouterLink v-if="target" class="whatsnew-go" :to="target.to" @click="follow">{{ target.label }}<i aria-hidden="true">→</i></RouterLink>
    <button class="whatsnew-close" type="button" aria-label="Dismiss" @click="close">
      <!-- Drawn rather than typed: a "×" character sits below the middle of its circle. -->
      <svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" /></svg>
    </button>
  </aside>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { NOTICE, useFeatureNotice } from '@/composables/useFeatureNotice'
import { useAuth } from '@/composables/useAuth'
import { useRivals } from '@/composables/useRivals'
import { track } from '@/utils/analytics'
import { activityIcon } from '@/utils/hiscoreActivities'

// Not on pages with one job to do (signing in, restoring, Wrapped, a share card) or the owner's admin pages.
const QUIET = ['login', 'signup', 'forgotPassword', 'resetPassword', 'verifyEmail', 'restore', 'unsubscribe', 'clanJoin', 'wrapped', 'wrappedLanding', 'weeklyShareCard']

const route = useRoute()
const { pending, dismiss } = useFeatureNotice()
const { profiles } = useAuth()
const { me } = useRivals()

const show = computed(() => pending.value && !!route.name && !QUIET.includes(route.name) && !String(route.name).startsWith('admin'))
// The profile being looked at, else the visitor's own (claimed, or saved in this browser). With neither, the note just says where to look.
const target = computed(() => {
  if (route.name === 'playerDetail') return { label: 'Show me', to: { name: 'playerDetail', params: route.params, query: { ...route.query, tab: 'bosses' } } }
  const mine = profiles.value[0]?.username || me.value
  return mine ? { label: 'See yours', to: { name: 'playerDetail', params: { username: mine }, query: { tab: 'bosses' } } } : null
})

function follow() {
  track('feature_notice_open', { notice: NOTICE.id, page: String(route.name) })
  dismiss()
}
function close() {
  track('feature_notice_close', { notice: NOTICE.id, page: String(route.name) })
  dismiss()
}
</script>
