<template>
  <section v-if="purpose" class="ppu" :class="{ 'is-money': purpose.money }" aria-labelledby="ppu-h">
    <span class="ppu-kicker">{{ purpose.kicker }}</span>
    <h2 id="ppu-h" class="ppu-head">{{ purpose.headline }}</h2>
    <div v-if="purpose.reaches != null" class="ppu-aim" role="img" :aria-label="`${Math.floor(purpose.reaches * 100)}% of the aim`"><i :style="{ width: purpose.reaches * 100 + '%' }" /></div>
    <p v-if="purpose.sub" class="ppu-sub">{{ purpose.sub }}</p>
    <ul class="ppu-rows" aria-label="What each skill does for the plan">
      <li v-for="r in purpose.rows" :key="r.skill" class="ppu-row">
        <img :src="skillIconSrc(r.skill)" alt="" width="28" height="28" />
        <span class="ppu-main">
          <b>{{ r.skill }} <span class="ppu-lv">{{ r.levels }}</span></b>
          <small>{{ r.method || 'Best method at each level' }}</small>
        </span>
        <span class="ppu-fig">
          <template v-if="r.gpText">
            <b :class="r.cost ? 'planner-cost' : 'planner-gain'">{{ r.gpText }}</b>
            <small>{{ r.rateText }}</small>
          </template>
          <template v-else>
            <b>{{ r.timeText }}</b>
          </template>
        </span>
      </li>
    </ul>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { skillIconSrc } from '@/utils/osrsSkills'
import { planPurpose } from '@/utils/planPurpose'

const props = defineProps({
  profile: { type: Object, required: true },
  plans: { type: Array, required: true },
  timeline: { type: Object, required: true },
})
const purpose = computed(() => planPurpose(props))
</script>
