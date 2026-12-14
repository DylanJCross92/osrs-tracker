<template>
  <section v-if="summary" class="card calc-summary" aria-labelledby="calc-summary-h">
    <h2 id="calc-summary-h" class="sec-title">{{ summary.heading }}</h2>
    <p>{{ summary.answer }}</p>

    <h3 class="calc-summary-h">Time left to 99 {{ skill }}</h3>
    <div class="planner-table-scroll">
      <table class="planner-table">
        <caption class="sr-only">XP and time to 99 {{ skill }} from each level</caption>
        <thead><tr><th>From level</th><th class="num">XP needed</th><th class="num">Fastest time</th></tr></thead>
        <tbody>
          <tr v-for="t in summary.times" :key="t.from">
            <td><RouterLink :to="t.path">{{ t.from }} to 99</RouterLink></td>
            <td class="num">{{ formatNum(t.xp) }}</td>
            <td class="num">{{ t.hoursText }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <h3 class="calc-summary-h">{{ skill }} training methods</h3>
    <div class="planner-table-scroll">
      <table class="planner-table">
        <caption class="sr-only">{{ skill }} training methods with XP and GP per hour</caption>
        <thead><tr><th>Method</th><th>Levels</th><th class="num">XP per hour</th><th class="num">GP per hour</th></tr></thead>
        <tbody>
          <tr v-for="m in summary.methods" :key="`${m.name}-${m.levels}`">
            <td>{{ m.name }}</td>
            <td>{{ m.levels }}</td>
            <td class="num">{{ m.xpText }}</td>
            <td class="num" :class="m.gpPerHour == null ? '' : m.gpPerHour >= 0 ? 'planner-gain' : 'planner-cost'">{{ m.gpText }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="planner-hint">Typical rates for each method. Your own time and GP depend on your gear, stats and today's prices.</p>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { buildSkillSummary } from '@/data/calculatorGoals'
import { formatNum } from '@/utils/planner'

const props = defineProps({ info: { type: Object, required: true } })
const skill = computed(() => props.info.name)
const summary = computed(() => buildSkillSummary(props.info))
</script>
