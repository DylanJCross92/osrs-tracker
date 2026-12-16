<template>
  <div class="wvs">
    <p v-if="loading" class="wvs-note" aria-live="polite">Looking back at {{ year }}…</p>

    <section v-else-if="importing" class="wvs-msg" aria-live="polite">
      <h1>Pulling in {{ importing }}'s history…</h1>
      <p>We are bringing in what Wise Old Man has tracked for them. This takes up to a minute, and the comparison opens by itself.</p>
    </section>

    <section v-else-if="problem" class="wvs-msg" role="alert">
      <h1>{{ problem.title }}</h1>
      <p>{{ problem.text }}</p>
      <div class="wvs-actions">
        <button v-if="problem.retry" class="btn btn-primary" type="button" @click="load()">Try again</button>
        <RouterLink v-if="bName" class="btn btn-ghost" :to="to(aName)">Pick someone else</RouterLink>
        <RouterLink class="btn btn-ghost" :to="{ name: 'wrappedLanding' }">TickGains Wrapped</RouterLink>
      </div>
    </section>

    <!-- One name in the link: the challenge itself, waiting for someone to take it -->
    <template v-else-if="a && !b">
      <header class="wvs-head">
        <p class="wvs-kicker">Wrapped {{ year }}</p>
        <h1 v-if="isMine">Who do you think you can beat?</h1>
        <h1 v-else>Think you can beat <span>{{ a.displayName }}'s</span> {{ year }}?</h1>
      </header>

      <div class="wvs-one">
        <span class="wvs-face"><PlayerAvatar :name="a.username" /></span>
        <b class="wvs-name">{{ a.displayName }}</b>
        <span class="wvs-title">{{ a.persona.title }}</span>
        <span class="wvs-xp">+{{ formatXp(a.totalXp) }} <small>XP</small></span>
        <span v-if="a.brag?.xp" class="wvs-brag">{{ a.brag.xp }}</span>
      </div>

      <div class="wvs-pick">
        <h2>{{ isMine ? 'Send them the challenge' : 'Put your year next to theirs' }}</h2>
        <template v-if="isMine">
          <p class="wvs-sub">They open the link, type their name, and see both years side by side.</p>
          <div class="wvs-actions">
            <CopyButton class="btn btn-primary" :action="copyLink"><ShareIcon name="link" :size="16" />Copy challenge link</CopyButton>
            <button v-if="canNativeShare" class="btn btn-ghost" type="button" @click="nativeShare"><ShareIcon name="share" :size="16" />Send it</button>
          </div>
          <p class="wvs-or">or type a friend's name and compare now</p>
        </template>
        <button v-if="myName" class="btn btn-primary wvs-me" type="button" :disabled="finding" @click="take(myName)">Compare with {{ myName }}</button>
        <p v-if="myName" class="wvs-or">or another player</p>
        <PlannerPlayerBox
          v-model:username="typed"
          :looking-up="finding"
          :lookup-error="findError"
          :suggestions="suggestions"
          :show-recent="focused && !typed.trim()"
          :popover="false"
          :placeholder="isMine ? `Your friend's OSRS name` : 'Your OSRS name'"
          @submit="take(typed)"
          @pick="(p) => take(p.displayName || p.username)"
          @focus="focused = true"
          @blur="focused = false"
        >
          <template #hint>
            <p class="pt-hint">{{ finding ? 'Reading their stats…' : 'Press Enter, or pick from the list. Free, no sign-up.' }}</p>
          </template>
        </PlannerPlayerBox>
      </div>
    </template>

    <!-- Both names: the two years, side by side -->
    <template v-else-if="a && b">
      <header class="wvs-head">
        <p class="wvs-kicker">Wrapped {{ year }}</p>
        <h1>{{ verdict }}</h1>
      </header>

      <div class="wvs-pair">
        <div v-for="(w, i) in [a, b]" :key="i" class="wvs-side" :class="{ won: result.winner === (i ? 'b' : 'a') }">
          <span class="wvs-face"><PlayerAvatar :name="w.username" /></span>
          <b class="wvs-name">{{ w.displayName }}</b>
          <span class="wvs-title">{{ w.persona.title }}</span>
        </div>
        <span class="wvs-vs" aria-hidden="true">VS</span>
      </div>

      <ul class="wvs-rows">
        <li v-for="r in result.rows" :key="r.key">
          <span class="wvs-label">{{ r.label }}</span>
          <b class="is-a" :class="{ lead: r.lead === 'a' }"><span class="sr-only">{{ a.displayName }}: </span>{{ r.a.text }}</b>
          <b class="is-b" :class="{ lead: r.lead === 'b' }"><span class="sr-only">{{ b.displayName }}: </span>{{ r.b.text }}</b>
          <span class="wvs-bar" aria-hidden="true"><i :class="{ lead: r.lead === 'a' }" :style="{ flexGrow: share(r, 'a') }" /><i :class="{ lead: r.lead === 'b' }" :style="{ flexGrow: share(r, 'b') }" /></span>
        </li>
      </ul>
      <p v-if="note" class="wvs-uneven">{{ note }}</p>

      <div class="wvs-actions">
        <CopyButton class="btn btn-primary" :action="copyLink"><ShareIcon name="link" :size="16" />Copy link</CopyButton>
        <button v-if="canNativeShare" class="btn btn-ghost" type="button" @click="nativeShare"><ShareIcon name="share" :size="16" />Share</button>
        <RouterLink class="btn btn-ghost" :to="to(aName)">Compare someone else</RouterLink>
      </div>
      <p class="wvs-stories">
        Watch the full story:
        <RouterLink :to="story(a)">{{ a.displayName }}</RouterLink>
        <span aria-hidden="true"> · </span>
        <RouterLink :to="story(b)">{{ b.displayName }}</RouterLink>
      </p>
    </template>
  </div>
</template>

<script setup>
import '@/assets/css/wrapped-versus.css'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CopyButton from '@/components/CopyButton.vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import ShareIcon from '@/components/ShareIcon.vue'
import PlannerPlayerBox from '@/components/planner/PlannerPlayerBox.vue'
import { ApiError } from '@/api/client'
import { cardsApi } from '@/api/cards'
import { playersApi } from '@/api/players'
import { recordRecent } from '@/composables/useRecentPlayers'
import { useMyPlayer } from '@/composables/useMyPlayer'
import { useToast } from '@/composables/useToast'
import { usePlayersStore } from '@/stores/players'
import { track } from '@/utils/analytics'
import { formatXp } from '@/utils/osrsSkills'
import { setPageMeta } from '@/utils/pageMeta'
import { sameName } from '@/utils/sameName'
import { wrappedYear } from '@/utils/wrapped'
import { compareYears, unevenNote } from '@/utils/wrappedVersus'

// "Think you can beat my year?": /wrapped/vs/<name> is the challenge, /wrapped/vs/<name>/<other> is the two years side by side.
const route = useRoute()
const router = useRouter()
const store = usePlayersStore()
const { ownName } = useMyPlayer()
const { showToast } = useToast()

const aName = computed(() => String(route.params.a || ''))
const bName = computed(() => String(route.params.b || ''))
const year = computed(() => wrappedYear(route.query.year))
const to = (first, second) => ({ name: 'wrappedVersus', params: { a: first, ...(second ? { b: second } : {}) }, query: { year: year.value } })
const story = (w) => ({ name: 'wrapped', params: { username: w.username }, query: { year: year.value } })

const loading = ref(true)
const importing = ref('')
const problem = ref(null)
const a = ref(null)
const b = ref(null)
const isMine = computed(() => !!a.value && !!ownName.value && (sameName(a.value.displayName, ownName.value) || sameName(a.value.username, ownName.value)))
// The visitor's own player, offered in one press when the challenge is from somebody else.
const myName = computed(() => (ownName.value && !isMine.value ? ownName.value : ''))

const result = computed(() => (a.value && b.value ? compareYears(a.value, b.value) : null))
const note = computed(() => (a.value && b.value ? unevenNote(a.value, b.value) : ''))
const verdict = computed(() => {
  const r = result.value
  if (!r) return ''
  if (!r.winner) return `Dead even, ${r.score.a} all`
  const [won, lost] = r.winner === 'a' ? ['a', 'b'] : ['b', 'a']
  return `${(won === 'a' ? a : b).value.displayName} takes ${year.value}, ${r.score[won]} to ${r.score[lost]}`
})
function share(row, side) {
  const total = row.a.value + row.b.value
  return total > 0 ? Math.max(row[side].value / total, 0.04) : 1
}

let timer = null
let tries = 0
let asked = 0
async function load(quiet = false) {
  clearTimeout(timer)
  const mine = ++asked
  problem.value = null
  if (!quiet) {
    loading.value = true
    importing.value = ''
    tries = 0
  }
  const names = [aName.value, bName.value].filter(Boolean)
  const answers = await Promise.all(names.map((n) => cardsApi.getWrapped(n, year.value).then((data) => ({ data }), (error) => ({ error }))))
  if (mine !== asked) return
  loading.value = false
  const waiting = answers.findIndex((r) => r.data?.importing)
  if (waiting >= 0 && ++tries <= 50) {
    importing.value = names[waiting]
    timer = setTimeout(() => load(true), 4000)
    return
  }
  importing.value = ''
  const bad = answers.findIndex((r) => r.error || r.data?.importing)
  if (bad >= 0) {
    const { error } = answers[bad]
    problem.value =
      !error || (error instanceof ApiError && error.status === 404)
        ? { title: `Not enough of ${year.value} to compare yet`, text: `We need a few days of tracked XP in ${year.value} for ${names[bad]} to build their year. Check the name is spelled right, or come back after they have played a bit.` }
        : { title: "We couldn't load this", text: 'Something went wrong on the way, so try again in a moment.', retry: true }
    a.value = b.value = null
    return
  }
  a.value = answers[0].data
  b.value = answers[1]?.data || null
  setPageMeta({
    title: b.value ? `${a.value.displayName} vs ${b.value.displayName}: ${year.value} OSRS Wrapped` : `Can you beat ${a.value.displayName}'s ${year.value}?`,
    description: `Two Old School RuneScape years side by side on TickGains Wrapped: XP, levels, streaks and more.`,
    path: `/wrapped/vs/${names.map(encodeURIComponent).join('/')}`,
    noindex: true,
  })
  if (b.value) track('wrapped_versus_view')
}

// The name box: the same one as everywhere else. A name we do not know yet is added on the way.
const typed = ref('')
const focused = ref(false)
const finding = ref(false)
const findError = ref('')
const suggestions = ref([])
let suggestTimer = null
watch(typed, (q) => {
  clearTimeout(suggestTimer)
  findError.value = ''
  const term = (q || '').trim()
  if (term.length < 2) {
    suggestions.value = []
    return
  }
  suggestTimer = setTimeout(async () => {
    try {
      const rows = await playersApi.search(term)
      if ((typed.value || '').trim() === term) suggestions.value = rows
    } catch {
      suggestions.value = []
    }
  }, 250)
})
async function take(raw) {
  const wanted = String(raw || '').trim()
  if (!wanted || finding.value) return
  if (!/^[A-Za-z0-9 _-]{1,12}$/.test(wanted)) {
    findError.value = 'Usernames are 1 to 12 characters: letters, numbers, spaces, hyphens or underscores.'
    return
  }
  if (sameName(wanted, a.value?.displayName) || sameName(wanted, a.value?.username)) {
    findError.value = `That is ${a.value.displayName}. Pick someone to put them up against.`
    return
  }
  finding.value = true
  findError.value = ''
  suggestions.value = []
  try {
    const find = () => store.players.find((p) => sameName(p.username, wanted) || sameName(p.displayName, wanted))
    await store.loadPlayer(wanted)
    if (!find()) await store.addPlayer(wanted)
    const found = find()
    if (!found) throw new Error('Could not find that player on the OSRS Hiscores.')
    recordRecent(found)
    typed.value = ''
    router.push(to(a.value.username, found.username))
  } catch (err) {
    findError.value = err?.message || 'Could not find that player on the OSRS Hiscores.'
  } finally {
    finding.value = false
  }
}

const link = computed(() => `${window.location.origin}${router.resolve(to(...[aName.value, bName.value].filter(Boolean))).fullPath}`)
const message = computed(() => (b.value ? `${verdict.value}. #TickGainsWrapped` : `Think you can beat my ${year.value} in OSRS? #TickGainsWrapped`))
const sent = (method) => track('wrapped_share', { method, slide: b.value ? 'versus' : 'challenge', item: aName.value.toLowerCase() })
async function copyLink() {
  sent('copy_link')
  try {
    await navigator.clipboard.writeText(link.value)
    showToast('Link copied!')
    return true
  } catch {
    showToast('Could not copy the link.')
    return false
  }
}
const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'
async function nativeShare() {
  sent('native')
  try {
    await navigator.share({ title: message.value, text: message.value, url: link.value })
  } catch {
    // Dismissed.
  }
}

onMounted(load)
watch([aName, bName, year], () => route.name === 'wrappedVersus' && load())
onBeforeUnmount(() => {
  clearTimeout(timer)
  clearTimeout(suggestTimer)
  asked++
})
</script>
