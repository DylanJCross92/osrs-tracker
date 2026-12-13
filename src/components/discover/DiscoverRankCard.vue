<template>
  <!-- Where your own player, or one you looked up, stands among everyone tracked. `compact` is a picture and name that opens the same on
       hover (a mouse) or a press, and stays open once pressed. -->
  <div
    v-if="!failed"
    ref="root"
    class="dsc-rank"
    :class="{ 'is-chip': compact }"
    @pointerenter="hover($event, true)"
    @pointerleave="hover($event, false)"
    @focusout="focusLeft"
    @keydown.esc="escape"
  >
    <button v-if="compact" ref="chip" type="button" class="dsc-chip" :aria-expanded="open" :aria-controls="panelId" @click="press">
      <span class="dsc-chip-av" aria-hidden="true"><PlayerAvatar :name="username" /></span>
      <span class="dsc-chip-text">
        <span class="dsc-chip-name">{{ shownName }}</span>
        <span v-if="chipRank" class="dsc-chip-rank">#{{ n(chipRank.rank) }} {{ chipRank.word }}</span>
      </span>
      <svg class="dsc-chip-caret" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
    </button>
    <section v-show="!compact || open" :id="panelId" class="dsc-me" :class="{ 'dsc-sk': !ready, 'dsc-pop': compact }" :aria-label="mine ? 'Your rank' : `${shownName}'s rank`" aria-live="polite" :aria-busy="!ready">
      <div class="dsc-me-top">
        <span v-if="compact" class="dsc-me-tag">Your rank {{ when.word }}</span>
        <div v-else class="dsc-me-who">
          <RouterLink class="dsc-me-av" :to="profileTo" :aria-label="`Open ${shownName}'s profile`" @click="visit"><PlayerAvatar :name="username" /></RouterLink>
          <span class="dsc-me-names">
            <RouterLink class="dsc-me-name" :to="profileTo" @click="visit">{{ shownName }}</RouterLink>
            <span v-if="mine" class="dsc-me-tag">Your rank</span>
            <button v-else type="button" class="dsc-textbtn" @click="$emit('close')">Close</button>
          </span>
        </div>
        <dl v-if="standing" class="dsc-stats">
          <!-- Each rank opens the leaderboard at this player's place, to see who is ahead -->
          <div class="is-link">
            <dt><RouterLink :to="boardTo('Overall')" :aria-label="`#${n(standing.rank)} overall: see who is ahead`" @click="seeBoard('Overall')">#{{ n(standing.rank) }}<i aria-hidden="true">›</i></RouterLink></dt>
            <dd>Overall, of {{ n(standing.of) }} tracked</dd>
          </div>
          <div v-if="best" class="is-link">
            <dt><RouterLink :to="boardTo(best.skill)" :aria-label="`#${n(best.rank)} in ${best.skill}: see who is ahead`" @click="seeBoard(best.skill)">#{{ n(best.rank) }}<i aria-hidden="true">›</i></RouterLink></dt>
            <dd>{{ best.skill }}, of {{ n(best.of) }} tracked</dd>
          </div>
          <div v-else><dt>–</dt><dd>No skill rank yet</dd></div>
          <div><dt class="is-gain">+{{ formatXp(standing.xp) }}</dt><dd>XP {{ when.word }}</dd></div>
        </dl>
        <p v-if="standing && stoodIn" class="dsc-me-note">No XP gained {{ asked.word }} yet. Showing {{ when.word }}.</p>
        <div v-else-if="!standing && ready" class="dsc-me-msg">
          <b>{{ message.title }}</b>
          <span>{{ message.text }}</span>
        </div>
      </div>

      <div v-if="ready" class="dsc-me-foot">
        <div v-if="standing" class="dsc-meter">
          <p v-if="standing.goal"><b>{{ formatXp(standing.goal.need) }} more XP</b> {{ mine ? standing.goal.say : standing.goal.say.replace('you', 'them') }}</p>
          <p v-else><b>{{ mine ? "You're" : "They're" }} in the top three.</b> {{ standing.crownGap ? `The crown is ${formatXp(standing.crownGap)} XP away.` : 'Hold the crown.' }}</p>
          <span class="dsc-bar" aria-hidden="true"><i :style="{ width: `${standing.goal ? standing.goal.pct : 100}%` }" /></span>
        </div>
        <div class="dsc-me-actions">
          <CopyButton v-if="standing" class="btn btn-primary" :action="share" done-label="Link copied">{{ mine ? 'Share my rank' : 'Share rank' }}</CopyButton>
            <button v-if="canClaim" type="button" class="btn btn-ghost" :disabled="claiming" @click="openClaim">Claim this profile</button>
          <RouterLink class="btn btn-ghost" :to="profileTo" @click="visit">View profile</RouterLink>
        </div>
      </div>
    </section>

    <ClaimProfileModal v-if="claimState" :username="username" :display-name="shownName" :state="claimState" :logged-in="loggedIn" @update="(s) => (claimState = s)" @close="closeClaim" />
  </div>
</template>

<script setup>
import { computed, defineAsyncComponent, onBeforeUnmount, ref, watch } from 'vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import CopyButton from '@/components/CopyButton.vue'
import { ApiError } from '@/api/client'
import { claimsApi } from '@/api/claims'
import { playersApi } from '@/api/players'
import { refreshProfiles, useAuth } from '@/composables/useAuth'
import { useToast } from '@/composables/useToast'
import { periodOf, shareText } from '@/utils/discoverBoard'
import { readTop, saveTop } from '@/utils/discoverSnapshot'
import { sameName } from '@/utils/sameName'
import { formatXp } from '@/utils/osrsSkills'
import { track } from '@/utils/analytics'

const ClaimProfileModal = defineAsyncComponent(() => import('@/components/profile/ClaimProfileModal.vue'))

const props = defineProps({
  name: { type: String, required: true },
  period: { type: String, default: 'day' },
  mine: { type: Boolean, default: false },
  // Whether to offer claiming this profile (not for other people once the visitor has their own).
  claimable: { type: Boolean, default: false },
  // Changes when the page has newer numbers, so the card is read again.
  stamp: { type: String, default: '' },
  compact: { type: Boolean, default: false },
})
defineEmits(['close'])

const { loggedIn } = useAuth()
const { showToast } = useToast()
const n = (v) => v.toLocaleString('en-US')

// The card is one small request of its own, so it never waits for the list of everyone. Your own starts as it was last seen.
const savedCard = (name) => {
  const saved = props.mine ? readTop().card : null
  return saved && sameName(saved.for, name) ? saved : null
}
const card = ref(savedCard(props.name))
const failed = ref(false)
let latest = 0
watch(
  [() => props.name, () => props.stamp],
  async ([name], before) => {
    // The page's first stamp is only its numbers arriving, which this card was already read from.
    if (before && before[0] === name && !before[1]) return
    if (before && before[0] !== name) card.value = savedCard(name)
    const turn = ++latest
    try {
      const res = await playersApi.discoverCard(name)
      if (turn !== latest) return
      card.value = res
      failed.value = false
      if (props.mine) saveTop({ card: { ...res, for: name } })
    } catch {
      // What is already shown stands; with nothing to show, the page reads fine without the card.
      if (turn === latest) failed.value = !card.value
    }
  },
  { immediate: true },
)

const ready = computed(() => !!card.value)
const player = computed(() => (card.value?.found ? card.value : null))
const username = computed(() => player.value?.username || props.name)
const shownName = computed(() => player.value?.displayName || props.name)
const profileTo = computed(() => ({ name: 'playerDetail', params: { username: username.value } }))
const visit = () => track('discover_profile_visit', { section: 'rank_card' })
const boardTo = (skill) => ({ name: 'leaderboard', query: { mode: 'gains', skill, period: shownPeriod.value, u: username.value } })
const seeBoard = (skill) => track('discover_rank_board', { period: shownPeriod.value, item: skill })

// With nothing gained yet in the time picked, the week's or the month's rank stands in, named as such.
const shownPeriod = computed(() => {
  const longer = ['day', 'week', 'month'].slice(['day', 'week', 'month'].indexOf(props.period))
  return longer.find((p) => player.value?.standing?.[p]) || props.period
})
const stoodIn = computed(() => shownPeriod.value !== props.period)
const asked = computed(() => periodOf(props.period))
const when = computed(() => periodOf(shownPeriod.value))
const standing = computed(() => player.value?.standing?.[shownPeriod.value] || null)
const best = computed(() => player.value?.best?.[shownPeriod.value] || null)
const chipRank = computed(() => (standing.value ? { rank: standing.value.rank, word: stoodIn.value ? when.value.word : 'overall' } : null))
const message = computed(() => {
  if (!player.value) return { title: 'Not on the boards yet.', text: 'A rank shows once their XP has been saved twice.' }
  // Nothing in the time picked or any longer one, so nothing in the last 30 days.
  return { title: 'No XP gained in the last 30 days.', text: props.mine ? 'Train and a rank appears after the next save.' : 'A rank appears once they train and are saved again.' }
})

// The compact one: pressed (it stays) or only hovered (it goes when the mouse does).
const HOVER_IN_MS = 80
const HOVER_OUT_MS = 220
const root = ref(null)
const chip = ref(null)
const pinned = ref(false)
const hovered = ref(false)
const open = computed(() => pinned.value || hovered.value)
const panelId = computed(() => `dsc-rank-${props.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`)
let hoverTimer = null
function hover(e, on) {
  if (!props.compact || e.pointerType === 'touch') return
  clearTimeout(hoverTimer)
  hoverTimer = setTimeout(() => (hovered.value = on), on ? HOVER_IN_MS : HOVER_OUT_MS)
}
function shut() {
  clearTimeout(hoverTimer)
  pinned.value = false
  hovered.value = false
}
function press() {
  if (pinned.value) return shut()
  pinned.value = true
}
function escape() {
  if (!props.compact || !open.value || claimState.value) return
  shut()
  chip.value?.focus()
}
const focusLeft = (e) => {
  if (e.relatedTarget && !root.value?.contains(e.relatedTarget) && !claimState.value) shut()
}
const pressedElsewhere = (e) => {
  if (!root.value?.contains(e.target)) shut()
}
watch(open, (on) => {
  if (on) document.addEventListener('pointerdown', pressedElsewhere)
  else document.removeEventListener('pointerdown', pressedElsewhere)
})
onBeforeUnmount(() => {
  clearTimeout(hoverTimer)
  document.removeEventListener('pointerdown', pressedElsewhere)
})

async function share() {
  const url = `${window.location.origin}/discover?player=${encodeURIComponent(username.value)}`
  try {
    await navigator.clipboard.writeText(shareText(shownName.value, standing.value, shownPeriod.value, url))
  } catch {
    showToast('Could not copy. Your browser did not allow it.')
    return false
  }
  track('discover_rank_share', { period: shownPeriod.value, item: username.value })
  return true
}

const canClaim = computed(() => props.claimable && !!player.value && !player.value.claimed)
const claiming = ref(false)
const claimState = ref(null)
async function openClaim() {
  if (claiming.value) return
  claiming.value = true
  track('discover_claim_click', { signed_in: loggedIn.value })
  try {
    const fresh = await claimsApi.get(username.value)
    if (fresh.claimed && fresh.mine !== 'owner') showToast(`${shownName.value} has already been claimed by another account.`)
    else claimState.value = fresh
  } catch (err) {
    showToast(err instanceof ApiError ? err.message : 'Could not start the claim. Please try again.')
  } finally {
    claiming.value = false
  }
}
function closeClaim() {
  claimState.value = null
  refreshProfiles()
}
</script>
