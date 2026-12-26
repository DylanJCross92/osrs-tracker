<template>
  <aside v-if="show" class="whatsnew whatsnew-resolutions" aria-labelledby="resnotice-title">
    <!-- A little firework: rays out from a point, the same picture the resolutions page opens with -->
    <svg class="whatsnew-venn" viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">
      <path d="M20 4v8M20 28v8M4 20h8M28 20h8M9 9l5.5 5.5M25.5 25.5 31 31M31 9l-5.5 5.5M14.5 25.5 9 31" class="wr-rays" />
      <circle cx="20" cy="20" r="2.6" class="wr-core" />
    </svg>
    <p class="whatsnew-text">
      <small>New: New Year resolutions</small>
      <b id="resnotice-title">Pick your 2027 OSRS goals and see if they fit in the year</b>
      <span>Max cape, a 99, a Twisted bow: we work out the hours from your real stats and when you would finish. Then post the picture.</span>
    </p>
    <RouterLink class="whatsnew-go" :to="target" @click="follow">Plan my 2027<i aria-hidden="true">→</i></RouterLink>
    <button class="whatsnew-close" type="button" aria-label="Dismiss" @click="close">
      <!-- Drawn rather than typed: a "×" character sits below the middle of its circle. -->
      <svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" /></svg>
    </button>
  </aside>
</template>

<script setup>
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { RESOLUTIONS_NOTICE, useResolutionsNotice } from '@/composables/useResolutionsNotice'
import { useMyPlayer } from '@/composables/useMyPlayer'
import { track } from '@/utils/analytics'

// Not on pages with one job to do (signing in, restoring, Wrapped, a share card) or the owner's admin pages.
const QUIET = ['login', 'signup', 'forgotPassword', 'resetPassword', 'verifyEmail', 'restore', 'unsubscribe', 'clanJoin', 'wrapped', 'wrappedLanding', 'weeklyShareCard']

const route = useRoute()
const { pending, dismiss } = useResolutionsNotice()
const { ownName } = useMyPlayer()
const show = computed(() => pending.value && !!route.name && !QUIET.includes(route.name) && !String(route.name).startsWith('admin'))
// The saved player's own stats make the page theirs straight away.
const target = computed(() => (ownName.value ? { name: 'resolutions', query: { u: ownName.value } } : { name: 'resolutions' }))

const told = () => ({ notice: RESOLUTIONS_NOTICE.id, page: String(route.name), kind: 'resolutions' })
function follow() {
  track('feature_notice_open', told())
  dismiss()
}
function close() {
  track('feature_notice_close', told())
  dismiss()
}
// Finding the page on their own counts as having seen it.
watch(
  () => route.name,
  (name) => {
    if (name === 'resolutions') dismiss()
  },
  { immediate: true },
)
</script>
