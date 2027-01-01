<template>
  <div class="cf">
    <header class="cf-head">
      <h1>Campfires</h1>
      <p>Today’s most trained skills<template v-if="data && data.players"> · <b>{{ formatNum(data.players) }}</b> {{ data.players === 1 ? 'player' : 'players' }}</template></p>
      <!-- Opening the page brings everyone's XP up to date; this says that is still going on -->
      <p class="cf-now" aria-live="polite">
        <span v-if="data?.updating" class="cf-updating"><i aria-hidden="true"></i>Updating everyone’s XP</span>
        <span v-if="landing" class="cf-said sr-only">{{ whoLanded }} added +{{ formatXp(landing.gain) }} {{ landing.skill }}</span>
      </p>
    </header>

    <p v-if="failed && !data" class="empty-hint cf-state" role="alert">The fires could not be loaded. <button type="button" class="cf-link" @click="load">Try again</button></p>
    <p v-else-if="!data" class="empty-hint cf-state" aria-busy="true">Gathering the fires…</p>
    <div v-else-if="!data.fires.length" class="cf-empty">
      <CampFire :size="120" :lit="false" />
      <p><b>No fires yet today.</b> The day started at 6 AM Eastern, and the first XP seen lights one.</p>
      <CampfireYesterday v-if="data.yesterday" :yesterday="data.yesterday" :me="me" @choose="choose" @share="winner = $event" />
    </div>

    <template v-else>
      <div class="cf-row" role="group" aria-label="The biggest fires">
        <button v-for="(f, i) in big" :key="f.skill" type="button" class="cf-pick" :class="{ on: f.skill === skill, 'is-flaring': isFlaring(f.skill) }" :aria-pressed="f.skill === skill" @click="choose(f.skill)">
          <!-- Keyed by what set it off, so that two things in a row on one fire each do so -->
          <span :key="flareKey(f.skill)" class="cf-flames" :style="{ '--k': SIZES[i] }">
            <CampFire :size="150" :stage="f.stage?.key" />
            <span v-if="isFlaring(f.skill)" class="cf-burst" aria-hidden="true">
              <i v-for="(s, n) in SPARKS" :key="n" :style="sparkStyle(s)"></i>
              <b v-if="landing?.skill === f.skill"><span>{{ whoLanded }}</span> <em>+{{ formatXp(landing.gain) }}</em></b>
            </span>
          </span>
          <span class="cf-rank" :class="`is-${i + 1}`">{{ ordinal(i + 1) }}</span>
          <img class="cf-ic" :src="skillIconSrc(f.skill)" alt="" width="32" height="32" />
          <b>{{ f.skill }}</b>
          <small>{{ formatNum(f.count) }} here · {{ formatXp(f.xp) }}</small>
          <em v-if="data.mine[f.skill]" class="cf-you">You +{{ formatXp(data.mine[f.skill]) }}</em>
        </button>
      </div>
      <CampfirePicker :fires="data.fires" :mine="data.mine" :selected="skill" :me="me" @choose="choose" />

      <div class="cf-main">
        <section ref="fireEl" class="cf-fire" :aria-label="`The ${skill} fire`">
          <div class="cf-fire-head">
            <span class="cf-emblem" :class="{ 'is-flaring': stoked?.skill === skill }"><img class="cf-ic" :src="skillIconSrc(skill)" alt="" width="36" height="36" /></span>
            <div class="cf-fire-title">
              <h2>The {{ skill }} fire</h2>
              <p v-if="open"><span v-if="open.xp" class="cf-stage">{{ open.stage.label }}</span>{{ formatNum(open.count) }} {{ open.count === 1 ? 'player' : 'players' }} around it</p>
            </div>
            <p v-if="open" class="cf-total" :title="`${formatNum(open.xp)} XP today`"><b>{{ formatXp(open.xp) }}</b><small>XP today</small></p>
          </div>

          <p v-if="fireFailed && !open" class="empty-hint" role="alert">This fire could not be loaded. <button type="button" class="cf-link" @click="loadFire">Try again</button></p>
          <p v-else-if="!open" class="empty-hint" aria-busy="true">Pulling up to the fire…</p>
          <template v-else>
            <CampfireStages :stage="open.stage" :stages="data.stages" />

            <div class="cf-acts">
              <button type="button" class="cf-warm" :class="{ on: open.warmed, 'is-flaring': stoked?.skill === skill }" :aria-pressed="open.warmed" :disabled="warming" @click="warm">
                <FlameIcon />{{ open.warmed ? 'Hands warmed' : 'Warm your hands' }}<span class="cf-count">{{ formatNum(open.warms) }}</span>
                <span v-if="stoked?.skill === skill" :key="stoked.id" class="cf-burst" aria-hidden="true"><i v-for="(s, n) in SPARKS" :key="n" :style="sparkStyle(s)"></i></span>
              </button>
              <button v-if="myGain" type="button" class="cf-share" @click="sharing = true"><ShareIcon name="share" />{{ open.stage.key === 'bonfire' ? 'Share the bonfire' : 'Share my logs' }}</button>
            </div>

            <div v-if="open.keeper" class="cf-keeper" title="Whoever is 1st on this fire when the day ends (6 AM Eastern) becomes its Firekeeper">
              <RouterLink class="cf-ava" :to="{ name: 'playerDetail', params: { username: open.keeper.username } }" tabindex="-1" aria-hidden="true"><PlayerAvatar :name="open.keeper.username" /></RouterLink>
              <p>
                <small><FlameIcon />Yesterday’s Firekeeper</small>
                <RouterLink :to="{ name: 'playerDetail', params: { username: open.keeper.username } }">{{ open.keeper.displayName }}</RouterLink>
              </p>
              <em>+{{ formatXp(open.keeper.gain) }}</em>
              <button v-if="data.yesterday" type="button" class="cf-keeper-share" :aria-label="`Share ${open.keeper.displayName}’s win`" title="Share this Firekeeper" @click="winner = skill"><ShareIcon name="share" /></button>
            </div>

            <div class="cf-around">
              <h3 v-if="rows.length">Around the fire</h3>
              <ol v-if="rows.length" class="cf-campers">
                <li v-for="c in rows" :key="c.username" :class="{ 'is-you': isViewer(c), 'is-sharer': isSharer(c) }">
                  <span class="cf-place"><span class="cf-rank" :class="`is-${c.place}`">{{ ordinal(c.place) }}</span></span>
                  <RouterLink class="cf-ava" :to="{ name: 'playerDetail', params: { username: c.username } }" tabindex="-1" aria-hidden="true"><PlayerAvatar :name="c.username" /></RouterLink>
                  <span class="cf-who">
                    <span class="cf-name"><RouterLink :to="{ name: 'playerDetail', params: { username: c.username } }">{{ c.displayName }}</RouterLink><PlayerBadge :label="c.badge || ''" :claimed="c.claimed" /><RelationMark :name="c.username" /><span v-if="isKeeper(c)" class="cf-kept" title="Yesterday’s Firekeeper"><FlameIcon /></span></span>
                    <small>{{ c.level > c.startLevel ? `Reached level ${c.level} today` : `Level ${c.level}` }}</small>
                    <span class="cf-part" aria-hidden="true"><i :style="{ width: `${Math.max(partOf(c), 2)}%` }" /></span>
                  </span>
                  <span class="cf-gain" :title="`+${formatNum(c.gain)} XP today`"><b>+{{ formatXp(c.gain) }}</b><small>{{ partOf(c) < 1 ? 'under 1%' : `${Math.round(partOf(c))}%` }} of the fire</small></span>
                  <span class="cf-act">
                    <em v-if="isViewer(c)">You</em>
                    <button v-else type="button" class="cf-follow" :class="{ on: isFollowing(c.displayName) }" :aria-pressed="isFollowing(c.displayName)" @click="follow(c)">{{ isFollowing(c.displayName) ? 'Following' : 'Follow' }}</button>
                  </span>
                </li>
              </ol>
              <p v-else class="empty-hint">Nobody has put anything on this fire today.</p>

              <p class="cf-foot">
                <button v-if="open.campers.length > SHOWN" type="button" class="cf-link" @click="all = !all">{{ all ? 'Show fewer' : `See ${open.count > open.campers.length ? `the top ${open.campers.length}` : `all ${open.count}`}` }}</button>
                <span v-if="!myGain">Train {{ skill }} today and you will show here once the hiscores update, usually after you log out.</span>
              </p>
            </div>
          </template>
        </section>

        <div class="cf-side">
          <CampfireYesterday v-if="data.yesterday" :yesterday="data.yesterday" :me="me" @choose="choose" @share="winner = $event" />
          <aside class="cf-say" aria-labelledby="cf-say-h">
            <h2 id="cf-say-h">Say something</h2>
            <div class="cf-phrases">
              <button v-for="p in data.phrases" :key="p.key" type="button" :disabled="saying" @click="say(p)">{{ p.text }}</button>
            </div>
            <p class="cf-note">Set phrases keep it friendly. One line per fire.</p>
            <ul v-if="open && open.says.length" class="cf-feed">
              <li v-for="(s, i) in open.says" :key="i" :class="{ 'is-mine': s.mine }">
                <span class="cf-ava" aria-hidden="true"><PlayerAvatar v-if="s.username" :name="s.username" /><FlameIcon v-else /></span>
                <div>
                  <span class="cf-by"><RouterLink v-if="s.username" :to="{ name: 'playerDetail', params: { username: s.username } }">{{ s.who }}</RouterLink><b v-else>{{ s.mine ? 'You' : s.who }}</b><small>{{ when(s.at) }}</small></span>
                  <p>{{ s.text }}</p>
                </div>
              </li>
            </ul>
            <p v-else-if="open" class="empty-hint">Nobody has said anything yet.</p>
          </aside>
        </div>
      </div>
    </template>

    <CampfireShareModal v-if="sharing && open && myGain" :fire="open" :player="open.you.displayName" :gain="myGain" @close="sharing = false" />
    <CampfireWinnerModal v-if="winner && data?.yesterday && winning !== undefined" :yesterday="data.yesterday" :skill="winner" :keeper="winning" :mine="!!winning && isViewer(winning)" @close="winner = ''" />
  </div>
</template>

<script setup>
import '@/assets/css/campfires+wrapped.css'
import '@/assets/css/campfires.css'
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import CampFire from '@/components/campfires/CampFire.vue'
import CampfirePicker from '@/components/campfires/CampfirePicker.vue'
import CampfireShareModal from '@/components/campfires/CampfireShareModal.vue'
import CampfireStages from '@/components/campfires/CampfireStages.vue'
import CampfireWinnerModal from '@/components/campfires/CampfireWinnerModal.vue'
import CampfireYesterday from '@/components/campfires/CampfireYesterday.vue'
import FlameIcon from '@/components/campfires/FlameIcon.vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import PlayerBadge from '@/components/PlayerBadge.vue'
import RelationMark from '@/components/RelationMark.vue'
import ShareIcon from '@/components/ShareIcon.vue'
import { campfiresApi } from '@/api/campfires'
import { ApiError } from '@/api/client'
import { useFollowing } from '@/composables/useFollowing'
import { useLivePoll } from '@/composables/useLivePoll'
import { useRivals } from '@/composables/useRivals'
import { useToast } from '@/composables/useToast'
import { track } from '@/utils/analytics'
import { ordinal } from '@/utils/competitionRecord'
import { SKILL_NAMES, formatXp, skillIconSrc } from '@/utils/osrsSkills'
import { setPageMeta } from '@/utils/pageMeta'
import { formatRelative } from '@/utils/time'

// Only the biggest fires are listed. How large each is drawn goes by rank: clear steps, even when two skills are close on XP.
const SIZES = [1, 0.84, 0.72, 0.6, 0.55, 0.5]
const BIG = SIZES.length
const SHOWN = 5
// How long each piece of landing XP is shown, and the most that are queued from one reading (the biggest).
const LANDING_MS = 3500
const LANDING_MAX = 5
// How long a fire flares for someone warming their hands at it.
const STOKE_MS = 2700
// Where the sparks of a landing fly to (across, up) and how long each waits, in seconds.
const SPARKS = [[-70, -70, 0], [-48, -122, 0.15], [-22, -150, 0.05], [8, -164, 0.25], [30, -138, 0.1], [56, -112, 0.3], [72, -64, 0.02], [-60, -34, 0.35], [62, -28, 0.2], [-8, -108, 0.4]]

const route = useRoute()
const router = useRouter()
// The visitor's own player, as chosen elsewhere on the site: marks their row and lets them share their part.
const { me } = useRivals()
const { isFollowing, toggle } = useFollowing()
const { showToast } = useToast()

const data = ref(null)
const failed = ref(false)
const fire = ref(null)
const fireFailed = ref(false)
const all = ref(false)
const sharing = ref(false)
// The skill whose Firekeeper is being shared, if any.
const winner = ref('')
const warming = ref(false)
const saying = ref(false)

const formatNum = (n) => Number(n || 0).toLocaleString('en-US')
const same = (a, b) => String(a || '').toLowerCase() === String(b || '').toLowerCase()

// The fire in the address, else the one first opened: of the listed fires the one the viewer has put the most on, else any other they are at,
// else the biggest. It stays put as the figures update under it.
const asked = computed(() => SKILL_NAMES.find((s) => same(s, route.params.skill)) || '')
const first = ref('')
const skill = computed(() => asked.value || first.value)
function firstFire({ fires, mine }) {
  const own = Object.keys(mine || {}).sort((a, b) => mine[b] - mine[a])
  const listed = fires.slice(0, BIG).map((f) => f.skill)
  return own.find((s) => listed.includes(s)) || own[0] || listed[0] || ''
}
// What has come back for the fire on screen (never the one just left).
const open = computed(() => (fire.value && fire.value.skill === skill.value ? fire.value : null))

const big = computed(() => (data.value?.fires || []).slice(0, BIG))

// XP that arrives while the page is open lands one piece at a time: its fire flares and who added it rises out of it. Only the listed fires
// can show that, so XP for other skills is passed over, as is whatever had landed before the page opened.
const landing = ref(null)
let known = null
const queue = []
let landingTimer = null
function land() {
  landing.value = queue.shift() || null
  landingTimer = landing.value ? setTimeout(land, LANDING_MS) : null
}
function notice(items = [], fires = []) {
  const listed = new Set(fires.slice(0, BIG).map((f) => f.skill))
  const fresh = known ? items.filter((l) => !known.has(l.id) && listed.has(l.skill)) : []
  known = new Set(items.map((l) => l.id))
  if (!fresh.length) return
  queue.push(...fresh.sort((a, b) => b.gain - a.gain).slice(0, LANDING_MAX))
  if (!landingTimer) land()
}
onBeforeUnmount(() => clearTimeout(landingTimer))

// Warming your hands sets the fire off for a moment: sparks from the button, and the fire flares, here and in the row.
const stoked = ref(null)
let stokes = 0
let stokeTimer = null
function stoke(name) {
  clearTimeout(stokeTimer)
  stoked.value = name ? { skill: name, id: `warm#${++stokes}` } : null
  if (name) stokeTimer = setTimeout(() => (stoked.value = null), STOKE_MS)
}
onBeforeUnmount(() => clearTimeout(stokeTimer))
const isFlaring = (name) => landing.value?.skill === name || stoked.value?.skill === name
const flareKey = (name) => (stoked.value?.skill === name ? stoked.value.id : landing.value?.skill === name ? landing.value.id : name)
const sparkStyle = ([x, y, delay]) => ({ '--x': `${x}px`, '--y': `${y}px`, '--d': `${delay}s` })

async function load() {
  try {
    const res = await campfiresApi.list(me.value)
    data.value = res
    notice(res.landed, res.fires)
    // A new day (6 AM) can put out the fire that was open.
    if (!res.fires.some((f) => f.skill === first.value)) first.value = firstFire(res)
    failed.value = false
  } catch {
    failed.value = true
  }
}
async function loadFire() {
  const wanted = skill.value
  if (!wanted) return
  try {
    const res = await campfiresApi.fire(wanted, me.value)
    if (wanted !== skill.value) return
    fire.value = res
    fireFailed.value = false
  } catch {
    if (wanted === skill.value) fireFailed.value = true
  }
}
watch(skill, () => {
  all.value = false
  sharing.value = false
  fireFailed.value = false
  stoke(null)
  loadFire()
})
onMounted(() => {
  track('campfires_open', { skill: asked.value || 'none' })
  load()
  loadFire()
})
useLivePoll(() => Promise.all([load(), loadFire()]), 20_000)
// A name added from the page: read everything again as them, opening their fire unless the address already names one.
watch(me, () => {
  first.value = ''
  load()
  loadFire()
})

const fireEl = ref(null)
async function choose(name) {
  track('campfire_pick', { skill: name })
  // Read first: the page is shorter while the next fire loads, which would hide that this one was scrolled past.
  const above = fireEl.value?.getBoundingClientRect().top < 0
  await router.replace({ name: 'campfires', params: { skill: name.toLowerCase() } })
  await nextTick()
  // The fire's own details can be off screen: below the fold on a phone, or above for a skill picked from yesterday. Bring them in.
  const top = fireEl.value?.getBoundingClientRect().top
  if (above || top > window.innerHeight * 0.8) fireEl.value.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

// The first few, then everyone sent when asked for, with the viewer's own row added below when it is further down.
const rows = computed(() => {
  if (!open.value) return []
  const list = all.value ? open.value.campers : open.value.campers.slice(0, SHOWN)
  const you = open.value.you
  return you && !list.some((c) => same(c.username, you.username)) ? [...list, you] : list
})
const isViewer = (c) => same(c.username, me.value)
// How much of the fire's XP this camper put on it, out of 100.
const partOf = (c) => (open.value?.xp ? Math.min((c.gain / open.value.xp) * 100, 100) : 0)
const whoLanded = computed(() => (!landing.value ? '' : isViewer(landing.value) ? 'You' : landing.value.displayName))
const isKeeper = (c) => same(c.username, open.value?.keeper?.username)
// The Firekeeper being shared: from yesterday's top fires, or the open fire's own. Undefined when neither has that skill.
const winning = computed(() => {
  const listed = data.value?.yesterday?.fires.find((f) => f.skill === winner.value)
  if (listed) return listed.keeper
  return open.value?.skill === winner.value ? open.value.keeper : undefined
})
const isSharer = (c) => !isViewer(c) && same(c.username, route.query.player)
const myGain = computed(() => open.value?.you?.gain || 0)

async function follow(c) {
  const on = await toggle(c.displayName)
  if (on !== null) track('campfire_follow', { on: String(on) })
}

async function warm() {
  if (!open.value || warming.value) return
  warming.value = true
  const wanted = open.value.skill
  const on = !open.value.warmed
  // Straight away, without waiting for the server; taking it back is quiet.
  stoke(on ? wanted : null)
  try {
    const res = await campfiresApi.warm(wanted, on)
    if (fire.value?.skill === wanted) fire.value = { ...fire.value, ...res }
    if (on) track('campfire_warm', { skill: wanted })
  } catch (err) {
    stoke(null)
    showToast(err instanceof ApiError ? err.message : 'That did not work, try again.')
  } finally {
    warming.value = false
  }
}

async function say(phrase) {
  if (!open.value || saying.value) return
  saying.value = true
  const wanted = open.value.skill
  try {
    const res = await campfiresApi.say(wanted, phrase.key)
    if (fire.value?.skill === wanted) fire.value = { ...fire.value, ...res }
    track('campfire_say', { skill: wanted, phrase: phrase.key })
  } catch (err) {
    showToast(err instanceof ApiError ? err.message : 'That did not work, try again.')
  } finally {
    saying.value = false
  }
}
const when = (at) => {
  const rel = formatRelative(at)
  return /^\d+[mhd]$/.test(rel) ? `${rel} ago` : rel
}

watch(
  asked,
  (name) =>
    setPageMeta({
      title: name ? `The ${name} Fire: Campfires` : 'Campfires: What Everyone Is Training Today',
      description: 'Every skill trained today in Old School RuneScape has a campfire, and the more XP it gets, the bigger it burns. See who is around each fire, follow them and warm your hands.',
      path: name ? `/campfires/${name.toLowerCase()}` : '/campfires',
    }),
  { immediate: true },
)
</script>
