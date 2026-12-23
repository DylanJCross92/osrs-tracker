<template>
  <aside v-if="show" class="whatsnew" aria-labelledby="whatsnew-title">
    <span class="whatsnew-art" aria-hidden="true">
      <i v-for="skill in note.capes" :key="skill"><img :src="capeImage(skill)" alt="" referrerpolicy="no-referrer" @error="(e) => (e.target.style.visibility = 'hidden')" /></i>
    </span>
    <p class="whatsnew-text">
      <small>{{ NOTICE.kicker }}</small>
      <b id="whatsnew-title">{{ note.title }}</b>
      <span>{{ note.text }}</span>
    </p>
    <RouterLink v-if="note.to" class="whatsnew-go" :to="note.to" @click="follow">{{ note.label }}<i aria-hidden="true">→</i></RouterLink>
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
import { useThemeNote } from '@/composables/useThemeNote'
import { useTwinNotice } from '@/composables/useTwinNotice'
import { useDiscordBotNotice } from '@/composables/useDiscordBotNotice'
import { capeImage } from '@/utils/capeImage'
import { track } from '@/utils/analytics'

// Not on pages with one job to do (signing in, restoring, Wrapped, a share card) or the owner's admin pages.
const QUIET = ['login', 'signup', 'forgotPassword', 'resetPassword', 'verifyEmail', 'restore', 'unsubscribe', 'clanJoin', 'wrapped', 'wrappedLanding', 'weeklyShareCard']

const route = useRoute()
const { pending, dismiss } = useFeatureNotice()
// The OSRS Twins note comes first; this one waits until it has been seen.
const { pending: twinsFirst } = useTwinNotice()
// The Discord bot note comes before both.
const { pending: botFirst } = useDiscordBotNotice()

const wanted = computed(() => pending.value && !twinsFirst.value && !botFirst.value && !!route.name && !QUIET.includes(route.name) && !String(route.name).startsWith('admin'))
const note = useThemeNote(route, wanted)
const show = computed(() => wanted.value && !!note.value)

const told = () => ({ notice: NOTICE.id, page: String(route.name), kind: note.value.kind })
function follow() {
  track('feature_notice_open', told())
  dismiss()
}
function close() {
  track('feature_notice_close', told())
  dismiss()
}
</script>
