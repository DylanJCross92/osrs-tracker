<template>
  <div class="cmp">
    <section class="card cmp-intro" :class="{ 'is-compact': hasNames }">
      <p v-if="challenger" class="cmp-challenge" role="status">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path v-for="d in SWORDS" :key="d" :d="d" /></svg>
        <span><b>{{ challenger }}</b> challenged you. {{ hasNames ? 'Here is how the week stacks up.' : 'Enter your RSN to see who gained more this week.' }}</span>
      </p>
      <p v-if="inviter" class="cmp-challenge" role="status">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 00-4-4H6a4 4 0 00-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 00-3-3.87" /><path d="M16 3.13a4 4 0 010 7.75" /></svg>
        <span>
          <b>{{ inviter }}</b> invited you to TickGains. {{ hasNames ? 'Here is how the two of you stack up.' : 'Enter your RSN to see how you stack up.' }}
          <template v-if="!loggedIn"><RouterLink class="cmp-invite-link" :to="{ name: 'signup', query: { next: route.fullPath } }">Create a free account</RouterLink> and claim your profile to follow each other.</template>
          <button v-else-if="!isFollowing(inviter)" type="button" class="cmp-invite-link" @click="followInviter">Follow {{ inviter }}</button>
          <template v-else>You follow {{ inviter }}.</template>
        </span>
      </p>
      <h1>Compare OSRS players</h1>
      <p class="cmp-sub">Put two accounts side by side: XP gained, levels, rank movement and how consistently each one trains.</p>
      <form class="cmp-form" @submit.prevent="submit">
        <label class="cmp-field cmp-field-a">
          <i class="cmp-key cmp-key-a" aria-hidden="true" />
          <input ref="elA" v-model="inputA" v-tab-complete="focused === 'a' ? options : []" type="search" maxlength="12" placeholder="Player one" aria-label="First player" autocomplete="off" name="rsn-one" role="combobox" aria-autocomplete="list" :aria-expanded="focused === 'a' && options.length > 0" @focus="openList('a')" @blur="closeList('a')" @input="typed.a = true; modeA = 'main'" @keydown="onKey('a', $event)" @tabcomplete="modeA = $event.detail.mode === 'hardcore' ? 'hardcore' : 'main'" />
          <HardcoreTag v-if="shownMode('a') === 'hardcore'" short />
          <CompareSuggest v-if="focused === 'a' && (options.length || newNameFor('a'))" :options="options" :heading="heading" :active="hi" :new-name="newNameFor('a')" :adding="adding" :error="failed.k === 'a' ? failed.message : ''" @pick="pick('a', $event)" @hover="hi = $event" @remove="removeRecentPlayer" @track="trackNew('a')" />
        </label>
        <button type="button" class="cmp-swap" aria-label="Swap the two players" title="Swap players" @click="swapInputs">
          <span class="cmp-swap-vs">VS</span>
          <svg class="cmp-swap-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 7h12l-3-3M17 17H5l3 3" /></svg>
        </button>
        <label class="cmp-field cmp-field-b">
          <i class="cmp-key cmp-key-b" aria-hidden="true" />
          <input ref="elB" v-model="inputB" v-tab-complete="focused === 'b' ? options : []" type="search" maxlength="12" placeholder="Player two" aria-label="Second player" autocomplete="off" name="rsn-two" role="combobox" :aria-expanded="focused === 'b' && options.length > 0" @focus="openList('b')" @blur="closeList('b')" @input="typed.b = true; modeB = 'main'" @keydown="onKey('b', $event)" @tabcomplete="modeB = $event.detail.mode === 'hardcore' ? 'hardcore' : 'main'" />
          <HardcoreTag v-if="shownMode('b') === 'hardcore'" short />
          <CompareSuggest v-if="focused === 'b' && (options.length || newNameFor('b'))" :options="options" :heading="heading" :active="hi" :new-name="newNameFor('b')" :adding="adding" :error="failed.k === 'b' ? failed.message : ''" class="cmp-suggest-right" @pick="pick('b', $event)" @hover="hi = $event" @remove="removeRecentPlayer" @track="trackNew('b')" />
        </label>
        <button class="btn btn-primary cmp-go" type="submit" :disabled="!canSubmit || adding">{{ adding ? 'Checking…' : 'Compare' }}</button>
      </form>

      <div v-if="hasNames" class="cmp-period range-tabs" role="group" aria-label="Gain period">
        <button v-for="p in PERIODS" :key="p.key" type="button" :class="{ active: period === p.key }" @click="period = p.key">{{ p.label }}</button>
      </div>

      <div v-if="rivals.length" class="cmp-rivals">
        <span class="cmp-rivals-label">Following{{ me ? ` vs ${me}` : '' }}</span>
        <span v-for="r in rivals" :key="r" class="cmp-rival">
          <RouterLink :to="rivalLink(r)">{{ r }}</RouterLink>
          <button type="button" :aria-label="`Unfollow ${r}`" @click="unfollow(r)">×</button>
        </span>
      </div>
      <p v-else-if="!hasNames" class="cmp-hint">Follow a player after comparing and they will show up here next time, and on the homepage. <template v-if="!loggedIn">Following needs a free account: <RouterLink :to="{ name: 'signup', query: { next: route.fullPath } }">create one</RouterLink> or <RouterLink :to="{ name: 'login', query: { next: route.fullPath } }">log in</RouterLink>.</template><template v-else>Your list is saved to your account.</template></p>

      <div v-if="!hasNames && suggestedPairs.length" class="cmp-rivals">
        <span class="cmp-rivals-label">Try a matchup</span>
        <RouterLink v-for="p in suggestedPairs" :key="p.a + p.b" class="cmp-pair" :to="pairLink(p.a, p.b)">{{ p.a }} <span>vs</span> {{ p.b }}</RouterLink>
      </div>
    </section>

    <template v-if="hasNames">
      <PageSkeleton v-if="sideA.status === 'loading' || sideB.status === 'loading'" kind="compare" />

      <template v-else>
        <section v-for="s in missingSides" :key="s.key" class="card cmp-missing">
          <p><b>{{ s.name }}</b> {{ s.status === 'empty' ? 'has no history yet.' : "isn't being tracked yet." }}</p>
          <button v-if="s.status === 'untracked'" class="btn btn-primary" :disabled="tracking === s.key" @click="startTracking(s.key)">
            {{ tracking === s.key ? 'Adding…' : `Start tracking ${s.name}` }}
          </button>
          <p v-else class="cmp-hint">Check back after the next hourly update.</p>
        </section>

        <template v-if="ready">
          <section class="card cmp-head">
            <div class="cmp-head-grid">
              <div v-for="s in [sideA, sideB]" :key="s.key" class="cmp-player" :class="{ 'is-lead': leader === s.key }">
                <span class="cb-wrap"><ThemedAvatar frame="cmp-avatar" :ring="false" :name="s.player.username" /><CombatBadge :skills="s.latest?.skills" size="sm" /></span>
                <RouterLink class="cmp-name" :to="{ name: 'playerDetail', params: { username: s.player.username }, ...(s.player.mode === 'hardcore' ? { query: { world: 'hardcore' } } : {}) }">{{ s.player.displayName }}</RouterLink><HardcoreTag v-if="s.player.mode === 'hardcore'" short />
                <span class="cmp-meta"><OverallLevel :level="s.latest.overallLevel" /> · {{ formatXp(s.latest.overallXp) }} XP</span>
                <span v-if="leader === s.key" class="cmp-crown">Ahead {{ periodPhrase }}</span>
              </div>
              <span class="cmp-vs cmp-vs-big" aria-hidden="true">vs</span>
            </div>
            <div class="cmp-verdict">
              <p class="cmp-sr">{{ verdict }}</p>
              <div class="cmp-vd" aria-hidden="true">
                <div class="cmp-vd-nums">
                  <span class="cmp-vd-side cmp-vd-a" :class="{ 'is-lead': gainRow.winner === 'a' }"><b :class="{ 'cmp-gain': gainRow.a > 0 }">{{ formatSignedXp(gainRow.a) }}</b><small>XP {{ periodPhrase }}</small></span>
                  <span class="cmp-vd-mid" :class="gainRow.winner ? `is-${gainRow.winner}` : ''">
                    <template v-if="gainRow.winner">{{ gainRow.winner === 'a' ? '◀ ' : '' }}{{ formatXp(gainDiff) }} lead{{ gainRow.winner === 'b' ? ' ▶' : '' }}</template>
                    <template v-else>{{ gainRow.a || gainRow.b ? 'Dead heat' : 'No XP yet' }}</template>
                  </span>
                  <span class="cmp-vd-side cmp-vd-b" :class="{ 'is-lead': gainRow.winner === 'b' }"><b :class="{ 'cmp-gain': gainRow.b > 0 }">{{ formatSignedXp(gainRow.b) }}</b><small>XP {{ periodPhrase }}</small></span>
                </div>
                <div class="cmp-vd-bar" :class="{ 'is-empty': !shareTotal }">
                  <i class="cmp-vd-seg cmp-vd-seg-a" :class="{ 'is-lead': gainRow.winner === 'a' }" :style="{ flexGrow: shareTotal ? gainRow.a : 1 }"><span v-if="pctA >= 12">{{ pctA }}%</span></i>
                  <i class="cmp-vd-seg cmp-vd-seg-b" :class="{ 'is-lead': gainRow.winner === 'b' }" :style="{ flexGrow: shareTotal ? gainRow.b : 1 }"><span v-if="100 - pctA >= 12">{{ 100 - pctA }}%</span></i>
                </div>
                <div class="cmp-vd-skills">
                  <span class="cmp-vd-skills-label">Skills led <b class="cmp-tip-a">{{ leads.a }}</b> <em>:</em> <b class="cmp-tip-b">{{ leads.b }}</b></span>
                  <div class="cmp-pips">
                    <span v-for="r in skillPips" :key="r.skill" class="cmp-pip" :class="`cmp-pip-${r.winner || 'none'}`" :title="pipTitle(r)"><img :src="skillIconSrc(r.skill)" :alt="r.skill" width="18" height="18" /></span>
                  </div>
                </div>
              </div>
            </div>
            <div class="cmp-actions">
              <CopyButton class="btn btn-ghost" :action="copyLink">Copy link</CopyButton>
              <RouterLink class="btn btn-ghost" :to="pairLink(sideB.player.username, sideA.player.username, sideB.player.mode, sideA.player.mode)">Swap</RouterLink>
              <button v-if="!isMe(sideA.player.username) && !profiles.length" class="btn btn-ghost" @click="iAm(sideA.player.displayName)">I am {{ sideA.player.displayName }}</button>
              <button v-if="!isMe(sideB.player.username)" class="btn btn-ghost" @click="toggleRival(sideB.player.displayName)">{{ isFollowing(sideB.player.displayName) ? `Unfollow ${sideB.player.displayName}` : `Follow ${sideB.player.displayName}` }}</button>
            </div>
          </section>

          <CompareTape :rows="headline" :name-a="sideA.player.displayName" :name-b="sideB.player.displayName" />

          <CompareHighlights :a="highlightA" :b="highlightB" :phrase="periodPhrase" />

          <section class="card">
            <div class="chart-header"><h2 class="sec-title">Daily XP, last {{ daysA.length }} days</h2></div>
            <CompareDays :days-a="daysA" :days-b="daysB" :name-a="sideA.player.displayName" :name-b="sideB.player.displayName" />
          </section>

          <CompareSkills :rows="skillRows" :name-a="sideA.player.displayName" :name-b="sideB.player.displayName" :phrase="periodPhrase" />
        </template>
      </template>
    </template>
  </div>
</template>

<script setup>
import '@/assets/css/compare.css'
import CopyButton from '@/components/CopyButton.vue'
import PageSkeleton from '@/components/PageSkeleton.vue'
import CombatBadge from '@/components/CombatBadge.vue'
import ThemedAvatar from '@/components/ThemedAvatar.vue'
import OverallLevel from '@/components/OverallLevel.vue'
import { computed, nextTick, onMounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { usePlayersStore } from '@/stores/players'
import { useToast } from '@/composables/useToast'
import { useGainPeriod } from '@/composables/useGainPeriod'
import { useRivals } from '@/composables/useRivals'
import { useFollowing } from '@/composables/useFollowing'
import { useAuth } from '@/composables/useAuth'
import { ApiError } from '@/api/client'
import { skillIconSrc, formatXp, formatSignedXp } from '@/utils/osrsSkills'
import { highestSkill } from '@/utils/profile'
import { trackedSnapshots, dailyXp, compareSkills, compareHeadline, skillLeads, topGainSkill, bestDay } from '@/utils/compare'
import { setPageMeta } from '@/utils/pageMeta'
import { track } from '@/utils/analytics'
import { rememberInvite } from '@/utils/invite'
import CompareSuggest from '@/components/compare/CompareSuggest.vue'
import { useRecentPlayers, recordRecent } from '@/composables/useRecentPlayers'
import { playersApi } from '@/api/players'
import { notificationsApi } from '@/api/notifications'
import CompareDays from '@/components/compare/CompareDays.vue'
import CompareTape from '@/components/compare/CompareTape.vue'
import CompareHighlights from '@/components/compare/CompareHighlights.vue'
import CompareSkills from '@/components/compare/CompareSkills.vue'
import HardcoreTag from '@/components/HardcoreTag.vue'
import { findCharacter, sameCharacter } from '@/utils/characters'
import { vTabComplete } from '@/directives/tabComplete'

const route = useRoute()
const router = useRouter()
const store = usePlayersStore()
const { showToast } = useToast()
const { period } = useGainPeriod()
const { loggedIn, profiles } = useAuth()
const { me, rivals, isMe, setMe } = useRivals()
const { isFollowing, follow, unfollow, toggle: toggleFollowing } = useFollowing()

const PERIODS = [
  { key: 'day', label: 'Today' },
  { key: 'week', label: '7 days' },
  { key: 'month', label: '30 days' },
]
const PHRASE = { day: 'today', week: 'in the last 7 days', month: 'in the last 30 days' }
const periodPhrase = computed(() => PHRASE[period.value])

// Which character of each name is compared: a name can have a normal and a Hardcore Worlds one (?aw=hardcore, ?bw=hardcore).
const modeOfQuery = (v) => (v === 'hardcore' ? 'hardcore' : 'main')
const modeA = ref(modeOfQuery(route.query.aw))
const modeB = ref(modeOfQuery(route.query.bw))
const modeRef = (k) => (k === 'a' ? modeA : modeB)
// What a box shows: the character picked, or (for a name that only exists on Hardcore Worlds) the one the comparison loaded for what is typed there.
const shownMode = (k) => {
  if (modeRef(k).value === 'hardcore') return 'hardcore'
  const side = k === 'a' ? sideA : sideB
  return side.player?.mode === 'hardcore' && side.name.toLowerCase() === (k === 'a' ? inputA : inputB).value.trim().toLowerCase() ? 'hardcore' : 'main'
}
watch(() => [route.query.aw, route.query.bw], ([aw, bw]) => {
  modeA.value = modeOfQuery(aw)
  modeB.value = modeOfQuery(bw)
})
const nameA = computed(() => String(route.params.a || '').trim())
const nameB = computed(() => String(route.params.b || '').trim())
const hasNames = computed(() => !!(nameA.value && nameB.value))

// Arriving from a friend's challenge link: they are filled in as player two and your own box is next.
const fromChallenge = computed(() => route.query.from === 'challenge')
const challenger = computed(() => (fromChallenge.value ? String(route.query.vs || nameB.value || '').trim() : ''))
// Arriving from a friend's invite link: the same, with a welcome instead of a dare.
const fromInvite = computed(() => route.query.from === 'invite')
const inviter = computed(() => (fromInvite.value ? String(route.query.vs || nameB.value || '').trim() : ''))
// Remember who sent this visitor (the first link wins) so signing up later connects the two of them, once the new account claims its profile.
watch(
  [challenger, inviter, loggedIn],
  ([c, i, signedIn]) => {
    if (i) track('invite_open')
    if (!signedIn && (i || c)) rememberInvite(i || c, i ? 'invite' : 'challenge')
  },
  { immediate: true },
)
const followInviter = () => follow(inviter.value)
const SWORDS = ['M14.5 17.5L3 6V3h3l11.5 11.5', 'M13 19l6-6', 'M16 16l4 4', 'M19 21l2-2', 'M14.5 6.5L18 3h3v3l-3.5 3.5', 'M5 14l4 4', 'M7 17l-3 3', 'M3 19l2 2']

const inputA = ref(nameA.value || me.value || '')
const inputB = ref(nameB.value || String(route.query.vs || ''))
const canSubmit = computed(() => {
  const a = inputA.value.trim()
  const b = inputB.value.trim()
  // The same name can be compared with itself when it is a normal and a Hardcore Worlds character.
  return !!a && !!b && (a.toLowerCase() !== b.toLowerCase() || modeA.value !== modeB.value)
})

// Your own name is filled into the first box. It can change after the page opens (the account's verified profile is read a
// moment later and replaces a name saved earlier), so follow it until something has been typed there.
watch(me, (now, before) => {
  if (!typed.a && !nameA.value && String(inputA.value).trim().toLowerCase() === String(before || '').trim().toLowerCase()) inputA.value = now || ''
})

// The challenge is about the week, so open on the 7-day view. If the link came without your name, start in your box.
if (fromChallenge.value) period.value = 'week'
watch(() => route.query.vs, (v) => {
  if (v && !hasNames.value) inputB.value = String(v)
})
onMounted(() => {
  if (fromChallenge.value && !hasNames.value && !inputA.value) nextTick(() => elA.value?.focus())
})

// --- player suggestions ---------------------------------------------------------------------------------------------
// Empty box: recommend the biggest recent gainers. Typing: match tracked players by name as you go.
const elA = ref(null)
const elB = ref(null)
const focused = ref('')
const hi = ref(-1)
const found = ref([])
// Whether the search for what is typed has come back, so a name that matched nothing can be offered for tracking.
const searched = ref(false)
const adding = ref(false)
// A name that could not be added, shown in that box's dropdown: which box, the name and why. The page stays where it is.
const failed = reactive({ k: '', name: '', message: '' })
const clearFailed = () => Object.assign(failed, { k: '', name: '', message: '' })
let searchTimer = null
let foundFor = ''
const inputOf = (k) => (k === 'a' ? inputA : inputB)
const termOf = (k) => inputOf(k).value.trim()
const otherName = (k) => (k === 'a' ? inputB : inputA).value.trim().toLowerCase()
const otherMode = (k) => (k === 'a' ? modeB : modeA).value
const asOption = (p) => {
  // A row of the list (a recommended player) carries its own stats; a search or recent row may need them from what has been read.
  const tracked = p.latest ? p : findCharacter(store, p.username, p.mode === 'hardcore' ? 'hardcore' : 'main') || store.players.find((x) => x.username.toLowerCase() === p.username.toLowerCase())
  return {
    username: p.username,
    mode: p.mode === 'hardcore' ? 'hardcore' : 'main',
    hasBoth: !!p.hasBoth,
    displayName: p.displayName || p.username,
    badge: p.badge ?? tracked?.badge ?? null,
    overallLevel: p.overallLevel ?? tracked?.latest?.overallLevel ?? null,
    overallXp: p.overallXp ?? tracked?.latest?.overallXp ?? null,
    topSkill: p.topSkill ?? (tracked?.latest ? highestSkill(tracked.latest)?.skill : null) ?? null,
    weekGain: p.weekGain ?? tracked?.gains?.week?.xp ?? 0,
  }
}
// The week's biggest gainers, asked for once: they fill an empty box and make up the example matchups.
const topGainers = ref([])
let askedTop = false
function loadTopGainers() {
  if (askedTop) return
  askedTop = true
  playersApi
    .topWeek()
    .then((res) => (topGainers.value = res.players))
    .catch(() => (askedTop = false))
}
const recommended = computed(() => topGainers.value.map(asOption))
const typing = computed(() => !!focused.value && termOf(focused.value).length >= 2)
const { options: recentOptions, ensureLoaded: loadRecents, remove: removeRecentPlayer } = useRecentPlayers()
const options = computed(() => {
  if (!focused.value) return []
  const skip = otherName(focused.value)
  const skipMode = otherMode(focused.value)
  // The player already in the other box is left out, but their other character is still offered.
  // A name with only one character is left out whichever side the other box has; a name with both still offers the other character.
  const ok = (o) => !(o.username.toLowerCase() === skip && (!o.hasBoth || (o.mode === 'hardcore' ? 'hardcore' : 'main') === skipMode))
  if (typing.value) return found.value.map(asOption).filter(ok).slice(0, 6)
  // Empty box: your recent players first, then the biggest recent gainers to fill the list.
  const recents = recentOptions.value.filter(ok)
  const seen = new Set(recents.map((o) => o.username.toLowerCase()))
  const rest = recommended.value.filter((o) => ok(o) && !seen.has(o.username.toLowerCase()))
  return [...recents, ...rest].slice(0, 6)
})
const heading = computed(() => (typing.value ? 'Matching players' : 'Recommended players'))

function openList(k) {
  focused.value = k
  hi.value = -1
  // The matches belong to the box they were searched for: switching boxes starts with what is already typed in this one (and keeps the
  // matches already found for exactly that text, so the list does not blink empty while they are fetched again).
  if (foundFor !== `${k}:${termOf(k)}`) found.value = []
  onType(k)
  loadTopGainers()
  loadRecents()
}
function closeList(k) {
  setTimeout(() => {
    if (focused.value === k) focused.value = ''
  }, 120)
}
function onType(k) {
  // Picking a player closes the list but leaves the cursor in the box, so typing there again has to open it again.
  if (focused.value !== k) {
    const el = k === 'a' ? elA.value : elB.value
    if (el && document.activeElement === el && typed[k]) focused.value = k
    else return
  }
  hi.value = -1
  clearTimeout(searchTimer)
  searched.value = false
  const term = termOf(k)
  if (term.length < 2) {
    found.value = []
    return
  }
  searchTimer = setTimeout(async () => {
    try {
      const rows = await playersApi.search(term, { both: true })
      if (focused.value === k && termOf(k) === term) {
        found.value = rows
        foundFor = `${k}:${term}`
        searched.value = true
      }
    } catch {
      found.value = []
    }
  }, 200)
}

// The typed name, when it is a valid RSN nobody has tracked yet: the dropdown offers to track it.
const VALID_NAME = /^[A-Za-z0-9 _-]{1,12}$/
function newNameFor(k) {
  if (failed.k === k && failed.name === termOf(k)) return failed.name
  if (focused.value !== k || !searched.value) return ''
  const term = termOf(k)
  if (term.length < 2 || !VALID_NAME.test(term) || term.toLowerCase() === otherName(k)) return ''
  const q = term.toLowerCase()
  const tracked = found.value.some((p) => p.username.toLowerCase() === q || (p.displayName || '').toLowerCase() === q) || store.players.some((p) => p.username.toLowerCase() === q)
  return tracked ? '' : term
}
// Makes sure a typed name is a tracked player, adding it from the OSRS hiscores when needed. Returns an error message, or '' when
// the player is there. Nothing changes on the page either way.
async function ensureTracked(name) {
  if (findPlayer(name)) return ''
  if (!VALID_NAME.test(name)) return 'Usernames are 1 to 12 characters: letters, numbers, spaces, hyphens or underscores.'
  try {
    await store.loadPlayer(name)
    if (findPlayer(name)) return ''
    await store.addPlayer(name)
    track('player_added', { source: 'compare', is_new_player: true, player: name, player_name: name })
    showToast(`Now tracking ${name}, history is importing in the background.`)
  } catch (err) {
    // Someone else added them a moment ago: fine, carry on as if it worked.
    if (!(err instanceof ApiError && err.status === 409)) return err instanceof ApiError && err.message ? err.message : 'Could not add that player.'
  }
  return ''
}
// The Track button in the dropdown.
async function trackNew(k) {
  const name = newNameFor(k)
  if (!name || adding.value) return
  adding.value = true
  clearFailed()
  track('player_search', { player: name, source: 'compare', username_length: name.length })
  const problem = await ensureTracked(name)
  adding.value = false
  if (problem) return Object.assign(failed, { k, name, message: problem })
  const hit = findPlayer(name)
  pick(k, { username: hit?.username || name, displayName: hit?.displayName || name, recent: false })
}
watch(inputA, () => { if (failed.k === 'a' && failed.name !== inputA.value.trim()) clearFailed(); onType('a') })
watch(inputB, () => { if (failed.k === 'b' && failed.name !== inputB.value.trim()) clearFailed(); onType('b') })

// Only names typed into a box (or picked from the search results / recent list) count as searches, a link to a
// matchup or a recommended pick does not. `input` events come from the keyboard only, never from picking.
const typed = { a: false, b: false }
function pick(k, o) {
  if (typing.value || o.recent) recordRecent(o)
  typed[k] = false
  inputOf(k).value = o.displayName
  modeRef(k).value = o.mode === 'hardcore' ? 'hardcore' : 'main'
  found.value = []
  focused.value = ''
  track('compare_suggestion_selected', { side: k, source: typing.value ? 'search' : o.recent ? 'recent' : 'recommended' })
  // Move on to the other box when it is still empty, so picking two players takes two taps.
  const next = k === 'a' ? elB : elA
  if (!inputOf(k === 'a' ? 'b' : 'a').value.trim()) next.value?.focus()
  // A comparison is already on screen and this pick changes it (a different player, or the same name's other character, which looks the same in the box): show it
  // straight away instead of waiting for Compare.
  else if (hasNames.value && canSubmit.value && (inputOf(k).value.trim().toLowerCase() !== (k === 'a' ? nameA : nameB).value.toLowerCase() || modeRef(k).value !== modeOfQuery(k === 'a' ? route.query.aw : route.query.bw))) {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    nextTick(submit)
  }
}
function onKey(k, e) {
  const n = options.value.length
  if (e.key === 'Escape') {
    focused.value = ''
  } else if (n && e.key === 'ArrowDown') {
    e.preventDefault()
    hi.value = (hi.value + 1) % n
  } else if (n && e.key === 'ArrowUp') {
    e.preventDefault()
    hi.value = (hi.value - 1 + n) % n
  } else if (e.key === 'Enter' && hi.value >= 0 && options.value[hi.value]) {
    e.preventDefault()
    pick(k, options.value[hi.value])
  }
}

const enc = encodeURIComponent
// aw / bw: which character of each name, only written for a Hardcore Worlds one.
const pairLink = (a, b, aw = 'main', bw = 'main') => {
  const q = [aw === 'hardcore' ? 'aw=hardcore' : '', bw === 'hardcore' ? 'bw=hardcore' : ''].filter(Boolean).join('&')
  return `/compare/${enc(a)}/${enc(b)}${q ? `?${q}` : ''}`
}
const rivalLink = (r) => (me.value && me.value.toLowerCase() !== r.toLowerCase() ? pairLink(me.value, r) : `/compare/${enc(r)}`)

function swapInputs() {
  const a = inputA.value
  inputA.value = inputB.value
  inputB.value = a
  const m = modeA.value
  modeA.value = modeB.value
  modeB.value = m
}

async function submit() {
  if (!canSubmit.value || adding.value) return
  track('compare_submit', { source: 'form' })
  // Check both names first: an unknown one is added from the hiscores, or its problem is shown in its own dropdown and the page stays put.
  adding.value = true
  clearFailed()
  const names = { a: inputA.value.trim(), b: inputB.value.trim() }
  const problems = await Promise.all([ensureTracked(names.a), ensureTracked(names.b)])
  adding.value = false
  const bad = ['a', 'b'].find((k, i) => problems[i])
  if (bad) {
    Object.assign(failed, { k: bad, name: names[bad], message: problems[['a', 'b'].indexOf(bad)] })
    focused.value = bad
    inputOf(bad).value = names[bad]
    ;(bad === 'a' ? elA : elB).value?.focus()
    return
  }
  // Close any open suggestion list, the results are what you want to see.
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
  const byHand = ['a', 'b'].filter((k) => typed[k]).map(termOf)
  typed.a = typed.b = false
  rememberTyped(byHand)
  router.push({
    path: `/compare/${enc(inputA.value.trim())}/${enc(inputB.value.trim())}`,
    query: { ...(modeA.value === 'hardcore' ? { aw: 'hardcore' } : {}), ...(modeB.value === 'hardcore' ? { bw: 'hardcore' } : {}), ...(fromChallenge.value ? { from: 'challenge' } : {}) },
  })
}

// Names typed by hand are remembered, in the order of the boxes, once each is known to be a tracked player.
async function rememberTyped(names) {
  for (const name of names) {
    await store.loadPlayer(name).catch(() => {})
    const hit = store.players.find((x) => x.username.toLowerCase() === name.toLowerCase())
    if (hit) recordRecent(hit)
  }
}

// A few real matchups for first-time visitors: the biggest recent gainers, paired off.
const suggestedPairs = computed(() => {
  const top = topGainers.value.slice(0, 6)
  const pairs = []
  for (let i = 0; i + 1 < top.length; i += 2) pairs.push({ a: top[i].displayName, b: top[i + 1].displayName })
  return pairs
})

// --- loading both sides -------------------------------------------------------------------------------------------
const emptySide = (key) => ({ key, name: '', status: 'idle', player: null, snaps: [], tracked: [], latest: null, top: null })
const sideA = reactive(emptySide('a'))
const sideB = reactive(emptySide('b'))
const sideOf = (key) => (key === 'a' ? sideA : sideB)
const tracking = ref('')
let runId = 0


const findPlayer = (name, mode = 'main') => {
  const hit = findCharacter(store, name, mode === 'hardcore' ? 'hardcore' : 'main')
  // A name with no normal character that is tracked on Hardcore Worlds is compared as that character.
  return hit ?? (mode === 'main' ? findCharacter(store, name, 'hardcore') : null)
}

function applySnapshots(side, snaps) {
  side.snaps = snaps
  side.tracked = trackedSnapshots(side.player, snaps)
  side.latest = snaps[snaps.length - 1] ?? null
  side.top = side.latest ? highestSkill(side.latest) : null
  side.status = side.latest ? 'ready' : 'empty'
}

async function loadSide(key, name, id) {
  const side = sideOf(key)
  // The characters being compared are the ones in the address; the boxes only change it when the form is submitted.
  const mode = modeOfQuery(key === 'a' ? route.query.aw : route.query.bw)
  const player = findPlayer(name, mode)
  // Only the first load shows the skeleton: when a comparison is already on screen it stays until the new one is ready, so switching players
  // swaps the page in one go instead of flashing empty.
  if (side.status !== 'ready') Object.assign(side, emptySide(key), { name, status: 'loading' })
  if (!player) {
    Object.assign(side, emptySide(key), { name, status: 'untracked' })
    return
  }
  try {
    const snaps = await store.fetchSnapshots(player.id)
    if (id !== runId) return
    Object.assign(side, emptySide(key), { name, player })
    applySnapshots(side, snaps)
  } catch {
    Object.assign(side, emptySide(key), { name, status: 'untracked' })
    showToast(`Could not load ${name}.`)
    return
  }
  // Pick up anything new from the hiscores after the saved data is already showing, like the profile page does.
  try {
    await store.refreshPlayer(player.id)
    if (id !== runId) return
    const fresh = await store.fetchSnapshots(player.id)
    if (id !== runId) return
    side.player = findPlayer(name, mode) || side.player
    applySnapshots(side, fresh)
  } catch {
    // Non-fatal, the saved data is already on screen.
  }
}

async function loadBoth() {
  const id = ++runId
  if (!hasNames.value) {
    Object.assign(sideA, emptySide('a'))
    Object.assign(sideB, emptySide('b'))
    loadTopGainers()
    return
  }
  // Only the two names being compared are read.
  await Promise.all([nameA.value, nameB.value].filter(Boolean).map((n) => store.loadPlayer(n).catch(() => {})))
  await Promise.all([loadSide('a', nameA.value, id), loadSide('b', nameB.value, id)])
  if (id === runId) {
    track('compare_view', { both_tracked: sideA.status === 'ready' && sideB.status === 'ready' })
    // Arrived from a friend's challenge link and both players loaded: let the challenger's owner (if any) know.
    if (fromChallenge.value && sideA.status === 'ready' && sideB.status === 'ready') notificationsApi.challengeAccepted(sideB.player.username, sideA.player.username).catch(() => {})
  }
}

watch(
  [nameA, nameB, () => route.query.aw, () => route.query.bw],
  () => {
    inputA.value = nameA.value || inputA.value
    inputB.value = nameB.value || String(route.query.vs || '')
    loadBoth()
  },
  { immediate: true },
)

watch(
  [nameA, nameB, () => sideA.player?.displayName, () => sideB.player?.displayName],
  () => {
    const a = sideA.player?.displayName || nameA.value
    const b = sideB.player?.displayName || nameB.value
    if (a && b) {
      setPageMeta({
        title: `${a} vs ${b} | OSRS XP Comparison`,
        description: `Compare ${a} and ${b} in Old School RuneScape: XP gained, levels, rank movement and training consistency, side by side on TickGains.`,
        path: pairLink(a, b),
      })
    } else {
      setPageMeta({
        title: 'Compare OSRS Players',
        description: 'Compare two Old School RuneScape players side by side: XP gained, levels, rank movement and how consistently each one trains.',
        path: '/compare',
      })
    }
  },
  { immediate: true },
)

async function startTracking(key) {
  const side = sideOf(key)
  tracking.value = key
  track('compare_start_tracking')
  try {
    await store.addPlayer(side.name)
    showToast(`Now tracking ${side.name}, history is importing in the background.`)
  } catch (err) {
    if (!(err instanceof ApiError && err.status === 409)) {
      showToast(err instanceof ApiError ? err.message : 'Could not add that player.')
      tracking.value = ''
      return
    }
  }
  tracking.value = ''
  await loadSide(key, side.name, runId)
}

const missingSides = computed(() => [sideA, sideB].filter((s) => s.status === 'untracked' || s.status === 'empty'))
const ready = computed(() => sideA.status === 'ready' && sideB.status === 'ready')

// --- results ------------------------------------------------------------------------------------------------------
const headline = computed(() => (ready.value ? compareHeadline(sideA.tracked, sideB.tracked, sideA.latest, sideB.latest, period.value) : []))
const skillRows = computed(() => (ready.value ? compareSkills(sideA.tracked, sideB.tracked, sideA.latest, sideB.latest, period.value) : []))
const leads = computed(() => skillLeads(skillRows.value))
// Two weeks of days, minus any run of empty days at the start (a newly tracked player has no data before they were
// added), but never fewer than a week so the chart keeps its shape.
const days = computed(() => {
  if (!ready.value) return { a: [], b: [] }
  const a = dailyXp(sideA.tracked, 14)
  const b = dailyXp(sideB.tracked, 14)
  let start = 0
  while (start < a.length - 7 && a[start].xp === 0 && b[start].xp === 0) start++
  return { a: a.slice(start), b: b.slice(start) }
})
const daysA = computed(() => days.value.a)
const daysB = computed(() => days.value.b)

// The overall gain row drives the split bar; the 24 skill rows (Overall left out) drive the skill pips.
const gainRow = computed(() => headline.value.find((r) => r.key === 'gain') || { a: 0, b: 0, winner: null })
const gainDiff = computed(() => Math.abs(gainRow.value.a - gainRow.value.b))
const shareTotal = computed(() => Math.max(gainRow.value.a, 0) + Math.max(gainRow.value.b, 0))
const pctA = computed(() => (shareTotal.value ? Math.round((Math.max(gainRow.value.a, 0) / shareTotal.value) * 100) : 50))
const skillPips = computed(() => skillRows.value.filter((r) => r.skill !== 'Overall'))
function pipTitle(r) {
  const gain = (g) => (g > 0 ? `+${formatXp(g)}` : 'no gain')
  return `${r.skill}: ${sideA.player.displayName} ${gain(r.a.gain)}, ${sideB.player.displayName} ${gain(r.b.gain)}`
}

const leader = computed(() => headline.value.find((r) => r.key === 'gain')?.winner || null)
const verdict = computed(() => {
  if (!ready.value) return ''
  const row = headline.value.find((r) => r.key === 'gain')
  const nameOf = (k) => (k === 'a' ? sideA.player.displayName : sideB.player.displayName)
  if (!row.a && !row.b) return `Neither player has gained XP ${periodPhrase.value}.`
  if (!row.winner) return `Dead heat: both players gained ${formatXp(row.a)} XP ${periodPhrase.value}.`
  const w = row.winner
  const other = w === 'a' ? 'b' : 'a'
  const diff = Math.abs(row.a - row.b)
  return `${nameOf(w)} gained ${formatXp(diff)} more XP than ${nameOf(other)} ${periodPhrase.value}, and leads in ${leads.value[w]} of 24 skills.`
})


const streakOf = (k) => headline.value.find((r) => r.key === 'streak')?.[k] ?? 0
const highlightFor = (side, key) => ({
  name: side.player.displayName,
  streak: streakOf(key),
  best: bestDay(side.tracked, 30),
  top: topGainSkill(skillRows.value, key),
})
const highlightA = computed(() => (ready.value ? highlightFor(sideA, 'a') : { name: '', streak: 0, best: null, top: null }))
const highlightB = computed(() => (ready.value ? highlightFor(sideB, 'b') : { name: '', streak: 0, best: null, top: null }))

// --- actions ------------------------------------------------------------------------------------------------------
async function copyLink() {
  track('compare_share_copy', { item: hasNames.value ? `${nameA.value} vs ${nameB.value}`.toLowerCase() : '' })
  try {
    const link = new URL(window.location.href)
    link.searchParams.set('from', 'share')
    await navigator.clipboard.writeText(link.toString())
    showToast('Link copied.')
    return true
  } catch {
    showToast('Could not copy, copy the address bar instead.')
    return false
  }
}
function iAm(name) {
  setMe(name)
  showToast(`Saved ${name} as you, the players you follow will compare against them.`)
  track('compare_set_me')
}
async function toggleRival(name) {
  const now = await toggleFollowing(name)
  // null: the visitor was asked to sign in, nothing changed.
  if (now === null) return
  showToast(now ? `Following ${name}.` : `Unfollowed ${name}.`)
  track(now ? 'follow' : 'unfollow', { source: 'compare' })
}
</script>
