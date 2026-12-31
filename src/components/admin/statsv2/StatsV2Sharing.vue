<template>
  <div class="sv2-rep">
    <section class="sv2-sec" aria-labelledby="sv2-sh-h">
      <StatsV2PageHead title="Sharing" :aside="`Last ${rangeText(days)}`" :line="drivers ? headline : driversError ? '' : null" />
      <p v-if="data?.countingSince" class="sv2-note">{{ countingNote(data.countingSince) }}</p>
      <p v-if="driversError" class="sv2-empty" role="alert">{{ driversError }}</p>
      <StatsV2Skeleton v-else-if="!drivers" :lines="4" label="Loading the sharing numbers" />
      <template v-else>
        <StatsV2Figures :items="figures" />
        <p v-if="facts.length" class="sv2-note sv2-sh-facts"><span v-for="f in facts" :key="f">{{ f }}</span></p>
        <div class="sv2-tr-chart">
          <StatChart :labels="drivers.daily.map((d) => d.day)" :series="dailySeries" legend :height="170" empty-text="Nobody shared a link or opened one in this time yet." />
        </div>
      </template>
    </section>

    <section v-if="drivers" class="sv2-sec" aria-labelledby="sv2-sh-types">
      <div class="sv2-sec-head"><h2 id="sv2-sh-types" class="sv2-h">Which links bring people in</h2><span>{{ typesLead }}</span></div>
      <div v-if="drivers.kinds.length" class="sv2-rep-tools"><SiteSelect v-model="kindSort" :options="KIND_SORTS" aria-label="Rank by" align="left" /></div>
      <p v-if="!kinds.length" class="sv2-empty">Nothing shared and no shared link opened in this time yet.</p>
      <table v-else class="sv2-table sv2-pgt">
        <thead>
          <tr>
            <th>Type of link</th>
            <th class="is-num">People sharing</th>
            <th class="is-num sv2-wide">Shares</th>
            <th class="is-num sv2-wide">People who came</th>
            <th class="is-num">New</th>
            <th class="is-num">Signed up</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="k in kinds" :key="k.kind">
            <th scope="row"><b class="sv2-pgt-name">{{ k.label }}</b><small v-if="how(k.methods)" class="sv2-pgt-figs" style="display: block">{{ how(k.methods) }}</small></th>
            <td class="is-num">{{ fmt(k.sharers) }}</td>
            <td class="is-num sv2-wide">{{ fmt(k.shares) }}</td>
            <td class="is-num sv2-wide">{{ fmt(k.visitors) }}</td>
            <td class="is-num">{{ fmt(k.fresh) }}</td>
            <td class="is-num">{{ fmt(k.signups) }}<small v-if="k.signups && k.fresh" class="sv2-pct">{{ pct(k.signups, k.fresh) }}</small></td>
          </tr>
        </tbody>
      </table>
      <p class="sv2-note">Each person is counted once, under the first shared link they opened. New means they had never been on the site before that link.</p>
    </section>

    <section v-if="data?.invites" class="sv2-sec" aria-labelledby="sv2-sh-inv">
      <div class="sv2-sec-head"><h2 id="sv2-sh-inv" class="sv2-h">Friend invite links</h2><span>{{ inviteLead }}</span></div>
      <p v-if="!invitePeople.length" class="sv2-empty">No friend invite link has been shared or opened in this time yet.</p>
      <table v-else class="sv2-table sv2-pgt">
        <thead>
          <tr>
            <th>Player</th>
            <th class="is-num sv2-wide">Shares</th>
            <th class="is-num">Opened</th>
            <th class="is-num">Signed up</th>
            <th class="is-num">Claimed</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="p in invitePeople" :key="p.player">
            <th scope="row"><RouterLink class="sv2-pgt-name" :to="{ name: 'playerDetail', params: { username: p.player } }">{{ p.player }}</RouterLink></th>
            <td class="is-num sv2-wide">{{ fmt(p.shares) }}</td>
            <td class="is-num">{{ fmt(p.visits) }}</td>
            <td class="is-num">{{ fmt(p.signups) }}</td>
            <td class="is-num">{{ fmt(p.claimed) }}</td>
          </tr>
        </tbody>
      </table>
      <p class="sv2-note">Each person's own link (/invite/their name). Signed up and claimed are exact: they come from the accounts the link brought in. Opened counts a browser once a day, so it is a floor.</p>
    </section>

    <section v-if="drivers" class="sv2-sec sv2-two" aria-label="Where they came from and whether they stay">
      <div>
        <h3 class="sv2-sub-h">Where visitors came from</h3>
        <p v-if="error" class="sv2-empty" role="alert">{{ error }}</p>
        <StatsV2Skeleton v-else-if="!data" :lines="4" />
        <StatsV2Ranking v-else :items="sources" empty="No visits through shared links yet." :limit="8" />
      </div>
      <div v-if="compare">
        <h3 class="sv2-sub-h">Do they stay?</h3>
        <table class="sv2-table sv2-cmp">
          <thead><tr><th><span class="sr-only">Measure</span></th><th v-for="c in compare.columns" :key="c" class="is-num">{{ c }}</th></tr></thead>
          <tbody>
            <tr v-for="r in compare.rows" :key="r.label">
              <th scope="row">{{ r.label }}</th>
              <td v-for="(v, i) in r.values" :key="i" class="is-num">{{ v }}</td>
            </tr>
          </tbody>
        </table>
        <p class="sv2-note">New visitors only. Someone who first came today has had no time to come back yet.</p>
      </div>
    </section>

    <section v-if="data" class="sv2-sec" aria-labelledby="sv2-sh-open">
      <div class="sv2-sec-head"><h2 id="sv2-sh-open" class="sv2-h">Most opened</h2></div>
      <div class="sv2-rep-tools">
        <SiteSelect v-model="view" :options="VIEWS" aria-label="Show" align="left" />
        <SiteSelect v-if="view === 'players'" v-model="period" :options="periods" aria-label="Period" />
      </div>
      <p v-if="view === 'players'" class="sv2-note sv2-sh-first">{{ periodNote }} Everything that names a player added together: weekly cards, records, goals, challenges and Wrapped.</p>
      <p v-if="!openRows.length" class="sv2-empty">{{ view === 'links' ? 'Nothing recorded yet.' : 'No player’s link has been shared or opened in this time yet.' }}</p>
      <ul v-else class="sv2-list">
        <li v-for="r in openRows.slice(0, openLimit)" :key="r.key">
          <span class="sv2-list-main">
            <span><RouterLink v-if="r.to" :to="r.to">{{ r.name }}</RouterLink><template v-else>{{ r.name }}</template> <i v-if="r.tag" class="sv2-chip">{{ r.tag }}</i></span>
            <small>{{ r.line }}</small>
          </span>
          <span class="sv2-list-num">{{ r.tracked ? fmt(r.visits) : '–' }}<small>{{ r.tracked ? (r.visits === 1 ? 'visit' : 'visits') : 'visits not tracked' }}</small></span>
        </li>
      </ul>
      <button v-if="openRows.length > openLimit" type="button" class="sv2-more" @click="openLimit += 10">Show more</button>
    </section>

    <section v-if="data" class="sv2-sec" aria-labelledby="sv2-sh-sign">
      <div class="sv2-sec-head"><h2 id="sv2-sh-sign" class="sv2-h">Shares that brought sign-ups</h2></div>
      <p class="sv2-lede">{{ signupLead }}</p>
      <p v-if="!signupLines.length" class="sv2-empty">No one has signed up after opening a shared link in this time yet.</p>
      <ul v-else class="sv2-list">
        <li v-for="l in signupLines" :key="l.key">
          <span class="sv2-list-main">
            <span><RouterLink v-if="l.player" :to="{ name: 'playerDetail', params: { username: l.player } }">{{ l.name }}</RouterLink><template v-else>{{ l.name }}</template> <i v-if="!l.player" class="sv2-chip">{{ l.label }}</i></span>
            <small>{{ signupLine(l) }}</small>
          </span>
          <span class="sv2-list-num">{{ fmt(l.signups) }}<small>{{ l.signups === 1 ? 'sign-up' : 'sign-ups' }}</small></span>
        </li>
      </ul>
      <p class="sv2-note">Each new account is credited to the first shared link its browser opened before it signed up.</p>
    </section>
  </div>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import SiteSelect from '@/components/SiteSelect.vue'
import '@/assets/css/shared-dashboard+planner+4more.css'
import { statsApi } from '@/api/stats'
import StatChart from '../stats/StatChart.vue'
import { count, countingNote, duration, fmt, rangeText } from '../stats/statsFormat'
import { useStatsLoad } from '../stats/useStatsLoad'
import StatsV2Figures from './StatsV2Figures.vue'
import { num } from './pageLine'
import StatsV2PageHead from './StatsV2PageHead.vue'
import StatsV2Ranking from './StatsV2Ranking.vue'
import StatsV2Skeleton from './StatsV2Skeleton.vue'

// How many people share links, how many come through them, which kinds of link do it, and who signs up.
const props = defineProps({ days: { type: Number, required: true }, round: { type: Number, default: 0 } })
const emit = defineEmits(['loaded'])
const driversLoad = useStatsLoad((d) => statsApi.shareDrivers(d), 'Could not load who shares and who comes.')
const sharesLoad = useStatsLoad((d) => statsApi.shares(d), 'Could not load the shares and visits.')
const drivers = driversLoad.data
const driversError = driversLoad.error
const data = sharesLoad.data
const error = sharesLoad.error
watch(() => [props.days, props.round], ([d]) => { driversLoad.load(d); sharesLoad.load(d) }, { immediate: true })
watch(drivers, (d) => d && emit('loaded', new Date()))

const pct = (part, whole) => {
  if (!whole) return '–'
  const p = (part / whole) * 100
  return `${p > 0 && p < 1 ? '<1' : Math.round(p)}%`
}
const invitePeople = computed(() => data.value?.invites?.people || [])
const inviteLead = computed(() => {
  const t = data.value?.invites?.totals
  if (!t || !t.people) return ''
  return `${fmt(t.signups)} signed up, ${fmt(t.claimed)} claimed`
})
const t = computed(() => drivers.value.totals)
const headline = computed(() => {
  if (!t.value.sharers && !t.value.visitors) return 'Nobody has shared a link and no shared link has been opened.'
  const who = (n) => (n === 1 ? 'person' : 'people')
  const line = [num(fmt(t.value.sharers)), ` ${who(t.value.sharers)} shared a link; `, num(fmt(t.value.visitors)), ` ${who(t.value.visitors)} opened one`]
  if (t.value.fresh) line.push(', ', num(fmt(t.value.fresh)), ' of them new')
  return [...line, '.']
})
const figures = computed(() => [
  { label: 'People sharing', value: fmt(t.value.sharers), sub: count(t.value.shares, 'share') },
  { label: 'People who came', value: fmt(t.value.visitors), sub: `${fmt(t.value.fresh)} new · ${fmt(Math.max(0, t.value.visitors - t.value.fresh))} knew the site` },
  { label: 'Signed up', value: fmt(t.value.signups), sub: t.value.fresh ? `${pct(t.value.signups, t.value.fresh)} of the new ones` : 'none came yet' },
  { label: 'Claimed a player', value: fmt(t.value.claimed), sub: t.value.signups ? `${pct(t.value.claimed, t.value.signups)} of sign-ups` : 'of sign-ups', good: t.value.claimed > 0 },
])
const facts = computed(() => {
  const out = []
  if (t.value.sharers && t.value.fresh) {
    const v = t.value.fresh / t.value.sharers
    out.push(`${v >= 10 ? fmt(Math.round(v)) : Math.round(v * 10) / 10} new ${Math.round(v * 10) / 10 === 1 ? 'visitor' : 'visitors'} for each person sharing`)
  }
  const s = data.value?.totals
  if (s?.siteVisits && s.visits) {
    const p = (s.visits / s.siteVisits) * 100
    out.push(`${p < 10 ? p.toFixed(1) : Math.round(p)}% of all visits came through shared links`)
  }
  return out
})
const dailySeries = computed(() => [
  { key: 'sharers', label: 'People sharing', color: 'var(--st-a)', values: drivers.value.daily.map((d) => d.sharers) },
  { key: 'visitors', label: 'People who opened a shared link', color: 'var(--st-b)', type: 'line', values: drivers.value.daily.map((d) => d.visitors) },
])

// The kinds of link, side by side.
const KIND_SORTS = [
  { value: 'fresh', label: 'New visitors' },
  { value: 'signups', label: 'Sign-ups' },
  { value: 'sharers', label: 'People sharing' },
  { value: 'shares', label: 'Shares' },
]
const kindSort = ref('fresh')
const kinds = computed(() => [...(drivers.value?.kinds || [])].sort((a, b) => b[kindSort.value] - a[kindSort.value]))
const typesLead = computed(() => {
  if (!t.value?.fresh) return 'No new visitors through a shared link yet'
  const best = [...drivers.value.kinds].sort((a, b) => b.fresh - a.fresh)[0]
  return `${best.label} brought the most new visitors: ${fmt(best.fresh)} of ${fmt(t.value.fresh)}`
})
const how = (m = {}) => [m.link && count(m.link, 'link'), m.image && count(m.image, 'image'), m.social && count(m.social, 'post')].filter(Boolean).join(', ')

const sources = computed(() => (data.value?.sources || []).map((s) => ({ key: s.source, label: s.label, value: s.visits })))
function back(g) {
  const { n, of } = g.cameBack
  if (!of) return '–'
  return of < 10 ? `${fmt(n)} of ${fmt(of)}` : pct(n, of)
}
const compare = computed(() => {
  const d = drivers.value
  if (!d?.all?.fresh && !d?.others?.fresh) return null
  const groups = [d.all, d.others]
  const each = (fn) => groups.map((g) => (g.fresh ? fn(g) : '–'))
  return {
    columns: ['Shared link', 'Other way'],
    rows: [
      { label: 'New visitors', values: groups.map((g) => fmt(g.fresh)) },
      { label: 'Signed up', values: each((g) => `${fmt(g.signups)} (${pct(g.signups, g.fresh)})`) },
      { label: 'Came back', values: groups.map(back) },
      { label: 'Pages each', values: each((g) => String(g.pages)) },
      { label: 'Time on site', values: each((g) => duration(g.ms)) },
    ],
  }
})

// Which links get opened (links), and whose links bring the most people (players).
const VIEWS = [
  { value: 'links', label: 'Links' },
  { value: 'players', label: 'Players' },
]
const view = ref('links')
const openLimit = ref(10)
watch(view, () => (openLimit.value = 10))
const period = ref('range')
const periods = computed(() => [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'week', label: 'Last 7 days' },
  ...(props.days !== 7 ? [{ value: 'range', label: `Last ${rangeText(props.days)}` }] : []),
])
watch(periods, (list) => { if (!list.some((p) => p.value === period.value)) period.value = 'week' }, { immediate: true })
const periodNote = computed(() => ({ today: 'Visits so far today.', yesterday: 'Visits yesterday.', week: 'Visits in the last 7 days.', range: `Visits in the last ${rangeText(props.days)}.` })[period.value])
const playerTo = (name) => (name ? { name: 'playerDetail', params: { username: name } } : null)
const sourcesLine = (r) => (r.sources?.length ? `Opened from ${r.sources.map((s) => `${fmt(s.visits)} ${s.label}`).join(', ')}` : '')
const rowLine = (r, extra = []) =>
  [`${count(r.shares, 'share')}${how(r.methods) ? ` (${how(r.methods)})` : ''}`, r.tracked && r.shares && r.visits ? `${(r.visits / r.shares).toFixed(1)} visits per share` : '', ...extra, r.tracked ? sourcesLine(r) : '']
    .filter(Boolean)
    .join(' · ')
const openRows = computed(() => {
  if (view.value === 'links') return (data.value?.items || []).map((i) => ({ key: `${i.kind}:${i.item}`, name: i.item, to: playerTo(i.player), tag: i.label, tracked: !!i.player, visits: i.visits, line: rowLine(i) }))
  const list = (period.value === 'range' ? data.value?.players : data.value?.playersBy?.[period.value]) || []
  return list.map((p) => ({ key: p.player.toLowerCase(), name: p.player, to: playerTo(p.player), tracked: true, visits: p.visits, line: rowLine(p, [p.kinds.map((k) => `${k.label} ${fmt(k.visits)}`).join(', ')]) }))
})

const signupLines = computed(() => data.value?.signups?.lines || [])
const signupLead = computed(() => {
  const s = data.value?.signups
  if (!s) return ''
  const accounts = `${fmt(s.accounts)} ${s.accounts === 1 ? 'account was' : 'accounts were'} made in this time`
  return s.fromShares ? `${accounts}: ${fmt(s.fromShares)} after opening a shared link, and ${fmt(s.claimed)} of those went on to claim a profile.` : `${accounts}; none could be traced to a shared link.`
})
const signupLine = (l) => [`${fmt(l.started)} started a claim`, `${fmt(l.claimed)} claimed`, l.sources?.length ? `from ${l.sources.map((s) => `${fmt(s.signups)} ${s.label}`).join(', ')}` : ''].filter(Boolean).join(' · ')
</script>
