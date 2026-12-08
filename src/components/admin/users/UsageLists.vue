<template>
  <div class="uu-cols">
    <section :aria-labelledby="`${id}-time`">
      <h3 :id="`${id}-time`">Where the time goes</h3>
      <StatBars :items="byTime" :format="duration" color="var(--st-a)" empty-text="No time worked out yet." />
    </section>
    <section :aria-labelledby="`${id}-views`">
      <h3 :id="`${id}-views`">Most visited</h3>
      <StatBars :items="byViews" empty-text="No page views yet." />
    </section>
    <section :aria-labelledby="`${id}-actions`">
      <h3 :id="`${id}-actions`">Most used features</h3>
      <StatBars :items="actions" color="var(--xp-green)" empty-text="No clicks or features recorded yet." />
    </section>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import StatBars from '@/components/admin/stats/StatBars.vue'
import { areaLabel, duration, fmt } from '@/components/admin/stats/statsFormat'
import { describeEvent } from '@/utils/describeEvent'

// The three lists of what accounts use: time per part of the site, the most visited parts, and the most used features. `data` is what
// statsApi.accountUsage returns, for everyone or for one account. `id` keeps the headings' ids apart when several are on a page.
const props = defineProps({
  data: { type: Object, required: true },
  id: { type: String, default: 'ul' },
  showPeople: { type: Boolean, default: true },
})

const TOP = 10
const people = (n) => `${fmt(n)} ${n === 1 ? 'person' : 'people'}`
const totalMs = computed(() => (props.data.areas || []).reduce((s, a) => s + a.ms, 0))
// For one account "2 people" would say nothing, so the line is left out.
const who = (n) => (props.showPeople ? people(n) : '')
const join = (...parts) => parts.filter(Boolean).join(' · ')
const byTime = computed(() =>
  (props.data.areas || [])
    .filter((a) => a.ms > 0)
    .slice(0, TOP)
    .map((a) => ({
      key: a.key,
      label: areaLabel(a.key),
      value: a.ms,
      sub: join(`${Math.round((a.ms / totalMs.value) * 100)}% of the time`, props.showPeople && `${duration(a.avgMs)} each`, who(a.people)),
    })),
)
const byViews = computed(() =>
  [...(props.data.areas || [])]
    .sort((a, b) => b.views - a.views || b.ms - a.ms)
    .filter((a) => a.views > 0)
    .slice(0, TOP)
    .map((a) => ({ key: a.key, label: areaLabel(a.key), value: a.views, sub: who(a.people) })),
)
const actions = computed(() => (props.data.actions || []).map((a) => ({ key: a.name, label: describeEvent(a.name).text, value: a.count, sub: who(a.people) })))
</script>
