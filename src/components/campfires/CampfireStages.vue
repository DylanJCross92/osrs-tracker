<template>
  <!-- The three sizes a fire grows through, with the heat filled in as far as this one has got -->
  <div class="cf-heat">
    <div class="cf-track">
      <span class="cf-bar" role="progressbar" :aria-valuenow="stage.pct" aria-valuemin="0" aria-valuemax="100" :aria-label="line"><i :style="{ width: `${fill}%` }" /></span>
      <span v-for="n in nodes" :key="n.key" class="cf-stop" :class="{ 'is-lit': n.lit, 'is-now': n.now }" :style="{ left: n.left }" aria-hidden="true">
        <span class="cf-stop-art"><CampFire :size="n.size" :stage="n.key" /></span>
        <i />
        <b>{{ n.label }}</b>
        <small v-if="n.from">{{ n.from }}</small>
      </span>
    </div>
    <p class="cf-heat-line">{{ line }}</p>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import CampFire from '@/components/campfires/CampFire.vue'
import { formatXp } from '@/utils/osrsSkills'

const props = defineProps({
  // The fire's stage from the server: { key, next, toGo, pct }.
  stage: { type: Object, required: true },
  // Every size and the XP it starts at: [{ key, from }].
  stages: { type: Array, default: () => [] },
})

const SIZES = [
  { key: 'ember', label: 'Ember', size: 36 },
  { key: 'campfire', label: 'Campfire', size: 30 },
  { key: 'bonfire', label: 'Bonfire', size: 38 },
]
const at = computed(() => Math.max(SIZES.findIndex((s) => s.key === props.stage.key), 0))
// The sizes sit evenly along the line, so each stretch fills by how far the fire is towards the next one.
const fill = computed(() => (props.stage.next ? (at.value + props.stage.pct / 100) * 50 : 100))
const nodes = computed(() =>
  SIZES.map((s, i) => {
    const from = props.stages.find((x) => x.key === s.key)?.from
    return { ...s, lit: i <= at.value, now: i === at.value, left: `${i * 50}%`, from: from ? formatXp(from) : '' }
  }),
)
const line = computed(() => {
  const { next, toGo } = props.stage
  if (!next) return 'As big as a fire gets.'
  return `${formatXp(toGo)} XP until it becomes ${next.key === 'bonfire' ? 'a bonfire' : 'a campfire'}`
})
</script>
