<template>
  <div class="vz">
    <ConfirmDelete :open="asking" title="Delete this visitor?" :name="journey?.label || ''" :text="`and their ${fmt(journey?.count || 0)} steps will be deleted for good. This cannot be undone.`" cancel-label="Keep visitor" confirm-label="Delete visitor" @cancel="asking = false" @confirm="removeVisitor" />
    <p v-if="listError" class="cl-banner is-error" role="alert">{{ listError }}</p>
    <p v-else-if="!list" class="st-empty">Loading…</p>
    <template v-else>
      <div class="vz-grid">
        <section class="st-card vz-list" aria-labelledby="vz-people">
          <div class="st-card-head">
            <h2 id="vz-people" class="sec-title">Visitors</h2>
            <input v-model.trim="filter" class="st-search" type="search" maxlength="80" placeholder="Name, page or action" aria-label="Search visitors by name or by what they did" />
          </div>
          <label v-if="silentCount" class="vz-hide">
            <input v-model="hideSilent" type="checkbox" />
            <span>Hide {{ silentCount }} with no interaction <small>(opened the page, left within seconds without clicking, scrolling or typing: often a link scanner)</small></span>
          </label>
          <p v-if="words.length" class="vz-found" role="status">
            <template v-if="searching">Searching what people did…</template>
            <template v-else-if="searchError">{{ searchError }}</template>
            <template v-else>{{ count(shown.length, 'visitor') }} matching, by name or by something they did in the last {{ rangeText(days) }}.<template v-if="results?.capped"> Only the most recent are listed.</template></template>
          </p>
          <p v-if="!list.visitors.length" class="st-empty">Nobody has been followed in this time yet. Visitors appear here from the first visit after this page shipped.</p>
          <p v-else-if="!shown.length" class="st-empty">{{ searching ? '' : `No visitor matches "${filter}".` }}</p>
          <ul v-else class="vz-people">
            <li v-for="v in shown" :key="v.key">
              <button type="button" class="vz-person" :class="{ on: v.key === selected }" :aria-pressed="v.key === selected" @click="pick(v.key)">
                <span class="vz-av" :class="v.kind" aria-hidden="true">{{ v.kind === 'account' ? v.label.charAt(0).toUpperCase() : v.kind === 'anon' ? '≈' : '?' }}</span>
                <span class="vz-who">
                  <b>{{ v.label }}</b>
                  <small v-if="v.sub">{{ v.sub }}</small>
                  <small v-else-if="v.note">{{ v.note }}</small>
                  <small>{{ v.kind === 'anon' && v.visits ? `about ${count(v.visits, 'visit')} · ` : '' }}{{ count(v.events, 'step') }} · {{ ago(v.last) }}<template v-if="v.silent"> · no interaction</template></small>
                  <small v-if="v.match" class="vz-match">{{ matchText(v.match) }}<template v-if="v.hits > 1"> · {{ fmt(v.hits) }} matching steps</template></small>
                </span>
              </button>
            </li>
          </ul>
        </section>

        <div ref="detail" class="vz-detail">
          <p v-if="!selected" class="st-card st-empty">No visitor to show yet.</p>
          <p v-else-if="journeyError" class="cl-banner is-error" role="alert">{{ journeyError }}</p>
          <p v-else-if="!journey" class="st-card st-empty">Loading…</p>
          <template v-else>
            <section class="st-card" aria-labelledby="vz-head">
              <div class="st-card-head">
                <div>
                  <h2 id="vz-head" class="sec-title">{{ journey.label }}</h2>
                  <p v-if="journey.sub" class="vz-sub">{{ journey.sub }}</p>
                  <p v-if="cameFrom" class="vz-sub">{{ cameFrom }}</p>
                </div>
                <div class="vz-head-side">
                  <span class="vz-kind">{{ journey.kind === 'account' ? 'Signed-in account' : journey.kind === 'anon' ? 'Several people, not told apart' : 'Not signed in' }}</span>
                  <span v-if="journey.silent" class="vz-kind vz-silent" title="The page was opened and left within seconds, and nothing a person does (a click, a scroll, a key) was seen. Often a link scanner or a very quick bounce.">No interaction</span>
                  <button v-if="journey.kind === 'visitor'" class="btn-text vz-delete" type="button" @click="asking = true">Delete visitor</button>
                </div>
              </div>
              <p v-if="deleteError" class="cl-banner is-error" role="alert">{{ deleteError }}</p>
              <div class="vz-tiles">
                <div><span>Steps</span><b>{{ fmt(journey.count) }}</b></div>
                <div><span>Pages viewed</span><b>{{ fmt(journey.pages) }}</b></div>
                <div><span>Visits</span><b>{{ fmt(journey.sessions.length) }}</b></div>
                <div><span>First seen</span><b class="is-small">{{ when(journey.first) }}</b></div>
                <div><span>Last seen</span><b class="is-small">{{ when(journey.last) }}</b></div>
              </div>
            </section>

            <section v-if="journey.daily.filter((d) => d.n).length > 1" class="st-card" aria-labelledby="vz-chart">
              <div class="st-card-head"><h2 id="vz-chart" class="sec-title">Activity per day</h2></div>
              <StatChart :labels="journey.daily.map((d) => d.day)" :series="series" empty-text="Nothing recorded for this visitor in this time." />
              <p class="st-note">Every step is one thing they did: a page opened, a button used, a share. Visits are split where they went quiet for 30 minutes.</p>
            </section>

            <section class="st-card" aria-labelledby="vz-steps">
              <div class="st-card-head"><h2 id="vz-steps" class="sec-title">What they did, newest first</h2></div>
              <p v-if="journey.kind === 'anon'" class="st-note">These steps come from browsers that asked not to be tracked, blocked the visitor id or cannot keep one, so they cannot be told apart. Their steps are split into visits wherever they went quiet for 10 minutes. A visit is roughly one person, but two people on the site at the same moment would sit in one visit.</p>
              <p v-if="journey.truncated" class="st-note">Showing the most recent part of a long history.</p>
              <p v-if="!journey.sessions.length" class="st-empty">Nothing recorded for them in the last {{ rangeText(days) }}.<template v-if="days < 90"> A longer time range may show their visits.</template></p>
              <ol class="vz-sessions">
                <li v-for="(s, i) in journey.sessions" :key="s.start" class="vz-session">
                  <button type="button" class="vz-session-head" :aria-expanded="isOpen(i)" @click="toggle(i)">
                    <b>{{ dayWhen(s.start) }}</b>
                    <span><em v-if="gist(s)" class="vz-gist">{{ gist(s) }}</em>{{ time(s.start) }}<template v-if="time(s.end) !== time(s.start)"> to {{ time(s.end) }}</template> · {{ count(s.events.length, 'step') }}</span>
                    <i class="vz-chev" :class="{ open: isOpen(i) }" aria-hidden="true" />
                  </button>
                  <ol v-if="isOpen(i)" class="vz-steps">
                    <li v-for="(e, n) in s.events" :key="n" :class="[describe(e).kind, { 'is-match': stepMatches(e, words) }]">
                      <time :datetime="e.at">{{ timeSec(e.at) }}</time>
                      <span class="vz-dot" aria-hidden="true" />
                      <span class="vz-what"><b>{{ describe(e).text }}<template v-if="describe(e).kind === 'page'">{{ ` ${areaLabel(areaOf(describe(e).detail))}` }}</template></b><code v-if="describe(e).kind === 'page'">{{ describe(e).detail }}</code><small v-else-if="describe(e).detail">{{ describe(e).detail }}</small></span>
                    </li>
                  </ol>
                </li>
              </ol>
            </section>
          </template>
        </div>
      </div>
    </template>
    <p class="st-foot">Visitors are followed from the day this tab shipped. A visitor is a browser: someone using two browsers is two visitors until they sign in, and then everything from those browsers joins their account. Browsers that send Do Not Track or Global Privacy Control are counted elsewhere but never followed here. Steps are deleted after about 13 months.</p>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { statsApi } from '@/api/stats'
import { ApiError } from '@/api/client'
import StatChart from './StatChart.vue'
import ConfirmDelete from '@/components/ConfirmDelete.vue'
import { ago, areaLabel, count, fmt, rangeText } from './statsFormat'
import { useStatsLoad } from './useStatsLoad'
import { describeEvent } from '@/utils/describeEvent'
import { searchWords, stepMatches } from '@/utils/eventSearch'

// `select` opens one person (a key from the list), for a link from the Overview tab.
const props = defineProps({ days: { type: Number, required: true }, select: { type: String, default: '' } })
const route = useRoute()
// A link from another page (the Player plans page) can open one visitor: /admin/stats?tab=visitors&v=v:<id>.
const asked = props.select || (typeof route?.query?.v === 'string' ? route.query.v : '')
const people = useStatsLoad((d) => statsApi.visitors(d), 'Could not load the visitors.')
const list = people.data
const listError = people.error
const one = useStatsLoad((key, d) => statsApi.journey(key, d), 'Could not load this visitor.')
const journey = one.data
const journeyError = one.error

const filter = ref('')
// Deleting one browser visitor (their steps and the plans copied from their browser), from the detail's header.
const asking = ref(false)
const deleteError = ref('')
async function removeVisitor() {
  asking.value = false
  deleteError.value = ''
  const key = selected.value
  try {
    await statsApi.deleteVisitor(key)
    selected.value = ''
    await people.load(props.days)
  } catch (err) {
    deleteError.value = err instanceof ApiError ? err.message : 'Could not delete this visitor. Try again.'
  }
}
const selected = ref('')
const detail = ref(null)
const openSessions = reactive(new Set([0]))

// Visitors that opened a page and did nothing a person does: kept in the list, but they can be hidden.
const hideSilent = ref(false)
const silentCount = computed(() => (list.value?.visitors || []).filter((v) => v.silent).length)
// The box matches names and emails in the list straight away, then asks the server who did something matching, which also reaches people further
// back than the list goes.
const words = computed(() => (filter.value.length >= 2 ? searchWords(filter.value) : []))
const results = ref(null)
const searching = ref(false)
const searchError = ref('')
let searchRun = 0
let typing = null
watch(
  [filter, () => props.days],
  ([q, days]) => {
    clearTimeout(typing)
    const mine = ++searchRun
    results.value = null
    searchError.value = ''
    searching.value = q.length >= 2
    if (q.length < 2) return
    typing = setTimeout(async () => {
      try {
        const found = await statsApi.searchVisitors(days, q)
        if (mine !== searchRun) return
        results.value = found
        openMatches()
      } catch {
        if (mine === searchRun) searchError.value = 'Could not search what people did. Names and emails still match.'
      } finally {
        if (mine === searchRun) searching.value = false
      }
    }, 350)
  },
)
onBeforeUnmount(() => clearTimeout(typing))
const shown = computed(() => {
  const q = filter.value.toLowerCase()
  let all = list.value?.visitors || []
  if (q) {
    const did = new Map((results.value?.visitors || []).map((v) => [v.key, v]))
    const named = (v) => v.label.toLowerCase().includes(q) || (v.sub || '').toLowerCase().includes(q)
    all = [...all.filter((v) => named(v) || did.has(v.key)).map((v) => did.get(v.key) || v), ...[...did.values()].filter((v) => !all.some((a) => a.key === v.key))]
    all.sort((a, b) => new Date(b.last) - new Date(a.last))
  }
  return all.filter((v) => !(hideSilent.value && v.silent))
})
function matchText(match) {
  const e = describe(match)
  return `${e.text}${e.detail ? ` ${e.detail}` : ''}`
}
// Visits of the open journey that hold a matching step are unfolded, so the step can be seen.
function openMatches() {
  journey.value?.sessions?.forEach((s, i) => {
    if (s.events.some((e) => stepMatches(e, words.value))) openSessions.add(i)
  })
}

watch(() => props.days, (d) => people.load(d), { immediate: true })

// The person a link asked for, until they have been opened, and the one asked for or tapped (as against one the page opened by itself).
let wanted = asked
let chosen = ''

// The most recently active visitor is open by default; a visitor already open stays open when the range changes. The list only holds the
// most recent visitors, so one who was asked for is opened (and stays open) whether or not they are in it.
watch(list, (l) => {
  if (!l) return
  if (wanted) {
    const key = wanted
    wanted = ''
    chosen = key
    // The link may have been far down another page of numbers, so the visitor is brought into view on any screen.
    return show(key, 'always')
  }
  if (selected.value && (selected.value === chosen || l.visitors.some((v) => v.key === selected.value))) return one.load(selected.value, props.days)
  if (l.visitors.length) show(l.visitors[0].key)
  else selected.value = ''
})

function pick(key) {
  chosen = key
  return show(key, 'narrow')
}
async function show(key, scroll = '') {
  selected.value = key
  openSessions.clear()
  openSessions.add(0)
  await one.load(key, props.days)
  openMatches()
  await nextTick()
  // On a narrow screen the detail sits below the list.
  if (scroll === 'always') detail.value?.scrollIntoView?.({ block: 'start' })
  else if (scroll && window.matchMedia?.('(max-width: 900px)')?.matches) detail.value?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
}

const isOpen = (i) => openSessions.has(i)
const toggle = (i) => (openSessions.has(i) ? openSessions.delete(i) : openSessions.add(i))
const describe = (e) => describeEvent(e.name, e.props)
// The part of the site a page address is in: '/player/zezima' -> 'player'.
const areaOf = (path) => String(path || '').split(/[?#]/)[0].split('/')[1] || 'home'
// What a visit was about, before opening it: the parts of the site it went to.
function gist(session) {
  const parts = [...new Set([...session.events].reverse().filter((e) => e.name === 'spa_page_view').map((e) => areaLabel(areaOf(e.props?.page_path))))]
  return parts.length > 3 ? `${parts.slice(0, 3).join(', ')} and ${parts.length - 3} more` : parts.join(', ')
}

// Where their earliest visit in view came from, when it was kept.
const cameFrom = computed(() => {
  const first = (journey.value?.sessions || [])
    .flatMap((s) => s.events)
    .filter((e) => e.props?.landing && e.props.source)
    .sort((a, b) => new Date(a.at) - new Date(b.at))[0]
  if (!first) return ''
  const { source, referrer, link_item: item } = first.props
  const from = source === 'direct' ? 'directly (typed, bookmarked or an app that does not say)' : `from ${referrer || source}`
  return `First came ${from}${item ? `, through a link about ${item}` : ''}`
})

const series = computed(() => [{ key: 'steps', label: 'Steps', color: 'var(--st-a)', values: journey.value.daily.map((d) => d.n) }])

const when = (iso) => (iso ? new Date(iso).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '-')
const dayWhen = (iso) => new Date(iso).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
const time = (iso) => new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
const timeSec = (iso) => new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', second: '2-digit' })
</script>
