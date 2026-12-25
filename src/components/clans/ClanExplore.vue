<template>
  <section class="cx" aria-labelledby="cx-h">
    <header class="cx-head">
      <div>
        <h2 id="cx-h" class="sec-title">Competitions</h2>
        <p class="cx-sub">Every race on TickGains. Open one to see the whole board.</p>
      </div>
      <button class="btn-text cx-start" type="button" @click="$emit('start')">Run your own →</button>
    </header>

    <div class="cx-tabs" role="tablist" aria-label="Competitions">
      <button v-for="t in EXPLORE_TABS" :id="`cx-tab-${t.key}`" :key="t.key" type="button" role="tab" class="cx-tab" :class="{ on: tab === t.key }" :aria-selected="tab === t.key" aria-controls="cx-panel" @click="setTab(t.key)">
        {{ t.label }}<span v-if="counts[t.key]" class="cx-n">{{ counts[t.key] }}</span>
      </button>
    </div>

    <!-- A skill to look at: only offered when the tab has more than one -->
    <div v-if="skills.length > 1" class="cx-skills" role="group" aria-label="Filter by skill">
      <button type="button" class="cx-chip" :class="{ on: !skill }" :aria-pressed="!skill" @click="skill = ''">All</button>
      <button v-for="s in skills" :key="s" type="button" class="cx-chip" :class="{ on: skill === s }" :aria-pressed="skill === s" :title="s" @click="skill = skill === s ? '' : s">
        <img :src="iconForName(s)" alt="" width="18" height="18" />{{ s }}
      </button>
    </div>

    <div id="cx-panel" role="tabpanel" :aria-labelledby="`cx-tab-${tab}`">
      <ul v-if="loading" class="cx-list dash-sk" aria-busy="true" aria-label="Loading competitions">
        <li v-for="n in 3" :key="n" class="cx-sk"><span class="sk sk-w200">Competition name</span><span class="sk sk-w140">Time left</span></li>
      </ul>

      <ul v-else-if="shown.length" class="cx-list">
        <li v-for="c in shown" :key="`${c.isBingo ? 'b' : 'c'}${c.id}`">
          <RouterLink class="cx-row" :to="c.isBingo ? { name: 'clanBingo', params: { slug: c.clan.slug, id: c.id } } : { name: 'competition', params: { id: c.id } }">
            <span class="cx-ico" aria-hidden="true">
              <svg v-if="c.isBingo" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M9 3v18M15 3v18M3 9h18M3 15h18" /></svg>
              <img v-else :src="iconForName(skillOf(c))" alt="" width="26" height="26" />
            </span>

            <span class="cx-main">
              <span class="cx-name">
                <b>{{ c.title }}</b>
                <i v-if="c.isBingo" class="cx-tag">Bingo</i>
                <i v-if="c.official" class="cx-tag is-mine">Official</i>
                <i v-if="c.status === 'running'" class="cx-tag is-live">Live</i>
              </span>
              <span class="cx-meta"><template v-if="c.isBingo">{{ c.size }}×{{ c.size }} board · {{ c.entrants }} {{ c.entrants === 1 ? 'team' : 'teams' }}</template><template v-else>{{ c.label }}</template> · {{ c.clan.name }}</span>
            </span>

            <!-- The timeline: how far through it is, or where it sits in the calendar -->
            <span class="cx-rail" :class="`is-${phase(c)}`">
              <span class="cx-track" role="img" :aria-label="trackLabel(c)"><i :style="{ width: `${Math.round(progressOf(c, now) * 100)}%` }" /></span>
              <span class="cx-when">{{ whenText(c, now) }}<template v-if="phase(c) === 'soon'"> · runs {{ lengthText(new Date(c.endsAt) - new Date(c.startsAt)) }}</template></span>
            </span>

            <span class="cx-stat">
              <template v-if="c.isBingo">
                <template v-if="c.leader && c.status !== 'scheduled'">
                  <b>{{ c.leader.name }}</b>
                  <small class="is-gain">{{ c.status === 'finished' ? 'won with' : 'leads with' }} {{ c.leader.blackout ? 'a full board' : `${c.leader.tiles} of ${c.size * c.size}` }}</small>
                </template>
                <b v-else-if="c.status === 'finished'" class="is-muted">No winner</b>
                <b v-else-if="c.status === 'running'" class="is-muted">{{ c.entrants }} {{ c.entrants === 1 ? 'team' : 'teams' }}</b>
                <b v-else>{{ c.entrants }} {{ c.entrants === 1 ? 'team' : 'teams' }}</b>
              </template>
              <template v-else-if="c.my">
                <b>You: #{{ c.my.rank }}<template v-if="c.my.of"> of {{ c.my.of }}</template></b>
                <small v-if="c.my.gain > 0" class="is-gain">{{ gainText(c, c.my.gain) }}</small>
              </template>
              <template v-else-if="c.status === 'finished'">
                <template v-if="c.top">
                  <b><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 01-10 0V4zM17 5h3v2a3 3 0 01-3 3M7 5H4v2a3 3 0 003 3" /></svg>{{ c.top.displayName }}<template v-if="c.tied"> and {{ c.tied - 1 }} more</template></b>
                  <small class="is-gain">{{ gainText(c, c.top.gain) }}</small>
                </template>
                <b v-else class="is-muted">No winner</b>
              </template>
              <template v-else-if="c.status === 'running'">
                <template v-if="c.top">
                  <b>{{ c.top.displayName }}</b>
                  <small class="is-gain">leads {{ gainText(c, c.top.gain) }}</small>
                </template>
                <b v-else class="is-muted">{{ c.entrants }} {{ c.entrants === 1 ? 'player' : 'players' }}</b>
              </template>
              <b v-else>{{ c.entrants }} signed up</b>
            </span>

            <span class="cx-go" aria-hidden="true">→</span>
          </RouterLink>
        </li>
      </ul>

      <!-- Nothing here: say why, and what to do about it -->
      <div v-else class="cx-empty">
        <template v-if="tab === 'mine' && !loggedIn && !racer">
          <p><b>Sign in to see your own.</b> The competitions your clans and your profiles are in are collected here.</p>
          <button class="btn btn-primary" type="button" @click="signIn">Sign in</button>
        </template>
        <template v-else-if="tab === 'mine'">
          <p><b>You are not in a competition yet.</b> Join this week's race above, or ask a clan to let you in.</p>
        </template>
        <template v-else-if="skill">
          <p><b>No {{ skill }} competitions here.</b> <button class="btn-text" type="button" @click="skill = ''">Show every skill</button></p>
        </template>
        <template v-else>
          <p><b>{{ EMPTY[tab] }}</b> Start a clan and run the first one.</p>
          <button class="btn btn-ghost" type="button" @click="$emit('start')">Start a clan</button>
        </template>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { lengthText } from '@/utils/competitionForm'
import { EXPLORE_TABS, firstTab, mineEntries, progressOf, skillOf, skillsIn, whenText, withSkill } from '@/utils/exploreCompetitions'
import { gainText, iconForName } from '@/utils/competitionMetric'

// The Explore list on the Clans page: what other clans are running, what is coming up and who won lately, in one place with a tab for
// each, and a "Mine" tab for the competitions the visitor is in. Each row is a timeline, so how far along it is reads at a glance.
const props = defineProps({
  // The visitor's own clans (with their open competitions), the weekly race, the lower case name of the player they have loaded, and whether they are signed in.
  mine: { type: Array, default: () => [] },
  weekly: { type: Object, default: null },
  racer: { type: String, default: '' },
  loggedIn: { type: Boolean, default: false },
  // The Explore list, loaded once by the Clans page: { live, upcoming, completed }, and whether it is still on its way.
  lists: { type: Object, default: () => ({ live: [], upcoming: [], completed: [] }) },
  loading: { type: Boolean, default: true },
})
defineEmits(['start'])

const EMPTY = {
  live: 'Nothing is running right now.',
  upcoming: 'Nothing is scheduled yet.',
  completed: 'No competition has finished yet.',
}

const router = useRouter()
const tab = ref('live')
const skill = ref('')
const now = ref(Date.now())
const timer = setInterval(() => (now.value = Date.now()), 60_000)
onBeforeUnmount(() => clearInterval(timer))

const mineList = computed(() => mineEntries(props.mine, props.weekly, props.racer))
const all = computed(() => ({ live: props.lists.live || [], upcoming: props.lists.upcoming || [], completed: props.lists.completed || [], mine: mineList.value }))
const counts = computed(() => Object.fromEntries(EXPLORE_TABS.map((t) => [t.key, all.value[t.key].length])))
const skills = computed(() => skillsIn(all.value[tab.value]))
const shown = computed(() => withSkill(all.value[tab.value], skill.value))

// Opens on the first tab with something in it, once, when the list arrives.
let chosen = false
function pickStart() {
  if (chosen) return
  chosen = true
  tab.value = firstTab(counts.value)
}
// Opens on the first tab with something in it once the list is here; the visitor's own competitions can arrive after it.
watch([() => props.loading, mineList], () => {
  if (!props.loading && !chosen) pickStart()
}, { immediate: true })

function setTab(key) {
  tab.value = key
  skill.value = ''
}

// A running one is `live`, one that has not begun is `soon`, a finished one is `done`: the rail looks different for each.
const phase = (c) => (c.status === 'finished' || c.status === 'cancelled' ? 'done' : c.status === 'running' && now.value >= new Date(c.startsAt).getTime() ? 'live' : 'soon')
const trackLabel = (c) => (phase(c) === 'done' ? 'Finished' : phase(c) === 'soon' ? 'Not started yet' : `${Math.round(progressOf(c, now.value) * 100)}% of the way through`)

function signIn() {
  router.push({ name: 'login', query: { next: '/clans' } })
}
</script>
