<template>
  <span class="lb-detail">
    <span v-for="(tag, i) in tags" :key="tag" class="lb-tag"><img v-if="i === 0 && typeOf(player) !== 'regular'" src="/icons/ui/ironman.png" alt="" width="13" height="13" />{{ tag }}</span>
    <span v-if="detail.text" class="lb-note"><img v-if="detail.skill" :src="skillIconSrc(detail.skill)" alt="" width="13" height="13" />{{ detail.text }}</span>
  </span>
</template>

<script setup>
import { computed } from 'vue'
import { accountTags, typeOf } from '@/utils/leaderboard'
import { skillIconSrc } from '@/utils/osrsSkills'

// The line under a name on the leaderboards: what kind of account it is, then a note about the figure beside it.
const props = defineProps({
  player: { type: Object, required: true },
  detail: { type: Object, required: true },
})
const tags = computed(() => accountTags(props.player))
</script>
