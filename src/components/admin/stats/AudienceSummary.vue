<template>
  <div class="au">
    <p v-if="error" class="cl-banner is-error" role="alert">{{ error }}</p>
    <p v-else-if="!data" class="st-empty">Loading…</p>
    <p v-else-if="!data.totals.people" class="st-empty">Nobody has visited in this time yet.</p>
    <template v-else>
      <header class="au-lead">
        <p class="au-headline">
          <b>{{ fmt(t.people) }}</b> {{ t.people === 1 ? 'person' : 'people' }} visited in the last {{ rangeText(days) }}.
          <template v-if="t.cameBack.of"><em>{{ percent(t.cameBack.n, t.cameBack.of) }}</em> of them have been on more than one day.</template>
        </p>
        <p v-if="data.since && data.since > data.daily[0].day" class="st-note">Visitor records start on {{ dayLabel(data.since) }}, so this covers less than {{ rangeText(days) }}.</p>
        <dl class="au-figures">
          <div>
            <dt>People</dt>
            <dd>{{ fmt(t.people) }}</dd>
            <small><template v-if="change">{{ change }} · </template>{{ fmt(t.signedIn) }} signed in</small>
          </div>
          <div>
            <dt>{{ days === 1 ? 'In a typical hour' : 'On a typical day' }}</dt>
            <dd>{{ fmt(t.perDay) }}</dd>
            <small>{{ fmt(t.today) }} so far {{ days === 1 ? 'this hour' : 'today' }}</small>
          </div>
          <div>
            <dt>First time here</dt>
            <dd>{{ fmt(t.fresh) }}</dd>
            <small>{{ percent(t.fresh, t.people) }} of everyone</small>
          </div>
          <div>
            <dt>Came back</dt>
            <dd class="is-good">{{ fmt(t.cameBack.n) }}</dd>
            <small>of {{ fmt(t.cameBack.of) }} who could have (not counting today’s newcomers)</small>
          </div>
        </dl>
      </header>

      <section class="au-part" aria-labelledby="au-daily">
        <h2 id="au-daily">How many people each {{ days === 1 ? 'hour' : 'day' }}?</h2>
        <StatChart :labels="data.daily.map((d) => d.day)" :series="series" legend empty-text="Nobody has visited in this time yet." />
      </section>

      <section class="au-part au-from" aria-labelledby="au-from">
        <h2 id="au-from">Where do they come from?</h2>
        <StatsTraffic :days="days" embedded />

        <div class="au-cols au-origins">
          <div>
            <h3>New people by source, and who came back</h3>
            <div v-if="data.origins.sources.length" class="st-table-wrap">
              <table class="st-table au-starts">
                <thead><tr><th scope="col">Came from</th><th scope="col">New people</th><th scope="col">Came back</th></tr></thead>
                <tbody>
                  <tr v-for="s in data.origins.sources" :key="s.source"><th scope="row">{{ s.label }}</th><td>{{ fmt(s.people) }}</td><td>{{ back(s) }}</td></tr>
                </tbody>
              </table>
            </div>
            <p v-else class="st-empty">This fills in from new visits: where each person came from was not kept before.</p>
            <p v-if="data.origins.sources.length && data.origins.unknown" class="st-note">{{ fmt(data.origins.unknown) }} new people arrived before their source was kept.</p>
            <template v-if="data.origins.sites.length">
              <h3 class="au-next">Other sites by name</h3>
              <div class="st-table-wrap">
                <table class="st-table au-starts">
                  <thead><tr><th scope="col">Site</th><th scope="col">New people</th><th scope="col">Came back</th></tr></thead>
                  <tbody>
                    <tr v-for="s in data.origins.sites" :key="s.site"><th scope="row">{{ s.site }}</th><td>{{ fmt(s.people) }}</td><td>{{ back(s) }}</td></tr>
                  </tbody>
                </table>
              </div>
            </template>
          </div>
          <div>
            <h3>Users whose shares brought people</h3>
            <ul v-if="data.origins.sharers.length" class="au-who">
              <li v-for="s in data.origins.sharers" :key="s.key">
                <button class="btn-text" type="button" @click="$emit('person', s.key)">{{ s.label }}</button>
                <span>{{ count(s.people, 'new person', 'new people') }}<template v-if="s.back"> · {{ fmt(s.back) }} came back</template></span>
              </li>
            </ul>
            <p v-else class="st-empty">Nobody yet. When someone shares a card, record, goal, challenge or Wrapped and a new person opens it, they show here.</p>
            <p v-if="data.origins.sharers.length" class="st-note">Matched to the last person who shared that link before the visitor arrived, so treat it as likely, not certain.</p>
          </div>
        </div>

        <div v-if="data.origins.sources.length" class="au-convert">
          <h3 class="au-next">Do they sign up?</h3>
          <p class="au-ai">
            <b>ChatGPT:</b>{{ ' ' }}
            <template v-if="chatgpt.people">{{ count(chatgpt.people, 'new person', 'new people') }}, {{ fmt(chatgpt.signups) }} signed up ({{ percent(chatgpt.signups, chatgpt.people) }}), {{ fmt(chatgpt.claimed) }} claimed a player.</template>
            <template v-else>no new people in this time.</template>
            <template v-if="otherAi.people"> Other AI tools: {{ count(otherAi.people, 'new person', 'new people') }}, {{ fmt(otherAi.signups) }} signed up, {{ fmt(otherAi.claimed) }} claimed.</template>
          </p>
          <div class="st-table-wrap">
            <table class="st-table au-starts au-rates">
              <thead><tr><th scope="col">Came from</th><th scope="col">New people</th><th scope="col">Signed up</th><th scope="col">Claimed a player</th></tr></thead>
              <tbody>
                <tr v-for="s in data.origins.sources" :key="s.source" :class="{ 'is-ai': AI.includes(s.source) }">
                  <th scope="row">{{ s.label }}</th>
                  <td>{{ fmt(s.people) }}</td>
                  <td>{{ fmt(s.signups) }}<small v-if="s.signups"> · {{ percent(s.signups, s.people) }}</small></td>
                  <td>{{ fmt(s.claimed) }}<small v-if="s.claimed"> · {{ percent(s.claimed, s.people) }}</small></td>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="st-note">New people whose first visit was in this time, by where that visit came from, and how many of them have made an account since. Someone who signs up on another device or blocks tracking is not matched, so these are at least.</p>
        </div>

        <template v-if="data.origins.players.length">
          <h3 class="au-next">Players whose pages and links brought new people</h3>
          <div class="st-table-wrap">
            <table class="st-table au-players">
              <thead><tr><th scope="col">Player</th><th scope="col">New people</th><th scope="col">Came back</th><th scope="col">Through</th><th scope="col">From</th><th scope="col">Likely shared by</th></tr></thead>
              <tbody>
                <tr v-for="p in data.origins.players" :key="p.player">
                  <th scope="row"><RouterLink :to="{ name: 'playerDetail', params: { username: p.player } }">{{ p.name }}</RouterLink></th>
                  <td data-label="New people">{{ fmt(p.people) }}</td>
                  <td data-label="Came back">{{ back(p) }}</td>
                  <td data-label="Through">{{ p.via.join(', ') }}</td>
                  <td data-label="From">{{ p.from.join(', ') || '–' }}</td>
                  <td data-label="Likely shared by">
                    <template v-if="p.sharers.length"><button v-for="s in p.sharers" :key="s.key" class="btn-text au-sharer" type="button" @click="$emit('person', s.key)">{{ s.label }}</button></template>
                    <template v-else>–</template>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <p class="st-note">A player is listed when a new person’s very first page was theirs: a profile page, or a link to something of theirs.</p>
        </template>
      </section>

      <section v-if="data.frequency.length" class="au-part" aria-labelledby="au-back">
        <h2 id="au-back">Do they come back?</h2>
        <div class="au-cols">
          <div>
            <h3>Days each person visited, out of {{ days }}</h3>
            <ul class="au-bars">
              <li v-for="f in data.frequency" :key="f.key">
                <span>{{ f.label }}</span><i aria-hidden="true"><u class="is-good" :style="{ width: width(f.n, t.people) }" /></i><b>{{ fmt(f.n) }}</b><small>{{ percent(f.n, t.people) }}</small>
              </li>
            </ul>
          </div>
          <div v-if="data.cohorts.length">
            <h3>New people by first week, and how many were back later</h3>
            <div class="st-table-wrap">
              <table class="st-table au-weeks">
                <thead><tr><th scope="col">Week of</th><th scope="col">New</th><th v-for="n in weeksAfter" :key="n" scope="col" :title="n === 1 ? 'Back the week after' : `Back ${n} weeks after`">+{{ n }} wk</th></tr></thead>
                <tbody>
                  <tr v-for="c in data.cohorts" :key="c.week">
                    <th scope="row">{{ dayLabel(c.week) }}</th>
                    <td>{{ fmt(c.size) }}</td>
                    <td v-for="(a, i) in c.after" :key="i" :style="shade(a)" :title="a ? `${fmt(a.n)} of ${fmt(c.size)}${a.soFar ? ', and that week is not over' : ''}` : undefined">{{ a ? `${a.pct}%${a.soFar ? '*' : ''}` : '–' }}</td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p v-if="data.cohorts.some((c) => c.after.some((a) => a?.soFar))" class="st-note">* that week is still going.</p>
          </div>
        </div>
      </section>

      <section class="au-part" aria-labelledby="au-do">
        <h2 id="au-do">What are they doing?</h2>
        <p v-if="takeaway" class="au-take">{{ takeaway }}</p>
        <p v-if="!data.actions.length" class="st-empty">Only page views so far.</p>
        <div v-else class="st-table-wrap">
          <table class="st-table au-actions">
            <thead><tr><th scope="col">They…</th><th scope="col">People</th><th scope="col" class="au-sharecol">Share of everyone</th><th scope="col" title="Of the people who were new in this time and did it, how many visited on another day too">New ones who came back</th></tr></thead>
            <tbody>
              <tr v-for="a in data.actions" :key="a.key">
                <th scope="row">{{ a.label }}</th>
                <td>{{ fmt(a.people) }}<small class="au-under">{{ percent(a.people, t.people) }}</small></td>
                <td class="au-sharecol"><span class="au-share"><i aria-hidden="true"><u :style="{ width: width(a.people, t.people) }" /></i><b>{{ percent(a.people, t.people) }}</b></span></td>
                <td :class="{ 'is-better': better(a) }">{{ a.newPeople >= ENOUGH ? percent(a.newBack, a.newPeople) : 'too few' }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-if="t.newCameBack.of" class="st-note">For comparison, {{ percent(t.newCameBack.n, t.newCameBack.of) }} of all new people came back. Green means better than that. Percentages need at least {{ ENOUGH }} new people.</p>
      </section>

      <section class="au-part" aria-labelledby="au-where">
        <h2 id="au-where">Where do they go?</h2>
        <div class="au-cols">
          <div>
            <h3>Parts of the site, by people</h3>
            <ul class="au-bars">
              <li v-for="a in areas" :key="a.area">
                <span>{{ areaLabel(a.area) }}</span><i aria-hidden="true"><u :style="{ width: width(a.people, t.people) }" /></i><b>{{ fmt(a.people) }}</b><small>{{ percent(a.people, t.people) }}</small>
              </li>
            </ul>
            <button v-if="data.areas.length > AREAS" class="btn-text au-more" type="button" :aria-expanded="allAreas" @click="allAreas = !allAreas">{{ allAreas ? 'Fewer' : `All ${data.areas.length} parts` }}</button>
          </div>
          <div>
            <h3>Pages each person looked at</h3>
            <ul class="au-bars">
              <li v-for="d in data.depth" :key="d.key">
                <span>{{ d.label }}</span><i aria-hidden="true"><u :style="{ width: width(d.n, t.people) }" /></i><b>{{ fmt(d.n) }}</b><small>{{ percent(d.n, t.people) }}</small>
              </li>
            </ul>
            <template v-if="data.landings.length">
              <h3 class="au-next">Where new people start, and who returns</h3>
              <div class="st-table-wrap"><table class="st-table au-starts">
                <thead><tr><th scope="col">First page</th><th scope="col">New</th><th scope="col">Came back</th></tr></thead>
                <tbody>
                  <tr v-for="l in data.landings.slice(0, 8)" :key="l.area"><th scope="row">{{ areaLabel(l.area) }}</th><td>{{ fmt(l.people) }}</td><td>{{ l.people >= ENOUGH ? percent(l.back, l.people) : 'too few' }}</td></tr>
                </tbody>
              </table></div>
            </template>
          </div>
        </div>
      </section>

      <p class="st-foot">
        A person is an account, or a browser that is not signed in, so someone on two devices counts twice until they sign in. You and other admins are not counted.
        <template v-if="t.silent">Also left out: {{ fmt(t.silent) }} that opened a page and left within seconds without touching anything, often link scanners.</template>
        <template v-if="t.untrackedViews">{{ fmt(t.untrackedViews) }} page views came from browsers that asked not to be tracked, so they cannot be counted as people.</template>
      </p>
    </template>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { statsApi } from '@/api/stats'
import StatChart from './StatChart.vue'
import StatsTraffic from './StatsTraffic.vue'
import { areaLabel, dayLabel, fmt, rangeText } from './statsFormat'
import { useStatsLoad } from './useStatsLoad'

// How many people are viewing the site, whether they come back and what they do, in that order.
const props = defineProps({ days: { type: Number, required: true } })
// `person` asks to see one person's steps.
defineEmits(['person'])
const { data, error, load } = useStatsLoad((d) => statsApi.audience(d), 'Could not load the visitor numbers.')
watch(() => props.days, (d) => load(d), { immediate: true })

// A percentage of fewer people than this says nothing.
const ENOUGH = 20
const AREAS = 7
const t = computed(() => data.value.totals)
const percent = (n, of) => {
  if (!of) return '0%'
  const p = (n / of) * 100
  return p > 0 && p < 1 ? 'under 1%' : `${Math.round(p)}%`
}
const width = (n, of) => `${of && n ? Math.max(1, Math.min(100, (n / of) * 100)) : 0}%`
const count = (n, one, many) => `${fmt(n)} ${n === 1 ? one : many}`
// How many of a line's new people came back, always as a count so the lines compare at a glance, with the share once there are enough to mean it.
const back = (line) => (!line.of ? 'new today' : `${fmt(line.back)} of ${fmt(line.of)}${line.of >= ENOUGH ? ` · ${percent(line.back, line.of)}` : ''}`)
const change = computed(() => {
  const { people, previous } = t.value
  if (!previous) return ''
  const p = Math.round(((people - previous) / previous) * 100)
  return p === 0 ? `same as the ${rangeText(props.days)} before` : `${p > 0 ? 'up' : 'down'} ${Math.abs(p)}% on the ${rangeText(props.days)} before`
})
const series = computed(() => [
  { key: 'people', label: 'People', color: 'var(--st-a)', values: data.value.daily.map((d) => d.people) },
  { key: 'returning', label: 'Had been before', color: 'var(--st-b)', type: 'line', values: data.value.daily.map((d) => d.returning) },
])
const weeksAfter = computed(() => data.value.cohorts[0]?.after.map((_, i) => i + 1) || [])
const shade = (a) => (a && a.pct ? { background: `rgba(124, 184, 105, ${Math.min(0.55, 0.08 + a.pct / 100)})` } : undefined)

const baseline = computed(() => (t.value.newCameBack.of ? t.value.newCameBack.n / t.value.newCameBack.of : 0))
const better = (a) => a.newPeople >= ENOUGH && a.newBack / a.newPeople > baseline.value
// The one thing worth saying first: what new people did who then came back the most.
const takeaway = computed(() => {
  const best = (data.value?.actions || []).filter(better).sort((a, b) => b.newBack / b.newPeople - a.newBack / a.newPeople)[0]
  if (!best) return ''
  const did = best.label.charAt(0).toLowerCase() + best.label.slice(1)
  return `New people who ${did} came back the most: ${percent(best.newBack, best.newPeople)}, against ${percent(t.value.newCameBack.n, t.value.newCameBack.of)} of all new people.`
})

// ChatGPT on its own, and the other AI tools added together.
const AI = ['chatgpt', 'perplexity', 'claude', 'gemini', 'copilot']
const total = (keys) =>
  (data.value?.origins.sources || [])
    .filter((s) => keys.includes(s.source))
    .reduce((sum, s) => ({ people: sum.people + s.people, signups: sum.signups + s.signups, claimed: sum.claimed + s.claimed }), { people: 0, signups: 0, claimed: 0 })
const chatgpt = computed(() => total(['chatgpt']))
const otherAi = computed(() => total(AI.slice(1)))

const allAreas = ref(false)
const areas = computed(() => (allAreas.value ? data.value.areas : data.value.areas.slice(0, AREAS)))
</script>
