import { computed, ref, watch } from 'vue'
import { authApi } from '@/api/auth'
import { claimsApi } from '@/api/claims'
import { followsApi } from '@/api/follows'
import { notificationsApi } from '@/api/notifications'
import { linkAccountData, unlinkAccountData } from '@/utils/accountData'
import { useRivals } from '@/composables/useRivals'
import { useGainPeriod } from '@/composables/useGainPeriod'
import { setAccountInternal } from '@/utils/analytics'
import { meForProfiles } from '@/utils/identity'

// Accounts keep a few preferences (your OSRS name, your rivals, the gain period) so they follow you between devices.
// Everything still works with no account: the same values live in this browser's localStorage as before. When you are
// signed in, changes are also saved to your account, and signing in on a new device brings them back.
const user = ref(null)
const ready = ref(false)
// 'idle' | 'saving' | 'saved' | 'error', for the little status line on the account page.
const syncState = ref('idle')
// Profiles this account owns (verified claims): [{ username, displayName }]. Shown in the account menu.
const profiles = ref([])
// True once the list of profiles this account owns has been read (or there is nothing to read).
const profilesReady = ref(false)
// Claims this account has started and not finished yet (a code is waiting to be sent in game): [{ player, expiresAt }].
const pendingClaims = ref([])
// Claims the site owner let in for now, before the code was checked: [{ player, code, provisionalUntil, lastPingAt }].
const provisionalClaims = ref([])
// Who to message in game to finish a claim.
const claimContact = ref('')
// Things that need this account's attention (see the avatar's red badge): { items, total }.
const notifications = ref({ items: [], unread: 0, total: 0 })

const { me, rivals, setMe } = useRivals()
const { period } = useGainPeriod()

const snapshot = () => ({ me: me.value, rivals: [...rivals.value], gainPeriod: period.value })
let lastSaved = ''
let timer = null

async function push(settings) {
  syncState.value = 'saving'
  try {
    await authApi.saveSettings(settings)
    syncState.value = 'saved'
  } catch {
    syncState.value = 'error'
  }
}

// Server values win where the account has them; anything the account does not have yet is filled from this browser,
// so someone who already set up rivals before signing up keeps them.
function reconcile(settings = {}) {
  const missing = {}
  if (typeof settings.me === 'string') me.value = settings.me
  else if (me.value) missing.me = me.value
  if (Array.isArray(settings.rivals)) rivals.value = settings.rivals
  else if (rivals.value.length) missing.rivals = [...rivals.value]
  if (['day', 'week', 'month'].includes(settings.gainPeriod)) period.value = settings.gainPeriod
  else missing.gainPeriod = period.value
  lastSaved = JSON.stringify(snapshot())
  if (Object.keys(missing).length) push(missing)
}

// Save changes made while signed in, a moment after the last one.
watch(
  [me, rivals, period],
  () => {
    if (!user.value) return
    const now = JSON.stringify(snapshot())
    if (now === lastSaved) return
    clearTimeout(timer)
    syncState.value = 'saving'
    timer = setTimeout(() => {
      lastSaved = now
      push(snapshot())
    }, 600)
  },
  { deep: true },
)

// The claim lists are read often while one is open, so a list that has not changed is left as it is and nothing watching it runs again.
const keep = (target, next) => {
  if (JSON.stringify(target.value) !== JSON.stringify(next)) target.value = next
}

/** While a claim is waiting or only temporary the site owner can change it at any moment, so it is worth reading again. */
export function refreshOpenClaims() {
  if (pendingClaims.value.length || provisionalClaims.value.length) refreshProfiles()
}

/** Someone pressed a notice. One about their claim may be news the page has not read yet. */
export function claimNoticeOpened(type) {
  if (/^claim_/.test(type)) refreshProfiles()
}

/** Reloads the list of profiles this account owns. Quiet on failure, the menu just falls back to the email. */
export async function refreshProfiles() {
  if (!user.value) {
    profiles.value = []
    pendingClaims.value = []
    provisionalClaims.value = []
    profilesReady.value = true
    return
  }
  try {
    const res = await claimsApi.mine()
    keep(profiles, res.claims.filter((c) => c.status === 'verified').map((c) => c.player))
    keep(pendingClaims, res.claims.filter((c) => c.status === 'pending' && !c.expired))
    keep(provisionalClaims, res.claims.filter((c) => c.status === 'verified' && c.provisionalUntil && c.code))
    claimContact.value = res.contact || claimContact.value
    // An account that owns a profile is that profile: a name saved earlier (or by the "I am" button) cannot stay as "you".
    const mine = meForProfiles(profiles.value, me.value)
    if (mine && mine !== me.value) setMe(mine)
  } catch {
    // Keep whatever we had.
  } finally {
    profilesReady.value = true
  }
}

/** Resolves once this browser's sign-in and the profiles the account owns are known (or after a few seconds, whichever is first). */
export function waitForAuth(timeoutMs = 4000) {
  const done = () => ready.value && profilesReady.value
  if (done()) return Promise.resolve()
  return new Promise((resolve) => {
    let stop = () => {}
    const timer = setTimeout(() => {
      stop()
      resolve()
    }, timeoutMs)
    stop = watch([ready, profilesReady], () => {
      if (!done()) return
      clearTimeout(timer)
      stop()
      resolve()
    })
  })
}

/** Asks the server what needs attention. Quiet on failure: the badge just keeps its last value. */
export async function refreshNotifications() {
  if (!user.value) {
    notifications.value = { items: [], unread: 0, total: 0 }
    return
  }
  try {
    notifications.value = await notificationsApi.get()
  } catch {
    // Keep whatever we had.
  }
}

/** Brings the follow list this browser had and the one on the account together (both are kept). */
async function syncFollows() {
  try {
    const { players } = await followsApi.list()
    const seen = new Set()
    const names = []
    for (const n of [...players.map((p) => p.displayName), ...rivals.value]) {
      const k = String(n).toLowerCase()
      if (!k || seen.has(k)) continue
      seen.add(k)
      names.push(n)
    }
    const res = await followsApi.setAll(names)
    rivals.value = res.players.map((p) => p.displayName)
  } catch {
    // Offline or not signed in any more: keep the browser's list as it is.
  }
}

async function setUser(u) {
  user.value = u
  // The site's own admin and owner accounts are not counted in analytics while signed in.
  setAccountInternal(!!u?.roles?.some((r) => r === 'admin' || r === 'owner'))
  profilesReady.value = !u
  if (u) {
    reconcile(u.settings)
    refreshProfiles()
    refreshNotifications()
    await syncFollows()
    // Planner plans, recent searches and similar data follow the account. Awaited so a screen opened right after
    // signing in already sees them.
    await linkAccountData()
  } else {
    profiles.value = []
    notifications.value = { items: [], unread: 0, total: 0 }
  }
}

/** Called once when the app starts: finds out whether this browser is already signed in. */
let starting = null
export function initAuth() {
  if (!starting) {
    starting = authApi
      .me()
      .then((res) => setUser(res?.user || null))
      .catch(() => {})
      .finally(() => (ready.value = true))
  }
  return starting
}

/** Creates the account. It does not sign anyone in: the email has to be confirmed first. Returns { email, emailSent }. */
export async function signUp({ email, password, confirmPassword, newsletter, website }) {
  const res = await authApi.signup({ email, password, confirmPassword, newsletter, website, settings: snapshot() })
  // On a developer's own machine the server confirms the account and signs it in at once (no email can be sent there).
  if (res.signedIn && res.user) await setUser(res.user)
  return res
}

/** Uses the link from the confirmation email, which also signs the person in. */
export async function confirmEmail(token) {
  const res = await authApi.verify(token)
  await setUser(res.user)
  return res.user
}

export async function logIn(email, password) {
  const res = await authApi.login(email, password)
  await setUser(res.user)
  return res.user
}

export async function resetPassword(token, password) {
  const res = await authApi.reset(token, password)
  await setUser(res.user)
  return res.user
}

export async function logOut() {
  try {
    await authApi.logout()
  } finally {
    clearTimeout(timer)
    user.value = null
    setAccountInternal(false)
    profiles.value = []
    notifications.value = { items: [], unread: 0, total: 0 }
    syncState.value = 'idle'
    // Leave nothing of this account behind on a shared computer: back to the defaults.
    me.value = ''
    rivals.value = []
    period.value = 'week'
    unlinkAccountData()
    lastSaved = ''
  }
}

/** Resolves once the first "who is signed in?" answer is back, so route guards do not flash the wrong page. */
export const authReady = () => initAuth()

export function useAuth() {
  const isAdmin = computed(() => !!user.value?.roles?.some((r) => r === 'admin' || r === 'owner'))
  return { user, ready, loggedIn: computed(() => !!user.value), isAdmin, syncState, profiles, pendingClaims, provisionalClaims, claimContact, profilesReady, notifications }
}
