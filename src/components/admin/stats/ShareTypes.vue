<template>
  <section class="st-card" aria-labelledby="shp-types">
    <div class="st-card-head"><h2 id="shp-types" class="sec-title">Which links bring people in</h2></div>
    <p v-if="!rows.length" class="st-empty">Nothing shared and no shared link opened in this time yet.</p>
    <template v-else>
      <p class="shp-lead">{{ lead }}</p>
      <div class="st-range shp-sort" role="group" aria-label="Rank by">
        <button v-for="s in SORTS" :key="s.key" type="button" class="st-range-btn" :class="{ on: sort === s.key }" :aria-pressed="sort === s.key" @click="sort = s.key">{{ s.label }}</button>
      </div>
      <div class="st-table-wrap">
        <table class="st-table shp-table">
          <thead>
            <tr>
              <th scope="col">Type of link</th>
              <th scope="col">People sharing</th>
              <th scope="col" class="shp-wide">Shares</th>
              <th scope="col" class="shp-wide">People who came</th>
              <th scope="col" class="shp-bar-col">New to the site</th>
              <th scope="col">Signed up</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="k in rows" :key="k.kind">
              <th scope="row" class="shp-kind">{{ k.label }}<small v-if="how(k)">shared as {{ how(k) }}</small></th>
              <td :class="{ 'is-sorted': sort === 'sharers' }">{{ fmt(k.sharers) }}</td>
              <td class="shp-wide" :class="{ 'is-sorted': sort === 'shares' }">{{ fmt(k.shares) }}</td>
              <td class="shp-wide">{{ fmt(k.visitors) }}</td>
              <td class="shp-bar-col" :class="{ 'is-sorted': sort === 'fresh' }">
                <span class="shp-bar" aria-hidden="true"><i :style="{ width: `${width(k)}%` }" /></span>
                <b>{{ fmt(k.fresh) }}</b>
              </td>
              <td :class="{ 'is-sorted': sort === 'signups' }">{{ fmt(k.signups) }}<small v-if="k.signups && k.fresh"> {{ pct(k.signups, k.fresh) }}</small></td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="st-note">Each person is counted once, under the first shared link they opened in this time. New means they had never been on the site before that link; the rest already knew it. People sharing is counted per type, so someone who shared two types is in both rows. Owner and admin accounts are left out.</p>
    </template>
  </section>
</template>

<script setup>
import { computed, ref } from 'vue'
import { count, fmt, rangeText } from './statsFormat'

// The kinds of link people share, side by side: who shares each, how much, and who it brings in. (The server sends them busiest first.)
const props = defineProps({ drivers: { type: Object, required: true }, days: { type: Number, required: true } })

const SORTS = [
  { key: 'fresh', label: 'New visitors' },
  { key: 'signups', label: 'Sign-ups' },
  { key: 'sharers', label: 'People sharing' },
  { key: 'shares', label: 'Shares' },
]
const sort = ref('fresh')
const rows = computed(() => [...props.drivers.kinds].sort((a, b) => b[sort.value] - a[sort.value]))
const max = computed(() => Math.max(1, ...rows.value.map((k) => k.fresh)))
const width = (k) => (k.fresh > 0 ? Math.max(3, Math.round((k.fresh / max.value) * 100)) : 0)

function pct(part, whole) {
  if (!whole) return ''
  const p = (part / whole) * 100
  return `(${p > 0 && p < 1 ? '<1' : Math.round(p)}%)`
}
function how(k) {
  const m = k.methods
  return [m.link && count(m.link, 'link'), m.image && count(m.image, 'image'), m.social && count(m.social, 'post')].filter(Boolean).join(', ')
}
const lead = computed(() => {
  const t = props.drivers.totals
  if (!t.fresh) return `In the last ${rangeText(props.days)}, no new visitors have come through a shared link yet.`
  const best = [...props.drivers.kinds].sort((a, b) => b.fresh - a.fresh)[0]
  return `${best.label} links brought the most new visitors in the last ${rangeText(props.days)}: ${fmt(best.fresh)} of ${fmt(t.fresh)}.`
})
</script>
