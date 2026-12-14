<template>
  <section v-if="model.groups.length || model.later.length" class="pn" aria-labelledby="pn-h">
    <header class="pn-head">
      <h2 id="pn-h" class="sec-title">What's next</h2>
      <span class="dash-hint">dated at {{ hoursPerDay }} h/day</span>
    </header>

    <div class="pn-card">
      <ol v-if="model.groups.length" class="dtl" aria-label="Upcoming levels and goals by date">
        <template v-for="(g, k) in model.groups" :key="g.key">
        <li v-if="gaps.before[g.items[0].key]" class="dtl-gap">
          <PlannerLevelGap :rows="gaps.before[g.items[0].key]" :where="k ? 'in between' : 'before this'" />
        </li>
        <li class="dtl-stop">
          <span class="dtl-dot" aria-hidden="true" />
          <div class="dtl-date">
            <b>{{ g.month }} {{ g.day }}<template v-if="g.year !== thisYear">, {{ g.year }}</template></b>
            <small>{{ g.weekday }} · {{ g.whenText }}</small>
          </div>
          <ul class="dtl-items">
            <template v-for="(i, n) in g.items" :key="i.key">
            <li v-if="n && gaps.before[i.key]" class="pn-gap-same">
              <PlannerLevelGap :rows="gaps.before[i.key]" />
            </li>
            <li class="dtl-item" :class="`dtl-${i.kind}`">
              <img :src="skillIconSrc(i.skill)" alt="" width="24" height="24" />
              <span class="dtl-text"><b>{{ i.title }}</b><small>{{ i.detail }}</small></span>
              <span class="dtl-tag">{{ i.tag }}</span>
            </li>
            </template>
          </ul>
        </li>
        </template>
        <li v-if="model.groups.length && gaps.after.length" class="dtl-gap">
          <PlannerLevelGap :rows="gaps.after" where="after this" />
        </li>
      </ol>

      <div v-if="model.later.length" class="dlater" :class="{ first: !model.groups.length }">
        <h3 v-if="model.groups.length" class="sec-title">Further out</h3>
        <ul>
          <li v-for="i in model.later" :key="i.key">
            <img :src="skillIconSrc(i.skill)" alt="" width="20" height="20" />
            <span><b>{{ i.title }}</b> <small>{{ i.dateText }} · {{ i.tag }}</small></span>
          </li>
        </ul>
      </div>
      <PlannerLevelGap v-if="!model.groups.length && gaps.after.length" :rows="gaps.after" where="on the way" />
    </div>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { timelineModel } from '@/utils/dashboard'
import { skillIconSrc } from '@/utils/osrsSkills'
import { levelsBetween } from '@/utils/planNext'
import PlannerLevelGap from '@/components/planner/PlannerLevelGap.vue'

// The days the plan reaches its next level, its next milestone and each goal (items from planNext()).
// A plan can run for months, so the timeline looks a year ahead before anything goes to "Further out".
const props = defineProps({
  items: { type: Array, required: true },
  hoursPerDay: { type: Number, required: true },
  // Every level on the way (planLevels()), for the dates between the stops.
  levels: { type: Array, default: () => [] },
})
const HORIZON = 365
const thisYear = new Date().getFullYear()
const model = computed(() => timelineModel(props.items, Date.now(), HORIZON))
const gaps = computed(() => levelsBetween(props.levels, model.value.groups, model.value.later))
</script>
