<template>
  <div id="appShell" :class="{ 'has-save-bar': saveBar }">
    <SiteHeader />
    <MyPlayerBar />
    <main class="app-main">
      <ResolutionsNotice />
      <DiscordBotNotice />
      <TwinNotice />
      <FeatureNotice />
      <RouterView />
    </main>
    <footer class="app-footer">
      <div class="app-footer-cols">
        <div class="app-footer-about">
          <span class="app-footer-brand">TickGains</span>
          <p>Free OSRS XP tracking, hiscores history and account planning. No sign-up, just your RSN.</p>
          <EmailSignup source="footer" />
        </div>
        <nav v-for="col in footerCols" :key="col.title" :aria-label="col.title" class="app-footer-col">
          <h4>{{ col.title }}</h4>
          <component :is="link.to ? 'RouterLink' : 'a'" v-for="link in col.links" :key="link.label" v-bind="link.to ? { to: link.to } : { href: link.href, target: '_blank', rel: 'noopener' }" @click="track('footer_link', { section: col.title, label: link.label })">{{ link.label }}</component>
        </nav>
      </div>
      <p class="app-footer-note">TickGains is a fan-made tool and is not affiliated with or endorsed by Jagex Ltd. Old School RuneScape is a trademark of Jagex Ltd.</p>
    </footer>
    <GuestSaveBar @visible="(v) => (saveBar = v)" />
    <FeedbackWidget />
    <QuickTools />
    <ToastHost />
    <AppTooltip />
    <PlayerHoverCard />
    <SignInPrompt />
    <AuthModal />
    <ItemModal v-if="modalSlug" :slug="modalSlug" @close="closeItemModal" />
  </div>
</template>

<script setup>
import { track } from '@/utils/analytics'
import { DISCORD_BOT_URL, DISCORD_URL } from '@/config'
import { RUNELITE_PLUGIN } from '@/data/runelitePlugin'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import MyPlayerBar from '@/components/MyPlayerBar.vue'
import ToastHost from '@/components/ToastHost.vue'
import FeatureNotice from '@/components/FeatureNotice.vue'
import TwinNotice from '@/components/TwinNotice.vue'
import DiscordBotNotice from '@/components/DiscordBotNotice.vue'
import ResolutionsNotice from '@/components/ResolutionsNotice.vue'
import AppTooltip from '@/components/AppTooltip.vue'
import PlayerHoverCard from '@/components/PlayerHoverCard.vue'
import AuthModal from '@/components/AuthModal.vue'
import SignInPrompt from '@/components/SignInPrompt.vue'
import ItemModal from '@/components/ItemModal.vue'
import { closeItemModal, modalSlug } from '@/composables/useItemModal'
import FeedbackWidget from '@/components/FeedbackWidget.vue'
import { watchForNewVersion } from '@/composables/useNewVersion'
import { watchRenames } from '@/composables/useRenamedNames'
import QuickTools from '@/components/tools/QuickTools.vue'
import GuestSaveBar from '@/components/guest/GuestSaveBar.vue'
import SiteHeader from '@/components/nav/SiteHeader.vue'
import EmailSignup from '@/components/EmailSignup.vue'
import { initAuth, useAuth } from '@/composables/useAuth'
import { startVisitorPlans } from '@/utils/visitorPlans'
import { initModalScrollLock } from '@/utils/modalScrollLock'
import { ironModeRef } from '@/composables/useAccountType'

const route = useRoute()
// An ironman's pages leave gp figures out (see utils/ironman.js): the class on the page is what hides them.
watch(ironModeRef, (on) => document.documentElement.classList.toggle('iron-mode', on), { immediate: true })
// Whether the signed-out save bar is showing, so the page leaves room for it at the bottom.
const saveBar = ref(false)
// The item popup closes when the page changes underneath it.
watch(() => route.fullPath, closeItemModal)
const { loggedIn } = useAuth()
// Find out right away whether this browser is signed in (the answer also restores saved settings).
initAuth()

// One delegated listener for clicks that appear all over the site: any link to a
// player profile (with the page section it was in) and links that leave the site.
function onDocClick(e) {
  const a = e.target instanceof Element ? e.target.closest('a[href]') : null
  if (!a) return
  const href = a.getAttribute('href') || ''
  if (href.startsWith('/player/')) {
    const holder = a.closest('[id]') || a.closest('section')
    track('player_link_click', { page: String(route.name || ''), section: holder?.id || holder?.classList?.[0] || 'other' })
  } else if (/^https?:\/\//.test(href) && !href.startsWith(window.location.origin)) {
    try {
      track('outbound_click', { host: new URL(href).hostname, page: String(route.name || '') })
    } catch {
      /* ignore malformed links */
    }
  }
}
// While any modal is open the page behind it does not scroll (see utils/modalScrollLock.js).
let stopScrollLock = () => {}
onMounted(() => {
  document.addEventListener('click', onDocClick)
  stopScrollLock = initModalScrollLock()
  startVisitorPlans(() => loggedIn.value)
  watchForNewVersion()
  watchRenames()
})
onBeforeUnmount(() => {
  document.removeEventListener('click', onDocClick)
  stopScrollLock()
})

const footerCols = computed(() => [
  {
    title: 'Track',
    links: [
      { label: 'Start tracking', to: { name: 'players' } },
      { label: 'Features', to: { name: 'players', hash: '#features' } },
      { label: 'How it works', to: { name: 'players', hash: '#how-it-works' } },
      { label: RUNELITE_PLUGIN.live ? 'RuneLite plugin' : 'RuneLite plugin (soon)', to: { name: 'runelitePlugin' } },
    ],
  },
  {
    title: 'Discover',
    links: [
      { label: 'Live activity', to: { name: 'discover', hash: '#live-activity' } },
      { label: 'Leaderboards', to: { name: 'leaderboard' } },
      { label: 'Campfires', to: { name: 'campfires' } },
      { label: 'Compare players', to: { name: 'compare' } },
      { label: 'OSRS Wrapped', to: { name: 'wrappedLanding' } },
      { label: 'Account twin', to: { name: 'twin' } },
      { label: 'Clans', to: { name: 'clans' } },
      { label: 'OSRS bingo maker', to: { name: 'osrsBingo' } },
      { label: 'Import a clan', to: { name: 'clanImport' } },
      { label: 'Clan Wrapped', to: { name: 'clanWrappedLanding' } },
      { label: 'Grand Exchange prices', to: { name: 'items' } },
    ],
  },
  {
    title: 'Plan',
    links: [
      { label: 'Account Planner', to: { name: 'planner' } },
      { label: 'New year resolutions', to: { name: 'resolutions' } },
      { label: 'Skill calculators', to: { name: 'calculators' } },
      { label: 'Item goals', to: { name: 'plannerNew', query: { type: 'items' } } },
      { label: 'Quest & diary tracker', to: { name: 'quests' } },
      { label: 'Quest guides', to: { name: 'questAll' } },
      { label: 'Training methods', to: { name: 'methods' } },
      { label: 'AFK training', to: { name: 'afk' } },
      { label: 'Money making', to: { name: 'moneyMaking' } },
      { label: 'Skill guide maps', to: { name: 'guides' } },
      { label: 'Plan guides', to: { name: 'planGuides' } },
      { label: 'Method comparisons', to: { name: 'comparison' } },
      { label: 'OSRS XP table', to: { name: 'xpTable' } },
      { label: 'Add a skill goal', to: { name: 'planner', hash: '#add-goal' } },
    ],
  },
  {
    title: 'Site',
    links: [
      { label: 'About', to: { name: 'about' } },
      { label: 'Join our Discord', href: DISCORD_URL },
      { label: 'Add the Discord bot', href: DISCORD_BOT_URL },
      { label: 'Release notes', to: { name: 'releaseNotes' } },
      { label: 'Contact', to: { name: 'contact' } },
      { label: 'Privacy', to: { name: 'privacy' } },
      { label: 'Terms', to: { name: 'terms' } },
      loggedIn.value ? { label: 'Your account', to: { name: 'account' } } : { label: 'Log in or sign up', to: { name: 'login' } },
    ],
  },
])
</script>
