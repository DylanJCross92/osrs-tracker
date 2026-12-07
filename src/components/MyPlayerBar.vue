<template>
  <aside v-if="show" ref="bar" class="mpb" aria-label="Your player">
    <div class="mpb-in">
      <div class="mpp-wrap mpb-who">
        <PlayerAvatar v-if="ownName" class="mpb-av" :name="ownName" />
        <div class="mpb-id">
          <p class="mpb-text">
            <template v-if="ownName"><span class="mpb-lead">Browsing as</span> <b>{{ ownName }}</b></template>
            <template v-else>Who are you playing?</template>
          </p>
          <p v-if="ownName && info" class="mpb-stats">
            <span>Overall {{ info.overallLevel?.toLocaleString('en-US') }}</span>
            <span v-if="info.weekGain > 0" class="mpb-gain">+{{ formatXp(info.weekGain) }} this week</span>
          </p>
        </div>
        <button type="button" class="mpb-change" aria-haspopup="dialog" :aria-expanded="open" @click="open = !open">{{ ownName ? 'Change' : 'Set your player' }}</button>
        <button v-if="ownName" type="button" class="mpb-not" title="Forget this player in this browser" @click="notMe">Not you?</button>
        <MyPlayerPicker v-if="open" class="mpb-pop" :show-other="false" @pick="open = false" @close="open = false" />
      </div>
      <RouterLink v-if="ownName || !loggedIn" class="mpb-cta" :to="ctaTo" @click="track(loggedIn ? 'claim_click' : 'sign_up_click', { where: 'player_bar' })">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4z" /></svg>
        <b>{{ ownName ? `Claim ${ownName}` : 'Make it yours' }}</b><span class="mpb-free">Free</span>
        <i aria-hidden="true">→</i>
      </RouterLink>
    </div>
  </aside>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import MyPlayerPicker from '@/components/MyPlayerPicker.vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import { useAuth } from '@/composables/useAuth'
import { useRivals } from '@/composables/useRivals'
import { useMyPlayer } from '@/composables/useMyPlayer'
import { playersApi } from '@/api/players'
import { formatXp } from '@/utils/osrsSkills'
import { sameName } from '@/utils/sameName'
import { track } from '@/utils/analytics'

// A slim line under the header for anyone who has not claimed a profile: who the site is treating as them ("Browsing as ..."), a way to change that,
// and the reason to sign up (or claim). People who own profiles switch between them from the account menu instead, so it is hidden for them.
// Not on pages with one job to do.
const QUIET = ['login', 'signup', 'forgotPassword', 'resetPassword', 'verifyEmail', 'restore', 'unsubscribe', 'clanJoin', 'wrapped', 'wrappedLanding', 'weeklyShareCard']
const route = useRoute()
const { ready, loggedIn, profilesReady } = useAuth()
const { ownName, hasClaims } = useMyPlayer()
const open = ref(false)

// "Not you?": forget the saved player in this browser, so the site asks again.
const { clearMe } = useRivals()
function notMe() {
  clearMe()
  open.value = false
  track('player_bar_not_me')
}

// A few facts about the player, so the bar shows who is being browsed rather than only a name.
const info = ref(null)
watch(
  ownName,
  async (name) => {
    info.value = null
    if (!name) return
    try {
      const rows = await playersApi.search(name)
      if (sameName(ownName.value, name)) info.value = rows.find((r) => sameName(r.displayName, name) || sameName(r.username, name)) || null
    } catch {
      info.value = null
    }
  },
  { immediate: true },
)

const ctaTo = computed(() => (loggedIn.value && ownName.value ? { name: 'playerDetail', params: { username: ownName.value } } : { name: 'signup', query: { next: route.fullPath } }))

const show = computed(
  () => ready.value && (!loggedIn.value || profilesReady.value) && !hasClaims.value && !QUIET.includes(route.name) && !String(route.name || '').startsWith('admin'),
)
const bar = ref(null)

// The bar sticks right under the header. Whatever else sticks to the top of a page (--topbar-h) must sit below both, so the header's own height goes into
// --header-h and the two together into --topbar-h.
let watching = null
function measure() {
  const head = document.querySelector('.app-topbar')?.offsetHeight || 0
  const root = document.documentElement.style
  root.setProperty('--header-h', `${head}px`)
  root.setProperty('--topbar-h', `${head + (bar.value?.offsetHeight || 0)}px`)
}
function watchSizes() {
  watching?.disconnect()
  if (typeof ResizeObserver === 'undefined') return measure()
  watching = new ResizeObserver(measure)
  const head = document.querySelector('.app-topbar')
  if (head) watching.observe(head)
  if (bar.value) watching.observe(bar.value)
  measure()
}
onMounted(watchSizes)
watch(show, () => nextTick(watchSizes))
onBeforeUnmount(() => watching?.disconnect())
</script>
