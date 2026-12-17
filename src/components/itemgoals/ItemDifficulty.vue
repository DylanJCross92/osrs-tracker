<template>
  <span class="idf" :class="`idf-${d.level}`" :title="d.hint">
    <span v-if="d.level" class="idf-pips" aria-hidden="true"><i v-for="n in 5" :key="n" :class="{ on: n <= d.level }" /></span>
    <b>{{ d.label }}</b>
  </span>
</template>

<script setup>
import '@/assets/css/item-goals.css'
import { computed } from 'vue'
import { difficultyOf } from '@/utils/itemGoals'

// How hard an item is to get, from its drop rate: five pips and a word, so a Twisted bow and a Fire cape do not look alike.
const props = defineProps({ item: { type: Object, required: true } })
const d = computed(() => difficultyOf(props.item))
</script>
