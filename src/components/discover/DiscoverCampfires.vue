<template>
  <section id="campfires" class="dsc-sec" aria-labelledby="dsc-fires-h">
    <div class="dsc-sec-head">
      <h2 id="dsc-fires-h">Campfires</h2>
      <RouterLink class="dsc-more" :to="{ name: 'campfires' }" @click="visit">Visit campfires →</RouterLink>
    </div>
    <p class="dsc-about"><b>Train alongside the community. Every XP gain contributes to your skill’s fire.</b> Tracked accounts join on their own: train, and you’re at the fire after your next save.</p>

    <div v-if="!data" class="dsc-fires dsc-sk" aria-busy="true" aria-label="Loading today’s fires">
      <div v-for="i in 4" :key="i" class="dsc-fire" />
    </div>
    <p v-else-if="!data.fires?.length" class="dsc-empty">No fires lit yet today. Train and light the first one.</p>
    <template v-else>
      <div class="dsc-fires">
        <RouterLink v-for="f in data.fires.slice(0, 4)" :key="f.skill" class="dsc-fire" :to="{ name: 'campfires', params: { skill: f.skill.toLowerCase() } }" @click="visit">
          <CampFire :size="34" :stage="f.stage?.key" />
          <span><b>{{ f.skill }}</b><span class="dsc-up">+{{ formatXp(f.xp) }}</span></span>
        </RouterLink>
      </div>
      <p class="dsc-note">
        {{ data.players.toLocaleString('en-US') }} {{ data.players === 1 ? 'player' : 'players' }} at today’s fires<template v-if="keepers.length"> · yesterday’s keepers:
          <template v-for="(k, i) in keepers" :key="k.skill"><template v-if="i"> · </template><RouterLink :to="{ name: 'playerDetail', params: { username: k.keeper.username } }">{{ k.keeper.displayName }}</RouterLink> {{ k.skill }}</template>
        </template>
      </p>
    </template>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import CampFire from '@/components/campfires/CampFire.vue'
import { useCampfireGlance } from '@/composables/useCampfireGlance'
import { formatXp } from '@/utils/osrsSkills'
import { track } from '@/utils/analytics'

const data = useCampfireGlance()
const keepers = computed(() => (data.value?.yesterday?.fires || []).filter((f) => f.keeper).slice(0, 3))
const visit = () => track('campfire_link', { source: 'discover' })
</script>
