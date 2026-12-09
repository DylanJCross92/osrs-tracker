<template>
  <ul class="gd-list" aria-label="Every spot">
    <li v-for="v in sorted" :key="v.spot.id">
      <button type="button" class="gd-row" :class="[`is-${v.state}`, { on: v.spot.id === selected }]" :aria-pressed="v.spot.id === selected" @click="$emit('select', v.spot.id)">
        <span class="gd-row-dot" aria-hidden="true" />
        <span class="gd-row-main">
          <b>{{ v.spot.name }}</b>
          <small>{{ sub(v.spot) }}</small>
        </span>
        <span class="gd-row-state">{{ stateText(v) }}</span>
      </button>
    </li>
    <li v-for="a in guide.also" :key="a.name" class="gd-also">
      <span class="gd-row-dot" aria-hidden="true" />
      <span class="gd-row-main">
        <b>{{ a.name }}</b>
        <small>{{ a.region }}<template v-if="a.requirements"> · needs {{ a.requirements }}</template></small>
      </span>
      <span class="gd-row-state">Not on the map yet</span>
    </li>
  </ul>
</template>

<script setup>
import { computed } from 'vue'
import { FARM_PATCHES } from '@/data/farmingRuns'
import { LOCKED, OPEN } from '@/utils/guides'

// Every spot as a plain list: the ones the player can use first, then the rest. It is the same set as the pins, for anyone who would rather read than look.
const props = defineProps({
  guide: { type: Object, required: true },
  views: { type: Array, required: true },
  selected: { type: String, default: '' },
})
defineEmits(['select'])

const RANK = { [OPEN]: 0, unconfirmed: 1, [LOCKED]: 2 }
const sorted = computed(() => props.views.map((v, i) => ({ v, i })).sort((a, b) => RANK[a.v.state] - RANK[b.v.state] || a.i - b.i).map((x) => x.v))
const KIND = Object.fromEntries(FARM_PATCHES.map((p) => [p.id, p.short]))
function sub(spot) {
  if (spot.patches) return Object.entries(spot.patches).map(([k, n]) => `${n > 1 ? `${n} ` : ''}${KIND[k] || k}`).join(', ')
  return spot.region
}
const stateText = (v) => (v.state === OPEN ? 'Open' : v.state === LOCKED ? `Needs ${v.items.filter((i) => i.status === 'unmet')[0]?.req.label || 'more'}` : 'Check')
</script>
