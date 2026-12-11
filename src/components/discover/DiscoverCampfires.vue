<!-- Today's biggest fires: who is gathered round each, who is leading, and how close it is to growing. -->
<template>
  <section id="campfires" class="dsc-sec" aria-labelledby="dsc-fires-h">
    <div class="dsc-sec-head">
      <h2 id="dsc-fires-h">Campfires</h2>
      <RouterLink class="dsc-more" :to="{ name: 'campfires' }" @click="visit">Visit campfires →</RouterLink>
    </div>
    <p class="dsc-about">Every XP gain contributes to your skill’s fire. Train, and you’re at the fire after your next save.</p>

    <div v-if="!data" class="dsc-camp is-waiting dsc-sk" aria-busy="true" aria-label="Loading today’s fires">
      <div v-for="i in 4" :key="i" class="dsc-fire" />
    </div>
    <p v-else-if="!data.fires?.length" class="dsc-empty">No fires lit yet today. Train and light the first one.</p>
    <div v-else class="dsc-camp">
        <article v-for="f in data.fires.slice(0, 4)" :key="f.skill" class="dsc-fire" :class="`is-${f.stage?.key}`">
          <div class="dsc-hearth">
            <CampFire :size="SIZES[f.stage?.key] || SIZES.ember" :stage="f.stage?.key" />
            <RouterLink v-for="(c, i) in f.faces || []" :key="c.username" class="dsc-camper" :class="[`seat-${i}`, { 'is-leader': i === 0 }]" :to="{ name: 'playerDetail', params: { username: c.username } }" :title="`${c.displayName} +${formatXp(c.gain)}${i === 0 ? ', leading this fire' : ''}`" :aria-label="`${c.displayName}, +${formatXp(c.gain)} ${f.skill} XP`">
              <PlayerAvatar :name="c.username" />
            </RouterLink>
            <span v-if="f.count > (f.faces?.length || 0) && f.faces?.length" class="dsc-more-campers">+{{ f.count - f.faces.length }}</span>
          </div>
          <RouterLink class="dsc-cover dsc-fire-name" :to="{ name: 'campfires', params: { skill: f.skill.toLowerCase() } }" @click="visit">
            <img :src="skillIconSrc(f.skill)" alt="" width="16" height="16" />{{ f.skill }}
          </RouterLink>
          <span class="dsc-fire-xp">+{{ formatXp(f.xp) }} <small>XP today</small></span>
          <template v-if="f.stage?.next">
            <span class="dsc-fire-bar" aria-hidden="true"><i :style="{ width: `${f.stage.pct}%` }" /></span>
            <small>{{ formatXp(f.stage.toGo) }} to a {{ f.stage.next.label.toLowerCase() }}</small>
          </template>
          <small v-else class="dsc-fire-top">A bonfire, as big as they get</small>
          <small v-if="f.faces?.length" class="dsc-fire-lead"><b>{{ f.faces[0].displayName }}</b> leads</small>
        </article>
    </div>
  </section>
</template>

<script setup>
import CampFire from '@/components/campfires/CampFire.vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import { useCampfireGlance } from '@/composables/useCampfireGlance'
import { formatXp, skillIconSrc } from '@/utils/osrsSkills'
import { track } from '@/utils/analytics'

// The bigger the fire, the bigger it is drawn.
const SIZES = { ember: 62, campfire: 76, bonfire: 92 }
const data = useCampfireGlance()
const visit = () => track('campfire_link', { source: 'discover' })
</script>
