<template>
  <section class="st-card sd" aria-labelledby="st-drivers">
    <div class="st-card-head"><h2 id="st-drivers" class="sec-title">What brings people in</h2></div>
    <p v-if="error" class="cl-banner is-error" role="alert">{{ error }}</p>
    <p v-else-if="!data" class="st-empty">Loading…</p>
    <p v-else-if="!data.kinds.length" class="st-empty">Nothing shared and no shared link opened in this time yet.</p>
    <template v-else>
      <p class="sd-lead">{{ lead }}</p>
      <div class="st-range sd-sort" role="group" aria-label="Rank by">
        <button v-for="s in SORTS" :key="s.key" type="button" class="st-range-btn" :class="{ on: sort === s.key }" :aria-pressed="sort === s.key" @click="sort = s.key">{{ s.label }}</button>
      </div>

      <ol class="sd-list">
        <li v-for="(k, i) in rows" :key="k.kind" class="sd-row">
          <div class="sd-top">
            <h3 class="sd-name"><span class="sd-rank">{{ i + 1 }}</span>{{ k.label }}</h3>
            <span v-if="k.sharers && k.fresh" class="sd-per"><b>{{ perSharer(k) }}</b> new visitors per person sharing</span>
          </div>
          <div class="sd-bar" aria-hidden="true"><i :style="{ width: `${width(k)}%` }" /></div>

          <dl class="sd-nums">
            <div :class="{ on: sort === 'sharers' }"><dt>People sharing</dt><dd>{{ fmt(k.sharers) }}</dd></div>
            <div><dt>Shares</dt><dd>{{ fmt(k.shares) }}</dd><small v-if="how(k)">{{ how(k) }}</small></div>
            <div :class="{ on: sort === 'fresh' }"><dt>New visitors</dt><dd class="is-good">{{ fmt(k.fresh) }}</dd><small v-if="k.visitors > k.fresh">+{{ fmt(k.visitors - k.fresh) }} who knew the site</small></div>
            <div :class="{ on: sort === 'signups' }"><dt>Signed up</dt><dd>{{ fmt(k.signups) }}</dd><small v-if="k.signups">{{ pct(k.signups, k.fresh) }} of new</small></div>
            <div><dt>Claimed a player</dt><dd>{{ fmt(k.claimed) }}</dd></div>
          </dl>

          <p v-if="k.fresh" class="sd-act">
            <span class="sd-act-k">How active they are</span>
            <span><b>{{ back(k) }}</b> came back</span>
            <span><b>{{ k.pages }}</b> pages each</span>
            <span><b>{{ duration(k.ms) }}</b> typical time on site</span>
            <span><b>{{ fmt(k.sharedOn) }}</b> shared something themselves</span>
          </p>
          <p v-if="k.sharers" class="sd-act">
            <span class="sd-act-k">The people sharing it</span>
            <span>on the site <b>{{ k.sharerDays }}</b> {{ k.sharerDays === 1 ? 'day' : 'days' }} each, on average</span>
          </p>
        </li>
      </ol>

      <div v-if="data.others.fresh" class="sd-row sd-others">
        <h3 class="sd-name">For comparison: new visitors who didn’t come from a share</h3>
        <p class="sd-act">
          <span><b>{{ fmt(data.others.fresh) }}</b> new visitors</span>
          <span><b>{{ fmt(data.others.signups) }}</b> signed up<template v-if="data.others.signups"> ({{ pct(data.others.signups, data.others.fresh) }})</template></span>
          <span><b>{{ back(data.others) }}</b> came back</span>
          <span><b>{{ data.others.pages }}</b> pages each</span>
          <span><b>{{ duration(data.others.ms) }}</b> typical time on site</span>
        </p>
      </div>

      <p class="st-note sd-note">Each visitor is counted once, under the first shared link they opened in this time. New means they had never been on the site before that link. How active they are runs from that visit until now; time on site is estimated from their clicks and page views, and someone who opened a page and left within seconds is left out. People sharing and visitors can only count browsers that keep an id, so they are minimums; shares counts every share.</p>
    </template>
  </section>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import { statsApi } from '@/api/stats'
import { count, duration, fmt, rangeText } from './statsFormat'
import { useStatsLoad } from './useStatsLoad'

// Which kinds of shared content drive the most people: who shares each, who it brings, and what those people go on to do.
const props = defineProps({ days: { type: Number, required: true } })
const loader = useStatsLoad((d) => statsApi.shareDrivers(d), 'Could not load what brings people in.')
const { data, error } = loader
watch(() => props.days, (d) => loader.load(d), { immediate: true })

const SORTS = [
  { key: 'fresh', label: 'New visitors' },
  { key: 'signups', label: 'Sign-ups' },
  { key: 'sharers', label: 'People sharing' },
]
const sort = ref('fresh')
// The server sends them busiest first by new visitors; a stable sort keeps that order between equals.
const rows = computed(() => [...data.value.kinds].sort((a, b) => b[sort.value] - a[sort.value]))
const max = computed(() => Math.max(1, ...rows.value.map((k) => k[sort.value])))
const width = (k) => (k[sort.value] > 0 ? Math.max(2, Math.round((k[sort.value] / max.value) * 100)) : 0)

const lead = computed(() => {
  const t = data.value.totals
  const time = `In the last ${rangeText(props.days)}`
  if (!t.fresh) return `${time}, ${count(t.shares, 'share')}. No new visitors have come through them yet.`
  const best = [...data.value.kinds].sort((a, b) => b.fresh - a.fresh)[0]
  const signed = t.signups ? `, and ${fmt(t.signups)} of them signed up` : ''
  return `${time}, shared links brought ${count(t.fresh, 'new visitor')}${signed}. ${best.label} brought the most: ${fmt(best.fresh)} (${pct(best.fresh, t.fresh)}).`
})

function pct(part, whole) {
  if (!whole) return '0%'
  const p = (part / whole) * 100
  return `${p > 0 && p < 1 ? '<1' : Math.round(p)}%`
}
// A percentage of a handful of people says more than it should, so small groups are given as they are.
function back(g) {
  const { n, of } = g.cameBack
  if (!of) return '-'
  return of < 10 ? `${fmt(n)} of ${fmt(of)}` : pct(n, of)
}
const perSharer = (k) => {
  const v = k.fresh / k.sharers
  return v >= 10 ? fmt(Math.round(v)) : String(Math.round(v * 10) / 10)
}
function how(k) {
  const m = k.methods
  return [m.link && count(m.link, 'link'), m.image && count(m.image, 'image'), m.social && count(m.social, 'post')].filter(Boolean).join(', ')
}
</script>
