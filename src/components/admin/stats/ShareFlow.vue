<template>
  <section class="shp-top" aria-labelledby="shp-flow">
    <h2 id="shp-flow" class="shp-sr">Sharing at a glance</h2>
    <p class="shp-lead shp-headline">{{ headline }}</p>
    <div class="st-tiles is-four" role="list">
      <div class="st-tile" role="listitem">
        <span class="st-tile-label">People sharing</span>
        <b class="st-tile-num">{{ fmt(t.sharers) }}</b>
        <small>{{ count(t.shares, 'share') }}</small>
      </div>
      <div class="st-tile" role="listitem">
        <span class="st-tile-label">People who opened a shared link</span>
        <b class="st-tile-num is-visits">{{ fmt(t.visitors) }}</b>
        <small>{{ fmt(t.fresh) }} new · {{ fmt(Math.max(0, t.visitors - t.fresh)) }} already knew the site</small>
      </div>
      <div class="st-tile" role="listitem">
        <span class="st-tile-label">New people who signed up</span>
        <b class="st-tile-num">{{ fmt(t.signups) }}</b>
        <small>{{ t.fresh ? `${pct(t.signups, t.fresh)} of the new ones` : 'None came yet' }}</small>
      </div>
      <div class="st-tile" role="listitem">
        <span class="st-tile-label">Claimed a player</span>
        <b class="st-tile-num">{{ fmt(t.claimed) }}</b>
        <small>{{ t.signups ? `${pct(t.claimed, t.signups)} of those who signed up` : 'of those who signed up' }}</small>
      </div>
    </div>
    <p v-if="facts.length" class="shp-facts"><span v-for="f in facts" :key="f">{{ f }}</span></p>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { count, fmt, peopleCount, rangeText } from './statsFormat'

// The top of the Sharing page: how many people shared, how many came through those links, how many were new, and how many of those signed up.
// drivers: the Sharing report's totals (people, so owner and admin accounts are not in them). shares: the site's own tally of shares and visits (or null while it loads).
const props = defineProps({ drivers: { type: Object, required: true }, shares: { type: Object, default: null }, days: { type: Number, required: true } })
const t = computed(() => props.drivers.totals)

function pct(part, whole) {
  if (!whole) return '0%'
  const p = (part / whole) * 100
  return `${p > 0 && p < 1 ? '<1' : Math.round(p)}%`
}

const headline = computed(() => {
  const time = `In the last ${rangeText(props.days)}`
  if (!t.value.sharers && !t.value.visitors) return `${time}, nobody has shared a link and no shared link has been opened.`
  const opened = t.value.fresh ? `${peopleCount(t.value.visitors)} opened one, ${fmt(t.value.fresh)} of them new to the site` : `${peopleCount(t.value.visitors)} opened one`
  return `${time}, ${peopleCount(t.value.sharers)} shared a link and ${opened}.`
})

const facts = computed(() => {
  const out = []
  if (t.value.sharers && t.value.fresh) {
    const v = t.value.fresh / t.value.sharers
    out.push(`Each person sharing brought about ${v >= 10 ? fmt(Math.round(v)) : Math.round(v * 10) / 10} new ${Math.round(v * 10) / 10 === 1 ? 'visitor' : 'visitors'}.`)
  }
  const s = props.shares?.totals
  if (s?.siteVisits && s.visits) {
    const p = (s.visits / s.siteVisits) * 100
    out.push(`Shared links were ${p < 10 ? p.toFixed(1) : Math.round(p)}% of all visits (${fmt(s.visits)} of ${fmt(s.siteVisits)}).`)
  }
  return out
})
</script>
