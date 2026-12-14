<template>
  <div class="trb">
    <div v-for="t in TABLES" :key="t.key" class="trb-block">
      <h3>{{ t.label }}</h3>
      <div class="trb-scroll">
        <table>
          <thead>
            <tr><th>{{ t.column }}</th><th>Saw</th><th>Used</th><th>Loaded a player</th><th>Planner</th><th>Saved</th><th>Signed up</th></tr>
          </thead>
          <tbody>
            <tr v-for="r in training[t.key]" :key="r.label">
              <td>{{ r.label }}</td><td>{{ fmt(r.people) }}</td><td>{{ fmt(r.used) }}</td><td>{{ fmt(r.account) }}</td><td>{{ fmt(r.planner) }}</td><td>{{ fmt(r.saved) }}</td><td>{{ fmt(r.signedUp) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
    <p class="st-note">A person counts once, under the first training page they saw. Your own visits and crawlers are left out.</p>
  </div>
</template>

<script setup>
import { fmt } from './statsFormat'

defineProps({ training: { type: Object, required: true } })
const TABLES = [
  { key: 'template', label: 'By kind of page', column: 'Page' },
  { key: 'source', label: 'By where they came from', column: 'Source' },
  { key: 'device', label: 'By device', column: 'Device' },
  { key: 'page', label: 'Busiest pages', column: 'Page' },
]
</script>

<style scoped>
.trb { display: flex; flex-direction: column; gap: 18px; margin-top: 20px; min-width: 0; }
.trb h3 { margin: 0 0 6px; font-size: 0.9rem; }
.trb-scroll { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; font-size: 0.82rem; font-variant-numeric: tabular-nums; }
th, td { padding: 6px 8px; border-bottom: 1px solid var(--border); text-align: right; white-space: nowrap; }
th:first-child, td:first-child { text-align: left; padding-left: 0; }
th { color: var(--muted); font-size: 0.72rem; font-weight: 700; }
</style>
