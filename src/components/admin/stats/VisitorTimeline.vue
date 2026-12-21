<template>
  <div>
  <!-- What the person did is the default; the site's own events (a nudge appearing, a lookup finishing) are one switch away -->
  <label v-if="hiddenTotal || showAll" class="vz-hide">
    <input v-model="showAll" type="checkbox" />
    <span>Also show what the site did by itself <small>({{ hiddenTotal }} hidden: nudges, menus opening, lookups finishing)</small></span>
  </label>
  <ol class="vz-sessions">
    <li v-for="(s, i) in sessions" :key="s.start" class="vz-session">
      <button type="button" class="vz-session-head" :aria-expanded="open.has(i)" @click="toggle(i)">
        <b>{{ dayWhen(s.start) }}</b>
        <span><em v-if="gist(s)" class="vz-gist">{{ gist(s) }}</em>{{ time(s.start) }}<template v-if="time(s.end) !== time(s.start)"> to {{ time(s.end) }}</template> · {{ count(steps(s).length, 'step') }}<template v-if="cameFrom(s)"> · {{ cameFrom(s) }}</template></span>
        <i class="vz-chev" :class="{ open: open.has(i) }" aria-hidden="true" />
      </button>
      <ol v-if="open.has(i)" class="vz-steps">
        <li v-for="(e, n) in steps(s)" :key="n" :class="[describe(e).kind, { 'is-match': stepMatches(e, words), 'is-bg': describe(e).background }]">
          <time :datetime="e.at">{{ timeSec(e.at) }}</time>
          <span class="vz-dot" aria-hidden="true" />
          <span class="vz-what"><b>{{ describe(e).text }}<template v-if="describe(e).kind === 'page'">{{ ` ${areaLabel(areaOf(describe(e).detail))}` }}</template></b><code v-if="describe(e).kind === 'page'">{{ describe(e).detail }}</code><small v-else-if="describe(e).detail">{{ describe(e).detail }}</small><small v-if="describe(e).origin" class="vz-origin">{{ describe(e).origin }}</small><small v-if="e.times > 1" class="vz-times">×{{ e.times }}</small></span>
        </li>
      </ol>
    </li>
  </ol>
  </div>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { areaLabel, count } from './statsFormat'
import { describeEvent } from '@/utils/describeEvent'
import { stepMatches } from '@/utils/eventSearch'
import { landingOrigin } from '@/utils/visitOrigin'

// One visitor's visits, newest first, each unfolding into its steps (see buildJourney on the server). `words` are what is being searched for:
// the steps that match are marked, and their visits are unfolded.
const props = defineProps({ sessions: { type: Array, required: true }, words: { type: Array, default: () => [] } })

const open = reactive(new Set())
function openMatches() {
  props.sessions.forEach((s, i) => {
    if (s.events.some((e) => stepMatches(e, props.words))) open.add(i)
  })
}
// The latest visit starts open.
watch(
  () => props.sessions,
  () => {
    open.clear()
    open.add(0)
    openMatches()
  },
  { immediate: true },
)
watch(() => props.words.join(' '), openMatches)

// The steps of a visit worth reading: what the person did, with the same step repeated straight after itself (a plan saved three times in one
// second) folded into one with a count. A step that matches what is being searched for stays, whatever it is.
const showAll = ref(false)
const isShown = (e) => showAll.value || !describe(e).background || stepMatches(e, props.words)
function steps(session) {
  const out = []
  for (const e of session.events.filter(isShown)) {
    const last = out[out.length - 1]
    if (last && last.name === e.name && JSON.stringify(last.props) === JSON.stringify(e.props)) last.times++
    else out.push({ ...e, times: 1 })
  }
  return out
}
const hiddenTotal = computed(() => props.sessions.reduce((sum, s) => sum + s.events.filter((e) => describe(e).background && !stepMatches(e, props.words)).length, 0))

const toggle = (i) => (open.has(i) ? open.delete(i) : open.add(i))
const describe = (e) => describeEvent(e.name, e.props)
// The part of the site a page address is in: '/player/zezima' -> 'player'.
const areaOf = (path) => String(path || '').split(/[?#]/)[0].split('/')[1] || 'home'
// What a visit was about, before opening it: the parts of the site it went to.
function gist(session) {
  const parts = [...new Set([...session.events].reverse().filter((e) => e.name === 'spa_page_view').map((e) => areaLabel(areaOf(e.props?.page_path))))]
  return parts.length > 3 ? `${parts.slice(0, 3).join(', ')} and ${parts.length - 3} more` : parts.join(', ')
}
// Where the visit came from, shown before it is opened: left out when they came directly.
function cameFrom(session) {
  const origin = [...session.events].map((e) => landingOrigin(e.props)).find((o) => o && o !== 'Came directly')
  return origin ? origin.replace('Came from', 'from') : ''
}
const dayWhen = (iso) => new Date(iso).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
const time = (iso) => new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
const timeSec = (iso) => new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', second: '2-digit' })
</script>
