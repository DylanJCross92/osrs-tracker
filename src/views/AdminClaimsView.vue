<template>
  <div class="cl">
    <header class="cl-head">
      <h1>Profile claims</h1>
      <p>{{ cards.length ? `${cards.length} waiting for a code check` : 'Nothing waiting right now' }}</p>
    </header>

    <p v-if="done" class="cl-banner is-ok" role="status"><span aria-hidden="true">✓</span> {{ done }}</p>
    <p v-if="error && !openId" class="cl-banner is-error" role="alert">{{ error }}</p>

    <section class="cl-list" aria-label="Claims waiting">
      <p v-if="loading" class="cl-empty">Loading…</p>
      <p v-else-if="!cards.length" class="cl-empty">No requests waiting. New claims show up here, and as a red number on your avatar.</p>

      <article v-for="c in cards" :key="c.id" class="cl-card" :class="{ 'is-open': openId === c.id, 'is-expired': c.expired, 'is-temp': c.provisionalUntil }">
        <div class="cl-row">
          <div class="cl-who">
            <RouterLink class="cl-name" :to="{ name: 'playerDetail', params: { username: c.player.username } }" target="_blank">{{ c.player.displayName }}</RouterLink>
            <span class="cl-meta">{{ c.email }} · {{ c.provisionalUntil ? `let in ${ago(c.decidedAt || c.createdAt)}` : c.expired ? 'expired' : `started ${ago(c.createdAt)}` }}</span>
            <span v-if="c.provisionalUntil" class="cl-temp" :class="{ 'is-low': daysLeft(c) <= 1 }">Using it for now · {{ leftText(c) }} (until {{ stamp(c.provisionalUntil) }}). Needs the code check.</span>
            <span v-if="!c.expired && presence(c)" class="cl-presence" :class="`is-${presence(c).kind}`">{{ presence(c).text }}</span>
            <dl v-if="!c.expired && !c.provisionalUntil" class="cl-times" aria-label="When this claim was started, reminded and closes">
              <div v-for="t in times(c)" :key="t.label"><dt>{{ t.label }}</dt><dd :class="t.cls">{{ t.value }}</dd></div>
            </dl>
          </div>
          <div v-if="openId !== c.id" class="cl-actions">
            <button class="btn btn-primary" type="button" :disabled="c.expired && !c.provisionalUntil" @click="startVerify(c)">Verify</button>
            <button v-if="!c.provisionalUntil" class="btn btn-ghost" type="button" :disabled="granting === c.id" title="Lets them use the profile now, for a few days, before you have checked their code. You can still verify it with the code any time." @click="grant(c)">{{ granting === c.id ? 'Letting in…' : `Let in for ${PROVISIONAL_DAYS} days` }}</button>
            <button v-else class="btn btn-ghost" type="button" :disabled="granting === c.id" title="Adds 3 more days to the end date" @click="grant(c)">Extend {{ PROVISIONAL_DAYS }} days</button>
            <button class="btn btn-ghost cl-msg-btn" type="button" :aria-expanded="chatId === c.id" title="Write to them to agree a time to meet in game" @click="toggleChat(c)">
              Messages<span v-if="c.unread" class="cl-msg-count" :aria-label="`${c.unread} unread`">{{ c.unread }}</span><span v-else-if="c.messageCount" class="cl-msg-n">({{ c.messageCount }})</span>
            </button>
            <button class="btn-text cl-reject" type="button" @click="c.provisionalUntil ? revoke(c) : reject(c)">{{ c.provisionalUntil ? 'Take back' : 'Reject' }}</button>
          </div>
        </div>

        <form v-if="openId === c.id" class="cl-verify" novalidate @submit.prevent="approve(c)">
          <p class="cl-check">Check that the in-game message came from <b>{{ c.player.displayName }}</b>, then enter the code it contained.</p>
          <div class="cl-verify-row">
            <input v-model="code" class="cl-code-input" type="text" maxlength="9" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Code" aria-label="Code from the in-game message" data-1p-ignore />
            <button class="btn btn-primary" type="submit" :disabled="busy || !code.trim()">{{ busy ? 'Checking…' : 'Approve' }}</button>
            <button class="btn btn-ghost" type="button" :disabled="busy" @click="close">Cancel</button>
          </div>
          <p v-if="error" class="cl-error" role="alert">{{ error }}</p>
        </form>
        <ClaimChat v-if="chatId === c.id" mode="owner" :claim-id="c.id" :other-name="c.player.displayName" @read="markRead(c)" @sent="c.messageCount = (c.messageCount || 0) + 1" />
      </article>
    </section>

    <details class="cl-verified">
      <summary>Verified owners <span class="cl-count">{{ data.verified.length }}</span></summary>
      <p v-if="!data.verified.length" class="cl-empty">No claimed profiles yet.</p>
      <ul v-else>
        <li v-for="c in data.verified" :key="c.id">
          <RouterLink class="cl-name" :to="{ name: 'playerDetail', params: { username: c.player.username } }">{{ c.player.displayName }}</RouterLink>
          <span class="cl-meta">{{ c.email }}</span>
          <button class="btn-text cl-reject" type="button" @click="revoke(c)">Revoke</button>
        </li>
      </ul>
    </details>

    <ConfirmDelete v-if="ask" open :title="ask.title" :name="ask.name" :text="ask.text" :confirm-label="ask.confirmLabel" :cancel-label="ask.cancelLabel" :primary="ask.primary" @cancel="ask = null" @confirm="runAsk" />
  </div>
</template>

<script setup>
import '@/assets/css/admin-claims.css'
import '@/assets/css/admin-claims+dashboard+player-detail.css'
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import ClaimChat from '@/components/claims/ClaimChat.vue'
import ConfirmDelete from '@/components/ConfirmDelete.vue'
import { ApiError } from '@/api/client'
import { claimsApi } from '@/api/claims'
import { profilePageApi } from '@/api/profilePage'
import { refreshNotifications } from '@/composables/useAuth'
import { setPageMeta } from '@/utils/pageMeta'
import { track } from '@/utils/analytics'
import { describeWindow } from '@/utils/claimWindow'

setPageMeta({ title: 'Profile claims', description: 'Verify profile claims.', path: '/admin/claims', noindex: true })

const PROVISIONAL_DAYS = 3
const data = reactive({ pending: [], provisional: [], verified: [], emailing: false })
// Claims waiting for the code check: new ones first, then the ones already let in for now (closest to ending first).
const cards = computed(() => [...data.pending, ...[...data.provisional].sort((a, b) => new Date(a.provisionalUntil) - new Date(b.provisionalUntil))])
const granting = ref(null)
// The claim whose conversation is open, if any.
const chatId = ref(null)
const toggleChat = (c) => (chatId.value = chatId.value === c.id ? null : c.id)
// Opening a thread reads it, so its red number goes (the page's own copy, no reload needed).
const markRead = (c) => {
  if (c.unread) {
    c.unread = 0
    refreshNotifications()
  }
}
// The site's own confirmation window instead of the browser's: { title, name, text, confirmLabel, cancelLabel, primary, run }.
const ask = ref(null)
function runAsk() {
  const run = ask.value?.run
  ask.value = null
  run?.()
}
const loading = ref(true)
const openId = ref(null)
const code = ref('')
const error = ref('')
const done = ref('')
const busy = ref(false)

const message = (err) => (err instanceof ApiError ? err.message : 'Something went wrong, please try again.')
function ago(iso) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000)
  if (days <= 0) return 'today'
  return days === 1 ? 'yesterday' : `${days} days ago`
}

const daysLeft = (c) => (new Date(c.provisionalUntil).getTime() - Date.now()) / 86_400_000
function leftText(c) {
  const d = daysLeft(c)
  if (d <= 0) return 'ends any moment'
  if (d < 1) return `${Math.max(1, Math.round(d * 24))} h left`
  return `${Math.ceil(d)} ${Math.ceil(d) === 1 ? 'day' : 'days'} left`
}

// "Nov 21, 3:25 PM EST": date and time in the viewer's own zone.
const stamp = (iso) => new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short' })
const HOUR = 3_600_000
// When the claim was started, when its closing email goes (or went), and when it closes. Until email is set up with the site's
// own sender no email goes out and a claim keeps its usual time; after the email it closes 48 hours later.
function times(c) {
  const out = [{ label: 'Started', value: stamp(c.createdAt) }]
  if (c.expiryEmailAt) {
    out.push({ label: 'Reminder email', value: `Sent ${stamp(c.expiryEmailAt)}`, cls: 'is-done' })
    out.push({ label: 'Closes', value: stamp(c.expiresAt) })
  } else if (data.emailing) {
    out.push({ label: 'Reminder email', value: new Date(c.emailDueAt).getTime() > Date.now() ? `Due ${stamp(c.emailDueAt)}` : 'Due now, sends within the hour' })
    out.push({ label: 'Closes', value: `About ${stamp(new Date(Math.max(Date.now(), new Date(c.emailDueAt).getTime()) + 48 * HOUR))}, 48 hours after the email` })
  } else {
    out.push({ label: 'Reminder email', value: 'Not sending yet (email is not set up)', cls: 'is-off' })
    out.push({ label: 'Closes', value: stamp(c.expiresAt) })
  }
  return out
}

// Whether the player said they would be in game, and whether they have just pinged: the cue to log on.
function presence(c) {
  const now = Date.now()
  const ping = c.lastPingAt ? now - new Date(c.lastPingAt).getTime() : null
  if (ping != null && ping < 30 * 60_000) return { kind: 'now', text: `In game now, pinged ${Math.max(1, Math.round(ping / 60_000))} min ago` }
  if (c.onlineFrom && c.onlineUntil) {
    if (new Date(c.onlineUntil).getTime() < now) return { kind: 'past', text: `Said they would be online ${describeWindow(c.onlineFrom, c.onlineUntil)} (over)` }
    const live = new Date(c.onlineFrom).getTime() <= now
    return { kind: live ? 'now' : 'soon', text: `${live ? 'Online now: ' : 'Online '}${describeWindow(c.onlineFrom, c.onlineUntil)}` }
  }
  return null
}

async function load() {
  try {
    const overview = await claimsApi.admin.overview()
    const rank = (c) => (presence(c)?.kind === 'now' ? 0 : presence(c)?.kind === 'soon' ? 1 : 2)
    overview.pending.sort((a, b) => rank(a) - rank(b))
    Object.assign(data, overview)
    refreshNotifications()
  } finally {
    loading.value = false
  }
}
onMounted(load)

function startVerify(c) {
  openId.value = c.id
  code.value = ''
  error.value = ''
  done.value = ''
  nextTick(() => document.querySelector('.cl-code-input')?.focus())
}
function close() {
  openId.value = null
  code.value = ''
  error.value = ''
}

// The code has to belong to this very request, so typing another person's code on the wrong row never approves it.
async function approve(c) {
  if (busy.value || !code.value.trim()) return
  busy.value = true
  error.value = ''
  try {
    const { claim: found } = await claimsApi.admin.lookup(code.value)
    if (found.id !== c.id) {
      error.value = `That code belongs to a different request (${found.player.displayName}). Check the name on the in-game message.`
      return
    }
    const { claim, emailed } = await claimsApi.admin.approve(code.value)
    done.value = `${claim.player.displayName} now belongs to ${claim.email}. ${emailed ? 'They have been emailed.' : 'The email to them could not be sent, so let them know yourself.'}`
    track('claim_approved')
    close()
    await load()
  } catch (err) {
    error.value = message(err)
  } finally {
    busy.value = false
  }
}

function grant(c) {
  if (granting.value) return
  if (c.provisionalUntil) return doGrant(c)
  ask.value = {
    title: `Let ${c.player.displayName} in for now?`,
    name: c.email,
    text: `can use ${c.player.displayName} for ${PROVISIONAL_DAYS} days before you check their code. You can still verify it with the code any time, and it ends by itself if the code is never checked.`,
    confirmLabel: `Let in for ${PROVISIONAL_DAYS} days`,
    cancelLabel: 'Not yet',
    primary: true,
    run: () => doGrant(c),
  }
}
async function doGrant(c) {
  const extend = Boolean(c.provisionalUntil)
  granting.value = c.id
  error.value = ''
  try {
    const { claim } = await claimsApi.admin.grant(c.id)
    done.value = `${c.player.displayName} is ${extend ? 'extended' : 'theirs for now'} until ${stamp(claim.provisionalUntil)}. Verify it with their code when you can.`
    track(extend ? 'claim_extended' : 'claim_granted')
    if (openId.value === c.id) close()
    await load()
  } catch (err) {
    error.value = message(err)
  } finally {
    granting.value = null
  }
}

function reject(c) {
  ask.value = { title: 'Reject this claim?', name: c.email, text: `will lose their claim on ${c.player.displayName}. They can start again from the profile page.`, confirmLabel: 'Reject', cancelLabel: 'Keep it', run: () => doReject(c) }
}
async function doReject(c) {
  try {
    await claimsApi.admin.reject(c.id)
    if (openId.value === c.id) close()
    await load()
  } catch (err) {
    error.value = message(err)
  }
}

function resetPage(c) {
  ask.value = { title: 'Remove their custom content?', name: c.player.displayName, text: 'loses the picture, bio, links and status they added. This cannot be undone.', confirmLabel: 'Remove', cancelLabel: 'Keep it', run: () => doResetPage(c) }
}
async function doResetPage(c) {
  try {
    await profilePageApi.adminReset(c.player.username)
    done.value = `${c.player.displayName}'s custom content was removed.`
  } catch (err) {
    error.value = message(err)
  }
}

function revoke(c) {
  ask.value = { title: 'Take this profile back?', name: c.player.displayName, text: `will be taken away from ${c.email} and become unclaimed.`, confirmLabel: 'Take it back', cancelLabel: 'Keep it', run: () => doRevoke(c) }
}
async function doRevoke(c) {
  try {
    await claimsApi.admin.revoke(c.id)
    await load()
  } catch (err) {
    error.value = message(err)
  }
}
</script>
