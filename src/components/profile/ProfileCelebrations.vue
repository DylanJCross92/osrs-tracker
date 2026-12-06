<template>
  <div v-if="visible.length" class="congrats" role="status">
    <!-- Three or more new 99s are one short row with a strip of medals (each plays its own celebration), and "Details" opens a row for each. -->
    <div v-if="group.length" class="congrats-row congrats-group">
      <span class="congrats-strip">
        <button v-for="c in group" :key="c.key" class="congrats-medal" :data-medal-skill="expanded ? undefined : c.skill" type="button" :title="`Watch the ${c.skill} 99 celebration`" :aria-label="`Watch the ${c.skill} 99 celebration`" @click="playing = [c]">
          <img :src="skillIconSrc(c.skill)" alt="" width="16" height="16" />
          <span aria-hidden="true" />
        </button>
      </span>
      <span class="congrats-text">
        <b>{{ name }}</b> reached <b class="congrats-gold">99 in {{ group.length }} skills</b> <span class="congrats-time">{{ formatRelative(group[0].occurredAt) }} ago</span>
      </span>
      <span class="congrats-actions">
        <button v-if="mine" class="congrats-btn congrats-main" type="button" @click="$emit('share', group, 'banner')"><ShareIcon name="share" :size="16" />Share your 99s</button>
        <button class="congrats-btn" type="button" :class="{ done: groupCheered, 'is-quiet': mine && !groupCheered }" :disabled="groupCheered || group.some((c) => c.busy)" @click="cheerAll">{{ groupCheered ? 'Congratulated' : 'Congratulate' }}</button>
        <button v-if="!mine" class="btn-text congrats-share" type="button" @click="$emit('share', group, 'banner')">Share</button>
        <button v-if="canTheme" class="btn-text congrats-share congrats-theme" type="button" @click="$emit('theme', themeOf(group[0]))">Try a cape</button>
        <button class="btn-text congrats-share" type="button" :aria-expanded="expanded" @click="expanded = !expanded">{{ expanded ? 'Hide details' : 'Details' }}</button>
        <button class="btn-text congrats-dismiss" type="button" aria-label="Hide these" @click="group.forEach(dismiss)">✕</button>
      </span>
    </div>
    <div v-for="c in singles" :key="c.key" class="congrats-row">
      <button v-if="is99(c)" class="congrats-medal" :data-medal-skill="c.skill" type="button" :title="`Watch the ${c.skill} 99 celebration`" :aria-label="`Watch the ${c.skill} 99 celebration`" @click="playing = [c]">
        <img :src="skillIconSrc(c.skill)" alt="" width="16" height="16" />
        <span aria-hidden="true" />
      </button>
      <img v-else :src="skillIconSrc(c.skill || 'Overall')" :alt="c.skill || 'Overall'" width="22" height="22" />
      <span class="congrats-text">
        <b>{{ name }}</b> reached <b class="congrats-gold">{{ reachedText(c) }}</b> <span class="congrats-time">{{ formatRelative(c.occurredAt) }} ago</span>
      </span>
      <span class="congrats-actions">
        <button v-if="mine && shareable(c)" class="congrats-btn congrats-main" type="button" @click="$emit('share', [c], 'banner')"><ShareIcon name="share" :size="16" />{{ is99(c) ? 'Share your 99' : 'Share' }}</button>
        <button class="congrats-btn" type="button" :class="{ done: c.cheered, 'is-quiet': mine && shareable(c) && !c.cheered }" :disabled="c.cheered || c.busy" @click="cheer(c)">
          {{ c.cheered ? 'Congratulated' : 'Congratulate' }}<span v-if="c.cheers" class="congrats-count">{{ c.cheers.toLocaleString('en-US') }}</span>
        </button>
        <button v-if="canTheme && themeOf(c)" class="btn-text congrats-share congrats-theme" type="button" @click="$emit('theme', themeOf(c))">Try the theme</button>
        <button v-if="!mine && shareable(c)" class="btn-text congrats-share" type="button" @click="$emit('share', [c], 'banner')">Share</button>
        <button class="btn-text congrats-dismiss" type="button" aria-label="Hide this" @click="dismiss(c)">✕</button>
      </span>
    </div>
    <Level99Modal v-if="playing" :key="playing.map((c) => c.key).join()" :skills="playing.map((c) => c.skill)" :show-ms="playing.length > 1 ? 4600 : 4000" :ask="asking" @share="$emit('share', playing, 'celebration')" @close="closeCelebration" />
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { playersApi } from '@/api/players'
import { skillIconSrc } from '@/utils/osrsSkills'
import { formatRelative } from '@/utils/time'
import { track } from '@/utils/analytics'
import { authReady, useAuth } from '@/composables/useAuth'
import Level99Modal from '@/components/profile/Level99Modal.vue'
import ShareIcon from '@/components/ShareIcon.vue'
import { is99, milestoneReached, milestoneSlug } from '@/utils/milestoneShare'

const props = defineProps({
  playerId: { type: Number, required: true },
  name: { type: String, required: true },
  celebrations: { type: Array, default: () => [] },
  // The viewer can put a theme on this profile (it is theirs, or nobody has claimed it).
  canTheme: { type: Boolean, default: false },
  // The viewer is this player (they claimed it, or saved it as theirs). Their 99 stays on screen until they share or close it, and the banner leads with Share.
  mine: { type: Boolean, default: false },
  // Whether that is known yet, so a celebration never starts as a visitor's and turns into the owner's.
  mineKnown: { type: Boolean, default: true },
})
const emit = defineEmits(['share', 'theme'])

// A fresh 99 shows for 72 hours (the stats-table badge lasts the full week). Hiding one is remembered in this browser.
const SHOW_MS = 72 * 3_600_000
const MAX_SHOWN = 6 // rows in the banner, and badges in the celebration
const DISMISS_KEY = 'tickgains-congrats-dismissed'
const CHEERED_KEY = 'tickgains-congrats-cheered'
const readSet = (key) => {
  try {
    return new Set(JSON.parse(localStorage.getItem(key) || '[]'))
  } catch {
    return new Set()
  }
}
const writeSet = (key, set) => {
  try {
    localStorage.setItem(key, JSON.stringify([...set].slice(-200)))
  } catch {
    /* storage unavailable */
  }
}

const dismissed = ref(readSet(DISMISS_KEY))
const cheeredLocal = ref(readSet(CHEERED_KEY))
const rows = ref([])
const keyOf = (c) => `${props.playerId}:${c.type}:${c.skill}:${c.value}`

watch(
  () => props.celebrations,
  (list) => {
    rows.value = list.map((c) => ({ ...c, key: keyOf(c), cheered: c.cheered || cheeredLocal.value.has(keyOf(c)), busy: false }))
  },
  { immediate: true },
)

const visible = computed(() =>
  rows.value
    .filter((c) => !dismissed.value.has(c.key) && Date.now() - new Date(c.occurredAt).getTime() < SHOW_MS)
    .slice(0, MAX_SHOWN),
)

// Three or more new 99s collapse into one row (see the template); the rest, and everything once "Details" is open, are rows of their own.
const GROUP_MIN = 3
const expanded = ref(false)
const group = computed(() => (visible.value.filter(is99).length >= GROUP_MIN ? visible.value.filter(is99) : []))
const singles = computed(() => (group.value.length && !expanded.value ? visible.value.filter((c) => !is99(c)) : visible.value))
const groupCheered = computed(() => group.value.every((c) => c.cheered))
async function cheerAll() {
  for (const c of group.value) if (!c.cheered && !c.busy) await cheer(c)
}

const shareable = (c) => !!milestoneSlug(c)
const reachedText = (c) => (shareable(c) ? milestoneReached(c) : c.title)
// The cape theme this moment has just unlocked ('' for none).
const themeOf = (c) => (is99(c) ? `skill99:${c.skill}` : c.skill && c.type === 'skill_xp' && c.value === 200_000_000 ? `skill200:${c.skill}` : '')
const playing = ref(null)
// The owner's own 99 waits for them to share it or close it.
const asking = ref(false)
function closeCelebration() {
  playing.value = null
  asking.value = false
}
// Anyone who opens the profile of a player with a recent 99 sees it play once. A signed-in account is remembered on the server (so it
// never plays for them again, on any device); a signed-out visitor is remembered only for this tab's session.
const SESSION_KEY = 'tickgains-congrats-played'
const sessionSeen = (() => {
  try {
    return new Set(JSON.parse(sessionStorage.getItem(SESSION_KEY) || '[]'))
  } catch {
    return new Set()
  }
})()
const rememberInSession = (key) => {
  sessionSeen.add(key)
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify([...sessionSeen].slice(-100)))
  } catch {
    /* storage unavailable */
  }
}
const { loggedIn } = useAuth()
const authKnown = ref(false)
authReady().finally(() => (authKnown.value = true))
// Development: ?fake99 plays every time the page opens, so it can be watched again.
const forced = import.meta.env.DEV && typeof location !== 'undefined' && new URLSearchParams(location.search).has('fake99')
let forcedDone = false
// Every new 99 plays together, side by side (the newest first, six at most), and each badge flies into its own row's medal.
const unseen = (c) => is99(c) && (forced ? !forcedDone : loggedIn.value ? !c.seen : !sessionSeen.has(c.key))
// A new 200M or big total is not played; the owner is offered the share window once, the same way.
const unseenOther = (c) => !is99(c) && shareable(c) && (loggedIn.value ? !c.seen : !sessionSeen.has(c.key))
watch(
  [visible, authKnown, () => props.mineKnown],
  ([list, known, mineKnown]) => {
    // Wait until it is known whether someone is signed in (so the right kind of "seen" is used) and whether this is their own profile.
    if (!known || !mineKnown || playing.value) return
    const fresh = list.filter(unseen).slice(0, MAX_SHOWN)
    if (!fresh.length) {
      const other = props.mine && !forced ? list.filter(unseenOther) : []
      if (!other.length) return
      for (const c of other) {
        if (loggedIn.value) {
          c.seen = true
          playersApi.celebrationSeen(props.playerId, { type: c.type, skill: c.skill, value: c.value }).catch(() => {})
        } else rememberInSession(c.key)
      }
      emit('share', other, 'celebration')
      return
    }
    forcedDone = true
    if (!forced) {
      for (const c of fresh) {
        if (loggedIn.value) {
          c.seen = true
          playersApi.celebrationSeen(props.playerId, { type: c.type, skill: c.skill, value: c.value }).catch(() => {})
        } else rememberInSession(c.key)
      }
    }
    asking.value = props.mine
    playing.value = fresh
    track('level_99_celebration', { skill: fresh[0].skill, count: fresh.length, mine: props.mine })
  },
  { immediate: true },
)

async function cheer(c) {
  c.busy = true
  try {
    const res = await playersApi.cheer(props.playerId, { type: c.type, skill: c.skill, value: c.value })
    c.cheers = res.cheers
    c.cheered = true
    cheeredLocal.value = new Set([...cheeredLocal.value, c.key])
    writeSet(CHEERED_KEY, cheeredLocal.value)
    track('congratulate', { skill: c.skill || 'xp' })
  } catch {
    /* rate limited or expired: leave the button as it was */
  } finally {
    c.busy = false
  }
}

function dismiss(c) {
  dismissed.value = new Set([...dismissed.value, c.key])
  writeSet(DISMISS_KEY, dismissed.value)
}
</script>
