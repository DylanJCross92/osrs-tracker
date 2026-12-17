<template>
  <!-- A burst of confetti from the middle of whatever it sits in; a new `burst` number sets off another one. -->
  <span v-if="burst" :key="burst" class="tw-confetti" aria-hidden="true"><i v-for="(p, i) in pieces" :key="i" :style="p" /></span>
</template>

<script setup>
import { computed } from 'vue'
import { confettiPieces } from '@/utils/twin'

const props = defineProps({ burst: { type: Number, default: 0 }, count: { type: Number, default: 34 } })
const pieces = computed(() => confettiPieces(props.count, props.burst * 7919 + 13))
</script>
