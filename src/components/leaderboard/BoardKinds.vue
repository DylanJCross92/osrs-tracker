<template>
  <aside class="lbk" aria-labelledby="lbk-title">
    <h2 id="lbk-title">Who leads each kind</h2>
    <p class="lbk-sub">Pick one to see its board.</p>
    <div v-for="g in groups" :key="g.key" class="lbk-group" role="group" :aria-label="g.label">
      <span class="lbk-label" aria-hidden="true">{{ g.label }}</span>
      <button v-for="k in g.kinds" :key="k.key" type="button" class="lbk-row" :class="{ on: g.chosen === k.key, 'is-none': ready && !k.count }" :aria-pressed="g.chosen === k.key" :data-filter="`${g.key}-${k.key}`" @click="$emit('pick', g.key, k.key)">
        <span class="lbk-av" aria-hidden="true"><PlayerAvatar v-if="ready && k.leader" :name="k.leader.p.username" /></span>
        <span class="lbk-main">
          <b>{{ k.label }}<i v-if="ready">{{ k.count.toLocaleString('en-US') }}</i></b>
          <small>{{ !ready ? '…' : k.leader ? k.leader.p.displayName : k.count ? 'Nothing here yet' : 'Nobody yet' }}</small>
        </span>
        <span v-if="ready && k.leader" class="lbk-value">{{ valueText(k.leader, view, { short: true }) }}</span>
      </button>
    </div>
  </aside>
</template>

<script setup>
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import { valueText } from '@/utils/leaderboard'

// Beside the board: every account type and build with whoever leads it on the board being looked at. Pressing one narrows the board to it.
defineProps({
  // [{ key: 'type' | 'build', label, chosen, kinds: [{ key, label, count, leader }] }]
  groups: { type: Array, required: true },
  view: { type: Object, required: true },
  ready: { type: Boolean, default: false },
})
defineEmits(['pick'])
</script>
