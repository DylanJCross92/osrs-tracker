<template>
  <div>
  <!-- What the person did is the default; the site's own events (a nudge appearing, a lookup finishing) are one switch away -->
  <label v-if="hiddenTotal || showAll" class="vz-hide">
    <input v-model="showAll" type="checkbox" />
    <span>Also show what the site did by itself <small>({{ hiddenTotal }} hidden: nudges, menus opening, lookups finishing)</small></span>
  </label>
  <!-- One line of steps, newest first, whatever visit or day they were in. Small notes say where a day changes and where a visit began. -->
  <ol class="vz-steps vz-flow">
    <template v-for="(r, n) in shown" :key="n">
      <li v-if="r.type === 'day'" class="vz-day">
        <span />
        <span class="vz-dot is-day" aria-hidden="true" />
        <span class="vz-what"><b>{{ r.text }}</b></span>
      </li>
      <li v-else-if="r.type === 'visit'" class="vz-visit">
        <span />
        <span />
        <span class="vz-note">{{ r.text }}</span>
      </li>
      <li v-else class="vz-step" :class="[describe(r.e).kind, { 'is-match': stepMatches(r.e, words), 'is-bg': describe(r.e).background }]">
        <time :datetime="r.e.at">{{ timeSec(r.e.at) }}</time>
        <span class="vz-dot" aria-hidden="true" />
        <span class="vz-what"><b>{{ describe(r.e).text }}<template v-if="describe(r.e).kind === 'page'">{{ ` ${areaLabel(areaOf(describe(r.e).detail))}` }}</template></b><code v-if="describe(r.e).kind === 'page'">{{ describe(r.e).detail }}</code><small v-else-if="describe(r.e).detail">{{ describe(r.e).detail }}</small><small v-if="describe(r.e).origin" class="vz-origin">{{ describe(r.e).origin }}</small><small v-if="r.e.times > 1" class="vz-times">×{{ r.e.times }}</small></span>
      </li>
    </template>
  </ol>
  <button v-if="later" type="button" class="btn-text vz-more" @click="limit += PAGE">Show {{ Math.min(PAGE, later) }} earlier steps ({{ later }} more)</button>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { areaLabel, count } from './statsFormat'
import { describeEvent } from '@/utils/describeEvent'
import { stepMatches } from '@/utils/eventSearch'
import { landingOrigin } from '@/utils/visitOrigin'

// One visitor's steps as a single timeline, newest first (see buildJourney on the server, which splits the steps into visits after 30 minutes of
// quiet). The visits only show as small notes, and a note marks each new day. `words` are what is being searched for: the steps that match are marked.
const props = defineProps({ sessions: { type: Array, required: true }, words: { type: Array, default: () => [] } })

const PAGE = 150
const limit = ref(PAGE)
watch(() => props.sessions, () => (limit.value = PAGE))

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

// Every step in one list, with a day note when the day changes and a visit note where a visit begins (the oldest of its steps, so the note
// reads above its steps when newest is first, like "Visit 4:30 to 4:31 PM"), stopping after `limit` steps.
const flow = computed(() => {
  const out = []
  let day = ''
  let stepsSoFar = 0
  for (const s of props.sessions) {
    const list = steps(s)
    if (!list.length) continue
    if (dayKey(list[0].at) !== day) {
      day = dayKey(list[0].at)
      out.push({ type: 'day', text: dayWhen(list[0].at) })
    }
    out.push({ type: 'visit', text: visitNote(s, list.length) })
    for (const e of list) {
      if (dayKey(e.at) !== day) {
        day = dayKey(e.at)
        out.push({ type: 'day', text: dayWhen(e.at) })
      }
      out.push({ type: 'step', e })
      stepsSoFar++
    }
  }
  return { rows: out, steps: stepsSoFar }
})
const shown = computed(() => {
  let seen = 0
  const rows = []
  for (const r of flow.value.rows) {
    if (r.type === 'step' && ++seen > limit.value) break
    rows.push(r)
  }
  // A note left at the very end with no step under it says nothing.
  while (rows.length && rows[rows.length - 1].type !== 'step') rows.pop()
  return rows
})
const later = computed(() => Math.max(0, flow.value.steps - limit.value))

const describe = (e) => describeEvent(e.name, e.props)
// The part of the site a page address is in: '/player/zezima' -> 'player'.
const areaOf = (path) => String(path || '').split(/[?#]/)[0].split('/')[1] || 'home'
// Where the visit came from: left out when they came directly.
function cameFrom(session) {
  const origin = [...session.events].map((e) => landingOrigin(e.props)).find((o) => o && o !== 'Came directly')
  return origin ? origin.replace('Came from', 'from') : ''
}
function visitNote(s, n) {
  const span = time(s.end) !== time(s.start) ? `${time(s.start)} to ${time(s.end)}` : time(s.start)
  return ['Visit', span, count(n, 'step'), cameFrom(s)].filter(Boolean).join(' \u00b7 ')
}
const dayKey = (iso) => new Date(iso).toDateString()
const dayWhen = (iso) => new Date(iso).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
const time = (iso) => new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
const timeSec = (iso) => new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit', second: '2-digit' })
</script>
