<template>
  <!-- On a profile: the fires this player kept yesterday, theirs until the day now going ends -->
  <RouterLink v-if="fires.length" class="cf-keeper-mark" :to="{ name: 'campfires', params: { skill: fires[0].skill.toLowerCase() } }" :title="hint">
    <CampFire :size="22" />
    <img v-if="fires.length === 1" :src="skillIconSrc(fires[0].skill)" alt="" width="18" height="18" />
    <b>{{ fires.length === 1 ? `${fires[0].skill} Firekeeper` : `Firekeeper of ${fires.length} fires` }}</b>
  </RouterLink>
</template>

<script setup>
import { computed, ref, watch } from 'vue'
import CampFire from '@/components/campfires/CampFire.vue'
import { campfiresApi } from '@/api/campfires'
import { formatXp, skillIconSrc } from '@/utils/osrsSkills'

const props = defineProps({ username: { type: String, required: true } })
const fires = ref([])
const hint = computed(() => `Put the most XP on ${fires.value.map((f) => `the ${f.skill} fire (+${formatXp(f.gain)})`).join(', ')} yesterday. Theirs until 6 AM Eastern.`)

watch(
  () => props.username,
  async (name) => {
    fires.value = []
    try {
      const res = await campfiresApi.kept(name)
      if (name === props.username) fires.value = res?.fires || []
    } catch {
      /* the profile reads fine without the mark */
    }
  },
  { immediate: true },
)
</script>
