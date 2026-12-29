<template>
  <p v-if="!items.length" class="sv2-empty">{{ empty }}</p>
  <ul v-else class="sv2-rank is-plain">
    <li v-for="it in shown" :key="it.key || it.label">
      <span class="sv2-rank-name">
        <RouterLink v-if="it.to" :to="it.to">{{ it.label }}</RouterLink><template v-else>{{ it.label }}</template>
        <small v-if="it.sub">{{ it.sub }}</small>
      </span>
      <i class="sv2-bar-track" aria-hidden="true"><u :style="{ width: `${it.value ? Math.max(2, (it.value / max) * 100) : 0}%` }" /></i>
      <b>{{ format(it.value) }}</b>
    </li>
  </ul>
  <button v-if="items.length > limit" type="button" class="sv2-more" @click="all = !all">{{ all ? 'Show fewer' : `Show all ${items.length}` }}</button>
</template>

<script setup>
import { computed, ref } from 'vue'
import { fmt } from '../stats/statsFormat'

// A ranked list: a name (with a small line under it), a bar and a number. items: [{ key, label, value, sub?, to? }]
const props = defineProps({
  items: { type: Array, required: true },
  format: { type: Function, default: fmt },
  empty: { type: String, default: 'Nothing recorded in this time yet.' },
  limit: { type: Number, default: 10 },
})
const all = ref(false)
const shown = computed(() => (all.value ? props.items : props.items.slice(0, props.limit)))
const max = computed(() => Math.max(1, ...props.items.map((i) => i.value)))
</script>
