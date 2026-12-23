<template>
  <aside v-if="show" class="whatsnew whatsnew-twins" aria-labelledby="twinnotice-title">
    <!-- Two circles that overlap, the same picture the twin page opens with -->
    <svg class="whatsnew-venn" viewBox="0 0 64 40" width="64" height="40" aria-hidden="true">
      <circle cx="22" cy="20" r="16" class="wv-a" />
      <circle cx="42" cy="20" r="16" class="wv-b" />
    </svg>
    <p class="whatsnew-text">
      <small>New: OSRS Twins</small>
      <b id="twinnotice-title">Is there someone out there who grew just like you?</b>
      <span>We line your XP up against every tracked account to find your twin, then race you, compare your skills and find your evil twin.</span>
    </p>
    <RouterLink class="whatsnew-go" :to="target" @click="follow">{{ ownName ? `Find ${ownName}'s twin` : 'Find your twin' }}<i aria-hidden="true">→</i></RouterLink>
    <button class="whatsnew-close" type="button" aria-label="Dismiss" @click="close">
      <!-- Drawn rather than typed: a "×" character sits below the middle of its circle. -->
      <svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" /></svg>
    </button>
  </aside>
</template>

<script setup>
import { computed, watch } from 'vue'
import { useRoute } from 'vue-router'
import { TWIN_NOTICE, useTwinNotice } from '@/composables/useTwinNotice'
import { useDiscordBotNotice } from '@/composables/useDiscordBotNotice'
import { useMyPlayer } from '@/composables/useMyPlayer'
import { track } from '@/utils/analytics'

// Not on pages with one job to do (signing in, restoring, Wrapped, a share card) or the owner's admin pages.
const QUIET = ['login', 'signup', 'forgotPassword', 'resetPassword', 'verifyEmail', 'restore', 'unsubscribe', 'clanJoin', 'wrapped', 'wrappedLanding', 'weeklyShareCard']

const route = useRoute()
const { pending, dismiss } = useTwinNotice()
const { ownName } = useMyPlayer()
// The Discord bot note comes first; this one waits until it has been seen.
const { pending: botFirst } = useDiscordBotNotice()

const onTwins = computed(() => route.name === 'twin')
const show = computed(() => pending.value && !botFirst.value && !!route.name && !onTwins.value && !QUIET.includes(route.name) && !String(route.name).startsWith('admin'))
const target = computed(() => (ownName.value ? { name: 'twin', params: { username: ownName.value } } : { name: 'twin' }))

// Someone who opens Twins on their own does not need telling about it.
watch(onTwins, (on) => on && pending.value && dismiss(), { immediate: true })

const told = () => ({ notice: TWIN_NOTICE.id, page: String(route.name), kind: 'twins' })
function follow() {
  track('feature_notice_open', told())
  dismiss()
}
function close() {
  track('feature_notice_close', told())
  dismiss()
}
</script>
