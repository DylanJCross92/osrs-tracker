<template>
  <div class="tw">
    <p v-if="loading" class="tw-note" aria-live="polite">Looking for twins…</p>

    <section v-else-if="getting" class="tw-msg" aria-live="polite">
      <h1>Lining up everyone's curves…</h1>
      <p>We are working out the XP curve of every tracked player. It takes a few minutes the first time, and your twin appears by itself.</p>
    </section>

    <section v-else-if="importing" class="tw-msg" aria-live="polite">
      <h1>Pulling in {{ importing }}'s history…</h1>
      <p>We are bringing in what Wise Old Man has tracked for them. This takes up to a minute, and the twin appears by itself.</p>
    </section>

    <section v-else-if="problem" class="tw-msg" role="alert">
      <h1>{{ problem.title }}</h1>
      <p>{{ problem.text }}</p>
      <div class="tw-actions">
        <button v-if="problem.retry" class="btn btn-primary" type="button" @click="load()">Try again</button>
        <RouterLink v-if="problem.back" class="btn btn-ghost" :to="problem.back">{{ problem.backLabel }}</RouterLink>
      </div>
      <div v-if="problem.box" class="tw-find">
        <PlannerPlayerBox v-bind="boxProps" @update:username="typed = $event" @submit="take(typed)" @pick="(p) => take(p.displayName || p.username)" @focus="focused = true" @blur="focused = false" />
      </div>
    </section>

    <!-- No name yet: the finder -->
    <template v-else-if="!name">
      <header class="tw-landing">
        <span class="tw-stamp">Account twin</span>
        <div class="tw-landing-venn"><TwinVenn idle /></div>
        <h1>Is there someone out there who <span>grew just like you</span>?</h1>
        <p class="tm-lead">We line your total XP up against every tracked account, to find the one that followed the same curve, how far behind or ahead of you they are, and what they did next.</p>
        <div class="tw-find">
          <button v-if="ownName" class="btn btn-primary tw-me" type="button" :disabled="finding" @click="take(ownName)">Find {{ ownName }}'s twin</button>
          <p v-if="ownName" class="tw-or">or type another name</p>
          <PlannerPlayerBox v-bind="boxProps" @update:username="typed = $event" @submit="take(typed)" @pick="(p) => take(p.displayName || p.username)" @focus="focused = true" @blur="focused = false" />
        </div>
      </header>
      <ol class="tw-how">
        <li><b>1</b><span>We turn your history into the days you passed each XP milestone.</span></li>
        <li><b>2</b><span>We line that up against everyone else, however far behind or ahead.</span></li>
        <li><b>3</b><span>The closest curve is your twin. See where you matched, where you split, and what they did next.</span></li>
      </ol>
    </template>

    <TwinScan v-else-if="scanning" :names="data.scanned" :total="data.match.pool" @done="scanning = false" />

    <!-- The twin -->
    <template v-else-if="data">
      <TwinMatch :key="`${data.player.username}|${data.twin.username}`" :data="data" :is-mine="isMine" :card-url="cardUrl" @share="shareOpen = true">
        <template v-if="data.kinds?.length" #kinds>
          <p class="tm-eyebrow">Keep digging</p>
          <h2>{{ isMine ? 'More ways to match' : `More ways to match ${data.player.displayName}` }}</h2>
          <p class="tm-sub">The closest curve is only one kind of match. These are the other people hiding in the data.</p>
          <ul class="tm-kinds">
            <li v-for="(k, i) in data.kinds" :key="k.kind" :class="`is-${k.kind}`" :style="{ '--i': i, '--p': (k.stat?.pct ?? 0) / 100 }">
              <RouterLink :to="pair(k.username, k.kind === 'pace' ? '' : k.kind)">
                <span class="tm-kind-top">
                  <span class="tm-kind-face"><PlayerAvatar :name="k.displayName" /><i class="tm-kind-badge"><TwinKindIcon :kind="k.kind" /></i></span>
                  <span class="tm-kind-label">{{ k.label }}</span>
                </span>
                <b class="tm-kind-name">{{ k.displayName }}</b>
                <span v-if="k.stat" class="tm-kind-stat"><strong>{{ k.stat.value }}</strong><small>{{ k.stat.label }}</small></span>
                <span v-if="k.stat?.pct != null" class="tm-kind-bar" aria-hidden="true"><i /></span>
                <span class="tm-kind-note">{{ k.detail || k.note }}</span>
                <span class="tm-kind-go" aria-hidden="true">See the match <i>→</i></span>
              </RouterLink>
            </li>
          </ul>
        </template>
        <template #more>
          <div v-if="data.others.length" class="tw-others">
            <h3>Other twins</h3>
            <ul>
              <li v-for="o in data.others" :key="o.username">
                <RouterLink :to="pair(o.username)"><b>{{ o.displayName }}</b><span>{{ Math.round(o.score) }}% {{ data.basis === 'stats' ? 'alike' : 'match' }}</span><span v-if="o.lag != null">{{ lagPhrase(o.lag) }}</span></RouterLink>
              </li>
            </ul>
          </div>
          <div v-if="isMine" class="tw-yours tw-find">
            <h3>Think a friend is more like you?</h3>
            <p class="tw-or">Type their name to see how you two compare, with a showdown.</p>
            <PlannerPlayerBox v-bind="boxProps" placeholder="Their OSRS name" @update:username="typed = $event" @submit="compare(typed)" @pick="(p) => compare(p.displayName || p.username)" @focus="focused = true" @blur="focused = false" />
          </div>
          <div v-if="!isMine" class="tw-yours tw-find">
            <h3>Now find yours</h3>
            <button v-if="ownName" class="btn btn-primary tw-me" type="button" :disabled="finding" @click="take(ownName)">Find {{ ownName }}'s twin</button>
            <p v-if="ownName" class="tw-or">or another player</p>
            <PlannerPlayerBox v-bind="boxProps" placeholder="Your OSRS name" @update:username="typed = $event" @submit="take(typed)" @pick="(p) => take(p.displayName || p.username)" @focus="focused = true" @blur="focused = false" />
          </div>
        </template>
      </TwinMatch>
      <p v-if="data.basis === 'stats'" class="tw-foot">Matched on current stats against {{ (data.match.pool - 1).toLocaleString('en-US') }} tracked players, because there is not enough tracked history yet to line up a curve. Come back after a month for a twin that follows your path.</p>
      <p v-else class="tw-foot">Matched against {{ (data.match.pool - 1).toLocaleString('en-US') }} tracked players with at least {{ data.minDays }} days of history. Not a science, just a fun way to see your own curve.</p>
      <TwinShareModal v-if="shareOpen" :data="data" :with-name="withName" :kind="kindName" :link="link" :text="message" :neutral="!isMine" @close="shareOpen = false" />
    </template>
  </div>
</template>

<script setup>
import '@/assets/css/twin.css'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import PlannerPlayerBox from '@/components/planner/PlannerPlayerBox.vue'
import TwinMatch from '@/components/twin/TwinMatch.vue'
import TwinShareModal from '@/components/twin/TwinShareModal.vue'
import TwinKindIcon from '@/components/twin/TwinKindIcon.vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import TwinScan from '@/components/twin/TwinScan.vue'
import TwinVenn from '@/components/twin/TwinVenn.vue'
import { ApiError } from '@/api/client'
import { playersApi } from '@/api/players'
import { twinApi } from '@/api/twin'
import { recordRecent } from '@/composables/useRecentPlayers'
import { useMyPlayer } from '@/composables/useMyPlayer'
import { usePlayersStore } from '@/stores/players'
import { track } from '@/utils/analytics'
import { setPageMeta } from '@/utils/pageMeta'
import { sameName } from '@/utils/sameName'
import { KIND_COPY, lagPhrase, seenTwins } from '@/utils/twin'

// /twin is the finder, /twin/<name> is that player's account twin and /twin/<name>?with=<other> is how they match one particular player.
const route = useRoute()
const router = useRouter()
const store = usePlayersStore()
const { ownName } = useMyPlayer()

const name = computed(() => String(route.params.username || ''))
const withName = computed(() => String(route.query.with || ''))
const kindName = computed(() => (['skill', 'evil', 'future'].includes(route.query.kind) ? String(route.query.kind) : ''))

const loading = ref(false)
const importing = ref('')
const getting = ref(false)
const problem = ref(null)
const data = ref(null)
const scanning = ref(false)

const isMine = computed(() => !!data.value && !!ownName.value && (sameName(data.value.player.displayName, ownName.value) || sameName(data.value.player.username, ownName.value)))
const lonely = computed(() => !!data.value && (data.value.kind === 'skill' || data.value.kind === 'evil' ? false : data.value.match.score < 45))
const shareOpen = ref(false)
const cardUrl = computed(() => twinApi.imageUrl(data.value.player.username, withName.value, { kind: kindName.value, neutral: !isMine.value }))

let timer = null
let tries = 0
let asked = 0
const place = (n) => ({ name: 'twin', params: { username: n } })
const KIND_LINKS = ['skill', 'evil', 'future']
const pair = (other, kind = '') => ({ name: 'twin', params: { username: name.value }, query: { with: other, ...(KIND_LINKS.includes(kind) ? { kind } : {}) } })

async function load(quiet = false) {
  clearTimeout(timer)
  const mine = ++asked
  problem.value = null
  if (!name.value) {
    data.value = null
    importing.value = ''
    loading.value = false
    setPageMeta({ title: 'OSRS Account Twin: whose XP curve matches yours?', description: 'Find the Old School RuneScape account that grew along the same curve as yours, how far behind or ahead they are, and what they did next. Free.', path: '/twin' })
    return
  }
  if (!quiet) {
    loading.value = true
    importing.value = ''
    getting.value = false
    tries = 0
    scanning.value = false
    data.value = null
  }
  let answer
  try {
    answer = { value: await twinApi.get(name.value, withName.value, kindName.value) }
  } catch (error) {
    answer = { error }
  }
  if (mine !== asked) return
  loading.value = false
  if (answer.error) {
    problem.value =
      answer.error instanceof ApiError && answer.error.status === 404
        ? { title: `We do not track ${name.value} yet`, text: 'Type the name below and we will add them, then find their twin.', box: true }
        : { title: "We couldn't load this", text: 'Something went wrong on the way, so try again in a moment.', retry: true }
    return
  }
  const d = answer.value
  const who = d.player?.displayName || name.value
  if (d.status === 'importing') {
    if (++tries <= 50) {
      importing.value = who
      timer = setTimeout(() => load(true), 4000)
      return
    }
    problem.value = { title: 'Still pulling in the history', text: 'This one is taking a while. Try again in a few minutes.', retry: true }
    return
  }
  importing.value = ''
  if (d.status === 'building') {
    if (++tries <= 80) {
      getting.value = true
      timer = setTimeout(() => load(true), 5000)
      return
    }
    getting.value = false
    problem.value = { title: 'Still getting ready', text: 'We are still working out everyone\'s curves. Try again in a few minutes.', retry: true }
    return
  }
  getting.value = false
  const back = { back: { name: 'twin' }, backLabel: 'Find another twin' }
  if (d.status === 'too_new') problem.value = { title: `${who} needs a little more history`, text: `We need at least ${d.minDays} days of tracked XP to see the shape of an account. Come back in a while.`, ...back }
  else if (d.status === 'nobody') problem.value = { title: 'No twin to compare with yet', text: 'We do not have enough tracked accounts with history to compare against. Check back soon.', ...back }
  else if (d.status === 'no_pair') problem.value = { title: `${who} and ${d.other.displayName} do not line up`, text: 'These two do not share enough history to compare their curves.', back: place(name.value), backLabel: `${who}'s closest twin` }
  else if (d.status === 'unsupported') problem.value = { title: 'Not for Hardcore Worlds yet', text: 'Twins can only be found for the normal game for now.', ...back }
  if (problem.value) return
  data.value = d
  const key = `${d.player.username}|${d.twin.username}`.toLowerCase()
  // The scanning show is for finding your twin. A pair or a kind of match someone clicked straight into goes directly to the result.
  scanning.value = !withName.value && !kindName.value && !seenTwins.has(key)
  seenTwins.add(key)
  setPageMeta({
    title: lonely.value ? `${d.player.displayName} is one of a kind: OSRS account twin` : `${d.player.displayName} and ${d.twin.displayName}: OSRS ${d.kind && d.kind !== 'xp' && KIND_COPY[d.kind] ? `${KIND_COPY[d.kind].label.toLowerCase()}s` : 'account twins'}`,
    description: d.kind === 'skill' || d.kind === 'evil' ? `${Math.round(d.likeness ?? 0)}% of their skill mix is the same. Find your own account twin on TickGains.` : `${Math.round(d.match.score)}% of their total XP curves overlap. Find your own account twin on TickGains.`,
    path: `/twin/${encodeURIComponent(d.player.username)}`,
    noindex: true,
  })
  track('twin_view', { tier: d.match.tier.key, kind: d.kind || 'xp' })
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
const boxProps = computed(() => ({
  username: typed.value,
  lookingUp: finding.value,
  lookupError: findError.value,
  suggestions: suggestions.value,
  showRecent: focused.value && !typed.value.trim(),
  popover: false,
  placeholder: 'Your OSRS name',
}))
// Looks the name up (adding the player on the way) and gives back the tracked player, or null with the reason in findError.
async function resolveName(raw) {
  const wanted = String(raw || '').trim()
  if (!wanted || finding.value) return null
  if (!/^[A-Za-z0-9 _-]{1,12}$/.test(wanted)) {
    findError.value = 'Usernames are 1 to 12 characters: letters, numbers, spaces, hyphens or underscores.'
    return null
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
    return found
  } catch (err) {
    findError.value = err?.message || 'Could not find that player on the OSRS Hiscores.'
    return null
  } finally {
    finding.value = false
  }
}
async function take(raw) {
  const found = await resolveName(raw)
  if (found) router.push(place(found.username))
}
// How this player matches a friend: the pair page, with its showdown.
async function compare(raw) {
  const found = await resolveName(raw)
  if (!found) return
  track('twin_compare', { item: name.value.toLowerCase() })
  router.push(pair(found.username))
}

const link = computed(() => (data.value ? `${window.location.origin}${router.resolve(withName.value ? pair(withName.value, kindName.value) : kindName.value ? { name: 'twin', params: { username: data.value.player.username }, query: { kind: kindName.value } } : place(data.value.player.username)).fullPath}` : ''))
const message = computed(() => {
  const d = data.value
  if (!d) return ''
  if (d.kind === 'skill') return `${d.player.displayName} and ${d.twin.displayName} train almost the same skills in OSRS: ${Math.round(d.likeness ?? 0)}% the same mix. Who is your twin? #TickGains`
  if (d.kind === 'evil') return `${d.twin.displayName} is ${d.player.displayName}'s evil twin in OSRS: they train the opposite way. Who is yours? #TickGains`
  return `${d.player.displayName} and ${d.twin.displayName} are ${d.match.tier.label.toLowerCase()} in OSRS: ${Math.round(d.match.score)}% match. Who is your account twin? #TickGains`
})

onMounted(() => load())
watch([name, withName, kindName], () => route.name === 'twin' && load())
onBeforeUnmount(() => {
  clearTimeout(timer)
  clearTimeout(suggestTimer)
  asked++
})
</script>
