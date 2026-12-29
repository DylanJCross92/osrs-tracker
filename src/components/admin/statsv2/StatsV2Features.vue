<template>
  <section class="sv2-sec" aria-labelledby="sv2-feat-h">
    <div class="sv2-sec-head"><h2 id="sv2-feat-h" class="sv2-h">What brings people back</h2></div>
    <div v-if="!data" class="sv2-table is-sk" aria-busy="true" aria-label="Loading"><span v-for="i in 5" :key="i" class="sv2-sk-line" /></div>
    <template v-else>
      <p class="sv2-lede">
        <template v-if="best"><b>{{ best.label }}</b> brings people back the most: {{ best.pct }}% of those who used it on their first visit came again, against {{ data.retention.pct }}% of everyone.</template>
        <template v-else>Not enough first visits yet to say what brings people back.</template>
      </p>
      <p v-if="!data.features.length" class="sv2-empty">Nothing recorded yet.</p>
      <table v-else class="sv2-table">
        <thead>
          <tr>
            <th scope="col">Feature</th>
            <th v-for="c in COLUMNS" :key="c.key" scope="col" class="is-num" :aria-sort="sort === c.key ? 'descending' : 'none'"><button type="button" :class="{ on: sort === c.key }" @click="sort = c.key">{{ c.label }}<span v-if="sort === c.key" aria-hidden="true"> ↓</span></button></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="f in rows" :key="f.key">
            <th scope="row">{{ f.label }}</th>
            <td class="is-num">{{ fmt(f.week) }}</td>
            <td class="is-num" :class="{ 'is-better': f.enough && f.pct > data.retention.pct }">{{ f.enough ? `${f.pct}%` : '–' }}</td>
          </tr>
        </tbody>
      </table>
    </template>
  </section>
</template>

<script setup>
import { computed, ref } from 'vue'
import { fmt } from '../stats/statsFormat'

// What people use today, this week and ever, and which first visits lead to a second one.
const props = defineProps({ data: { type: Object, default: null } })
const COLUMNS = [{ key: 'week', label: 'People, 7 days' }, { key: 'pct', label: 'Came back' }]
const sort = ref('week')
const score = (f) => (sort.value === 'pct' && !f.enough ? -1 : f[sort.value])
const rows = computed(() => [...(props.data?.features || [])].sort((a, b) => score(b) - score(a) || b.all - a.all))
const best = computed(() => [...(props.data?.features || [])].filter((f) => f.enough && f.pct > props.data.retention.pct).sort((a, b) => b.pct - a.pct || b.of - a.of)[0] || null)
</script>
