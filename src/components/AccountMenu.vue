<template>
  <div v-if="ready" class="acct" :class="{ 'is-in': loggedIn }">
    <template v-if="!loggedIn">
      <RouterLink class="btn btn-ghost acct-login" :to="{ name: 'login', query: nextQuery }">Log in</RouterLink>
      <RouterLink class="btn btn-primary acct-signup" :to="{ name: 'signup', query: nextQuery }" @click="track('sign_up_click', { where: 'header' })">Sign up</RouterLink>
    </template>
    <template v-else>
    <NotificationBell />
    <div ref="rootEl" class="acct-wrap" data-no-player-card>
      <button type="button" class="acct-avatar" :aria-expanded="open" aria-haspopup="menu" :aria-label="`Account menu for ${user.email}`" @click="toggle" @keydown.esc="open = false"><PlayerAvatar v-if="selectedProfile" :name="selectedProfile.username" /><template v-else>{{ initial }}</template></button>
      <div v-if="open" class="acct-menu" role="menu">
        <div v-if="profiles.length" class="acct-profiles" role="group" :aria-label="profiles.length > 1 ? 'Switch profile' : 'Your profile'">
          <p class="acct-profiles-h">{{ profiles.length > 1 ? 'Switch profile' : 'Your profile' }}</p>
          <button v-for="p in menuProfiles" :key="p.username" type="button" class="acct-profile" :class="{ on: isSelected(p) }" role="menuitemradio" :aria-checked="isSelected(p)" :title="isSelected(p) ? 'Selected on every page' : `Switch to ${p.displayName}`" @click="pickProfile(p)">
            <span class="acct-pav"><PlayerAvatar :name="p.username" /></span>
            <span class="acct-pname">{{ p.displayName }}</span>
            <span v-if="isDefault(p) && profiles.length > 1" class="acct-pdef">Default</span>
            <svg v-if="isSelected(p)" class="acct-pcheck" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          </button>
        </div>
        <p v-else class="acct-email" :title="user.email">{{ user.email }}</p>
        <RouterLink class="acct-item" role="menuitem" :to="{ name: 'account' }" @click="open = false">My account<span v-if="countOf('claim_code')" class="acct-count" :aria-label="`${countOf('claim_code')} to finish`">{{ countOf('claim_code') }}</span></RouterLink>
        <RouterLink class="acct-item" role="menuitem" :to="{ name: 'myClans' }" @click="open = false">My clans<span v-if="clanRequests" class="acct-count" :aria-label="`${clanRequests} requests to answer`">{{ clanRequests }}</span></RouterLink>
        <RouterLink v-if="isAdmin" class="acct-item" role="menuitem" :to="{ name: 'adminClaims' }" @click="open = false">Profile claims<span v-if="countOf('claims_waiting')" class="acct-count" :aria-label="`${countOf('claims_waiting')} waiting`">{{ countOf('claims_waiting') }}</span></RouterLink>
        <template v-if="isAdmin">
          <button class="acct-item acct-sub-toggle" type="button" role="menuitem" aria-haspopup="true" :aria-expanded="adminOpen" @click="adminOpen = !adminOpen">
            Admin
            <svg class="acct-sub-chev" :class="{ 'is-open': adminOpen }" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
          </button>
          <div v-if="adminOpen" class="acct-sub" role="group" aria-label="Admin">
            <RouterLink class="acct-item" role="menuitem" :to="{ name: 'adminStats' }" @click="open = false">Statistics</RouterLink>
            <RouterLink class="acct-item" role="menuitem" :to="{ name: 'adminUsers' }" @click="open = false">User Management</RouterLink>
            <RouterLink class="acct-item" role="menuitem" :to="{ name: 'adminPlayers' }" @click="open = false">Player Management</RouterLink>
            <RouterLink class="acct-item" role="menuitem" :to="{ name: 'adminPlans' }" @click="open = false">Player plans</RouterLink>
          </div>
        </template>
        <button class="acct-item" type="button" role="menuitem" @click="doLogout">Log out</button>
      </div>
    </div>
    </template>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import NotificationBell from '@/components/NotificationBell.vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import { chooseProfile, logOut, refreshNotifications, refreshOpenClaims, refreshProfiles, useAuth } from '@/composables/useAuth'
import { track } from '@/utils/analytics'

const { user, ready, loggedIn, isAdmin, profiles, profilesReady, selectedProfile, defaultProfileChoice, notifications } = useAuth()
const route = useRoute()
const router = useRouter()
const open = ref(false)
// The Admin group inside the menu; it opens by itself when you are on one of its pages.
const ADMIN_PAGES = ['adminStats', 'adminUsers', 'adminPlayers', 'adminPlans']
const adminOpen = ref(false)
const rootEl = ref(null)

// The button shows the selected profile's picture (its own photo if the owner uploaded one, else its generated face); the email's initial until the account owns a profile.
const isSelected = (p) => selectedProfile.value?.username === p.username
const isDefault = (p) => defaultProfileChoice.value?.username === p.username
// The default profile is always first; the rest keep the order they were claimed in.
const menuProfiles = computed(() => {
  const d = defaultProfileChoice.value?.username
  return [...profiles.value].sort((a, b) => (b.username === d) - (a.username === d))
})
// Picking a profile selects it everywhere on the site; the menu stays open so the change is seen.
function pickProfile(p) {
  if (isSelected(p)) return
  chooseProfile(p.username)
  track('profile_switched')
}
const initial = computed(() => (user.value?.email || '?').charAt(0).toUpperCase())
// Log in from a profile and come back to that profile.
const nextQuery = computed(() => (['login', 'signup', 'forgotPassword', 'resetPassword', 'verifyEmail'].includes(route.name) ? undefined : { next: route.fullPath }))

// How many notifications of one kind there are, for the little red number on the matching menu item.
const clanRequests = computed(() => countOf('clan_request') + countOf('clan_requests'))
const countOf = (type) => notifications.value.items.filter((n) => n.type === type).reduce((sum, n) => sum + n.count, 0)

// Opening the menu also checks for a newly approved claim, so the profile name shows up without a reload.
function toggle() {
  open.value = !open.value
  if (open.value) {
    adminOpen.value = ADMIN_PAGES.includes(route.name)
    refreshProfiles()
    refreshNotifications()
  }
}

async function doLogout() {
  open.value = false
  try {
    await logOut()
    track('logout')
  } finally {
    // Leave pages that need an account.
    if (route.meta?.requiresAuth) router.replace({ name: 'players' })
  }
}

const onDoc = (e) => {
  if (open.value && rootEl.value && !rootEl.value.contains(e.target)) open.value = false
}
// The badge stays close to live: the notices are checked every few seconds while the tab is visible, and straight away when it comes back into view,
// the window is clicked back into or the page changes. An open claim is read every minute, so temporary access given to someone with the site
// already open shows up without a reload.
const NOTICE_MS = 15_000
const HIDDEN_NOTICE_MS = 60_000
const SOON_MS = 5_000
const watching = () => loggedIn.value && document.visibilityState === 'visible'
let checked = 0
const checkNotices = () => {
  if (!watching()) return
  checked = Date.now()
  refreshNotifications()
}
// For the extra moments, which can come in a rush: not again if it has only just been asked.
const checkNoticesSoon = () => {
  if (Date.now() - checked >= SOON_MS) checkNotices()
}
const checkClaims = () => {
  if (watching()) refreshOpenClaims()
}
// A tab left in the background is checked once a minute, so the number in its title is current.
const checkHidden = () => {
  if (loggedIn.value && document.visibilityState === 'hidden') refreshNotifications({ background: true })
}
const onShown = () => {
  checkNotices()
  checkClaims()
}
watch(() => route.path, checkNoticesSoon)
let noticeTimer = null
let claimTimer = null
let hiddenTimer = null
onMounted(() => {
  document.addEventListener('click', onDoc)
  document.addEventListener('visibilitychange', onShown)
  window.addEventListener('focus', checkNoticesSoon)
  noticeTimer = setInterval(checkNotices, NOTICE_MS)
  claimTimer = setInterval(checkClaims, 60_000)
  hiddenTimer = setInterval(checkHidden, HIDDEN_NOTICE_MS)
})
onBeforeUnmount(() => {
  document.removeEventListener('click', onDoc)
  document.removeEventListener('visibilitychange', onShown)
  window.removeEventListener('focus', checkNoticesSoon)
  clearInterval(noticeTimer)
  clearInterval(claimTimer)
  clearInterval(hiddenTimer)
})
</script>
