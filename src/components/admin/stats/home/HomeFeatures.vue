<template>
  <div class="sx-head"><h2 id="sx-features-title">Popular features</h2></div>
  <p class="sx-take">
    <template v-if="best"><b>{{ best.label }}</b> brings people back the most: {{ best.pct }}% of those who used it on their first visit came again, against {{ data.retention.pct }}% of everyone.</template>
    <template v-else>Not enough first visits yet to say what brings people back.</template>
  </p>
  <p v-if="!data.features.length" class="st-empty">Nothing recorded yet.</p>
  <table v-else class="sx-table">
    <thead>
      <tr>
        <th scope="col">Feature</th>
        <th v-for="c in COLUMNS" :key="c.key" scope="col" :aria-sort="sort === c.key ? 'descending' : 'none'">
          <button type="button" :class="{ on: sort === c.key }" @click="sort = c.key">{{ c.label }}</button>
        </th>
      </tr>
    </thead>
    <tbody>
      <tr v-for="f in rows" :key="f.key">
        <th scope="row">{{ f.label }}</th>
        <td>{{ fmt(f.today) }}</td>
        <td>{{ fmt(f.week) }}</td>
        <td>{{ fmt(f.all) }}</td>
        <td :class="{ 'is-better': f.enough && f.pct > data.retention.pct }">{{ f.enough ? `${f.pct}%` : '–' }}</td>
      </tr>
    </tbody>
  </table>
  <p class="sx-note">Numbers are people. "Came back" is the share of people who used it on their first visit and returned on a later day (– means fewer than 10 such visits). It shows what goes with coming back, not proof that it causes it.</p>
</template>

<script setup>
import { computed, ref } from 'vue'
import { fmt } from '../statsFormat'

// What people use today, this week and ever, and which first visits lead to a second one.
const props = defineProps({ data: { type: Object, required: true } })
const COLUMNS = [{ key: 'today', label: 'Today' }, { key: 'week', label: '7 days' }, { key: 'all', label: 'All time' }, { key: 'pct', label: 'Came back' }]
const sort = ref('week')
const score = (f) => (sort.value === 'pct' && !f.enough ? -1 : f[sort.value])
const rows = computed(() => [...props.data.features].sort((a, b) => score(b) - score(a) || b.all - a.all))
const best = computed(() => [...props.data.features].filter((f) => f.enough && f.pct > props.data.retention.pct).sort((a, b) => b.pct - a.pct || b.of - a.of)[0] || null)
</script>
