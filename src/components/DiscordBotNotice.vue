<template>
  <aside v-if="show" class="whatsnew whatsnew-bot" aria-labelledby="botnotice-title">
    <!-- A slash in a rounded square: the bot is slash commands -->
    <svg class="whatsnew-venn" viewBox="0 0 40 40" width="40" height="40" aria-hidden="true">
      <rect x="2" y="2" width="36" height="36" rx="10" class="wb-box" />
      <path d="M23 10 17 30" class="wb-slash" />
    </svg>
    <p class="whatsnew-text">
      <small>New: the TickGains Discord bot</small>
      <b id="botnotice-title">Check gains, plans and prices without leaving Discord</b>
      <span>Type /gains, /stats, /plan, /wrapped, /quest, /price, /xp or /compare in any server or DM. Free, and it cannot read your messages.</span>
    </p>
    <a class="whatsnew-go" :href="DISCORD_BOT_URL" target="_blank" rel="noopener" @click="follow">Add to Discord<i aria-hidden="true">→</i></a>
    <button class="whatsnew-close" type="button" aria-label="Dismiss" @click="close">
      <!-- Drawn rather than typed: a "×" character sits below the middle of its circle. -->
      <svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" /></svg>
    </button>
  </aside>
</template>

<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { BOT_NOTICE, useDiscordBotNotice } from '@/composables/useDiscordBotNotice'
import { useResolutionsNotice } from '@/composables/useResolutionsNotice'
import { DISCORD_BOT_URL } from '@/config'
import { track } from '@/utils/analytics'

// Not on pages with one job to do (signing in, restoring, Wrapped, a share card) or the owner's admin pages.
const QUIET = ['login', 'signup', 'forgotPassword', 'resetPassword', 'verifyEmail', 'restore', 'unsubscribe', 'clanJoin', 'wrapped', 'wrappedLanding', 'weeklyShareCard']

const route = useRoute()
const { pending, dismiss } = useDiscordBotNotice()
// The New Year resolutions note comes first; this one waits until it has been seen.
const { pending: resolutionsFirst } = useResolutionsNotice()
const show = computed(() => pending.value && !resolutionsFirst.value && !!route.name && !QUIET.includes(route.name) && !String(route.name).startsWith('admin'))

const told = () => ({ notice: BOT_NOTICE.id, page: String(route.name), kind: 'discord_bot' })
function follow() {
  track('feature_notice_open', told())
  dismiss()
}
function close() {
  track('feature_notice_close', told())
  dismiss()
}
</script>
