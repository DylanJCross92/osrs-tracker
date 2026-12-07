<template>
  <section class="pov-sec pov-figs-sec" aria-labelledby="pov-figs-h">
    <h2 id="pov-figs-h" class="sec-title">The account</h2>
    <dl class="pov-figs">
      <div v-for="f in figures" :key="f.key" class="pov-fig">
        <dt>{{ f.label }}</dt>
        <dd :class="{ 'is-gain': f.tone === 'gain' }">{{ f.value }}</dd>
        <dd v-if="f.sub" class="pov-fig-sub">{{ f.sub }}</dd>
        <dd v-if="f.note" class="pov-fig-sub">{{ f.note }}</dd>
        <dd v-if="f.pct != null" class="pov-fig-bar" aria-hidden="true"><i :style="{ width: `${Math.max(f.pct, f.pct > 0 ? 3 : 0)}%` }" /></dd>
      </div>
    </dl>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { overviewFigures } from '@/utils/overviewFigures'

// The opening of the overview: the account's headline figures as large numbers, with a thin bar toward the maximum under the ones that have one.
const props = defineProps({
  player: { type: Object, required: true },
  snapshot: { type: Object, required: true },
  streak: { type: Object, default: null },
  // When the first snapshot was saved.
  firstAt: { type: String, default: null },
})

const figures = computed(() => overviewFigures({ latest: props.snapshot, month: props.player.gains?.month || null, streak: props.streak, firstAt: props.firstAt, trackedAt: props.player.createdAt || null }))
</script>
