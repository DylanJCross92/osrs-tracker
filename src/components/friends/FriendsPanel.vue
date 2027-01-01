<template>
  <section class="frn" aria-label="Friends">
    <div v-if="loading" class="dash-sk" aria-busy="true" aria-label="Loading your friends">
      <p class="sk frn-sk-line">Add a friend and your invite link go here</p>
      <p class="sk frn-sk-row">Friend name and their weekly gain</p>
      <p class="sk frn-sk-row">Friend name and their weekly gain</p>
    </div>
    <p v-else-if="failed" class="acc-empty">Could not load your friends right now. <button type="button" class="btn-text" @click="load">Try again</button></p>

    <template v-else>
      <!-- Adding someone and inviting them take two lines; everything below is room for friends -->
      <div v-if="data.me" class="frn-top">
        <div class="frn-add">
          <PlannerPlayerBox
            v-model:username="typed"
            :player="null"
            :editing="false"
            :looking-up="sending"
            :suggestions="suggestions"
            :show-recent="focused && !typed.trim()"
            placeholder="Add a friend by username"
            @submit="send"
            @pick="pick"
            @focus="focused = true"
            @blur="focused = false"
          >
            <!-- No hint line under the box (its default talks about loading a player); the placeholder says what it is for -->
            <template #hint><span class="frn-nohint">{{ sending ? 'Sending…' : '' }}</span></template>
          </PlannerPlayerBox>
        </div>
        <p v-if="result && result.status !== 'unclaimed'" class="frn-result" role="status">{{ resultText }}</p>
        <p v-else-if="result" class="frn-result" role="status"><b>{{ result.name }}</b> has not claimed a profile yet. Send them your invite link below.</p>

        <div class="frn-invite">
          <code class="frn-url" title="Your invite link">{{ link }}</code>
          <CopyButton class="btn btn-primary frn-sm" :action="copyLink"><ShareIcon name="link" />Copy link</CopyButton>
          <CopyButton class="btn btn-ghost frn-icon" title="Copy a message with the link" aria-label="Copy a message with the link" done-label="" :action="copyMessage"><ShareIcon name="message" /></CopyButton>
          <a class="btn btn-ghost frn-icon" :href="xUrl" target="_blank" rel="noopener" title="Post on X" aria-label="Post on X" @click="sent('x')"><ShareIcon name="x" /></a>
          <button v-if="canNativeShare" class="btn btn-ghost frn-icon" type="button" title="Share" aria-label="Share" @click="nativeShare"><ShareIcon name="share" /></button>
        </div>
      </div>
      <p v-else class="acc-empty">Claim your profile first. <RouterLink :to="{ name: 'players' }">Find your profile</RouterLink></p>

      <section v-if="data.requests.incoming.length" class="frn-part" aria-labelledby="frn-req-h">
        <h3 id="frn-req-h">Requests</h3>
        <ul class="frn-reqs">
          <li v-for="q in data.requests.incoming" :key="q.id">
            <span class="frn-av"><PlayerAvatar :name="q.username" /></span>
            <RouterLink class="frn-name" :to="{ name: 'playerDetail', params: { username: q.username } }">{{ q.displayName }}</RouterLink>
            <button type="button" class="btn btn-primary frn-btn" :disabled="busy === `q${q.id}`" @click="answer(q, true)">Accept</button>
            <button type="button" class="frn-unfriend" :disabled="busy === `q${q.id}`" @click="answer(q, false)">Decline</button>
          </li>
        </ul>
      </section>

      <section v-if="data.requests.outgoing.length" class="frn-part" aria-labelledby="frn-sent-h">
        <h3 id="frn-sent-h">Sent</h3>
        <ul class="frn-reqs">
          <li v-for="q in data.requests.outgoing" :key="q.id">
            <span class="frn-av"><PlayerAvatar :name="q.username" /></span>
            <RouterLink class="frn-name" :to="{ name: 'playerDetail', params: { username: q.username } }">{{ q.displayName }}</RouterLink>
            <span class="frn-ask">waiting</span>
            <button type="button" class="frn-unfriend" :disabled="busy === `q${q.id}`" @click="takeBack(q)">Cancel</button>
          </li>
        </ul>
      </section>

      <section class="frn-part" aria-labelledby="frn-week-h">
        <h3 id="frn-week-h">Friends <small v-if="data.friends.length">{{ data.friends.length }}</small></h3>
        <ol v-if="data.friends.length" class="frn-list">
          <li v-for="f in data.friends" :key="f.username" class="frn-row">
            <span class="frn-av"><PlayerAvatar :name="f.username" /></span>
            <RouterLink class="frn-name" :to="{ name: 'playerDetail', params: { username: f.username }, query: f.mode === 'hardcore' ? { mode: 'hardcore' } : {} }">{{ f.displayName }}</RouterLink>
            <span class="frn-xp" :class="{ 'is-zero': !f.weekGain }" title="Overall XP gained in the last 7 days">{{ f.weekGain ? `+${formatXp(f.weekGain)} XP` : 'No gains yet' }}</span>
            <button type="button" class="frn-unfriend" :title="`End the friendship (${f.displayName} is not told)`" :aria-label="`Unfriend ${f.displayName}`" :disabled="busy === f.username" @click="unfriend(f)">Unfriend</button>
          </li>
        </ol>
        <p v-else class="acc-empty">No friends yet.</p>
        <RouterLink v-if="data.friends.length" class="frn-compare" :to="{ name: 'friendsCompare' }" @click="track('friends_compare_click')">Compare skills with your friends <span aria-hidden="true">→</span></RouterLink>
        <p v-if="data.invited.waiting" class="frn-fine">{{ data.invited.waiting === 1 ? '1 friend has' : `${data.invited.waiting} friends have` }} signed up and not claimed yet.</p>
      </section>
    </template>
  </section>
</template>

<script setup>
import '@/assets/css/friends.css'
import CopyButton from '@/components/CopyButton.vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import ShareIcon from '@/components/ShareIcon.vue'
import PlannerPlayerBox from '@/components/planner/PlannerPlayerBox.vue'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { friendsApi } from '@/api/friends'
import { useFriends } from '@/composables/useFriends'
import { playersApi } from '@/api/players'
import { ApiError } from '@/api/client'
import { useToast } from '@/composables/useToast'
import { formatXp } from '@/utils/osrsSkills'
import { inviteText, inviteUrl } from '@/utils/invite'
import { track } from '@/utils/analytics'

const { showToast } = useToast()

const { data, loading, failed, load, as } = useFriends()
const busy = ref('')
// Opening the window shows what the home page already has, and refreshes it quietly.
onMounted(() => load({ quiet: true }))

const link = computed(() => (data.value.me ? inviteUrl(data.value.me.username, data.value.me.mode) : ''))
const text = inviteText()
const xUrl = computed(() => `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(link.value)}&hashtags=OSRS,OldSchoolRuneScape`)
const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'
// `item` is whose invite link it is, so the owner's Sharing page can say how many people each person's link brought.
const sent = (method) => track('invite_share', { method, source: 'friends_window', item: data.value.me?.username })

async function copy(value, done) {
  try {
    await navigator.clipboard.writeText(value)
    showToast(done)
    return true
  } catch {
    showToast('Could not copy, select the text and copy it by hand.')
    return false
  }
}
function copyLink() {
  sent('copy_link')
  return copy(link.value, 'Invite link copied! Send it to a friend.')
}
function copyMessage() {
  sent('copy_message')
  return copy(`${text} ${link.value}`, 'Message copied!')
}
async function nativeShare() {
  sent('native')
  try {
    await navigator.share({ title: 'Join me on TickGains', text, url: link.value })
  } catch {
    // Dismissed by the user, nothing to do.
  }
}

// --- adding a friend by name: the site's usual name box, with the same typeahead among tracked players ---
const typed = ref('')
const focused = ref(false)
const sending = ref(false)
const suggestions = ref([])
const result = ref(null)
let suggestTimer = null
// The name just picked from the list or sent: filling the box with it must not search again and bring the list back.
let settled = ''
watch(typed, (q) => {
  clearTimeout(suggestTimer)
  const term = (q || '').trim()
  if (term && term.toLowerCase() === settled) {
    suggestions.value = []
    return
  }
  settled = ''
  if (term.length < 2) {
    suggestions.value = []
    return
  }
  suggestTimer = setTimeout(async () => {
    try {
      const rows = await playersApi.search(term)
      if ((typed.value || '').trim() === term && term.toLowerCase() !== settled) suggestions.value = rows
    } catch {
      suggestions.value = []
    }
  }, 250)
})
onBeforeUnmount(() => clearTimeout(suggestTimer))
const resultText = computed(() => {
  const r = result.value
  if (!r) return ''
  const name = r.name
  return {
    sent: `Request sent to ${name}.`,
    accepted: `${name} had already asked you, so you are friends now.`,
    friends: `You and ${name} are already friends.`,
    already_sent: `You already asked ${name}. It is waiting for a reply.`,
  }[r.status] || ''
})
function pick(p) {
  suggestions.value = []
  typed.value = p.displayName || p.username
  send()
}
async function send() {
  const name = typed.value.trim()
  if (!name || sending.value) return
  // A search still waiting to run (or one that comes back late) must not reopen the list over the answer.
  clearTimeout(suggestTimer)
  settled = name.toLowerCase()
  suggestions.value = []
  sending.value = true
  result.value = null
  try {
    const res = await friendsApi.request(name, as())
    data.value = res.list
    result.value = { status: res.status, name: res.name }
    if (res.status === 'sent' || res.status === 'accepted') typed.value = ''
    track('friend_request', { status: res.status })
  } catch (err) {
    showToast(err instanceof ApiError ? err.message : 'Could not send that right now.')
  } finally {
    sending.value = false
  }
}
async function answer(q, accept) {
  busy.value = `q${q.id}`
  try {
    data.value = await (accept ? friendsApi.accept(q.id, as()) : friendsApi.decline(q.id, as()))
    showToast(accept ? `You and ${q.displayName} are now friends.` : 'Request declined.')
    track(accept ? 'friend_accept' : 'friend_decline')
  } catch (err) {
    showToast(err instanceof ApiError ? err.message : 'Could not do that right now.')
    load()
  } finally {
    busy.value = ''
  }
}
async function takeBack(q) {
  busy.value = `q${q.id}`
  try {
    data.value = await friendsApi.cancel(q.id, as())
  } catch (err) {
    showToast(err instanceof ApiError ? err.message : 'Could not do that right now.')
    load()
  } finally {
    busy.value = ''
  }
}

async function unfriend(f) {
  busy.value = f.username
  try {
    data.value = await friendsApi.unlink(f.username, as())
    track('friend_unlinked')
    showToast(`You and ${f.displayName} are no longer friends.`)
  } catch (err) {
    showToast(err instanceof ApiError ? err.message : 'Could not do that right now.')
  } finally {
    busy.value = ''
  }
}
</script>
