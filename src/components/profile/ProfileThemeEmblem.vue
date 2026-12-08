<template>
  <span class="ph-emblem" :title="locked ? `${theme.how} to unlock ${theme.name}` : theme.earned" role="img" :aria-label="theme.name">
    <img v-if="theme.cape" :src="broken ? theme.cape.icon : theme.cape.render" :class="{ 'is-icon': broken }" alt="" referrerpolicy="no-referrer" @error="broken = true" />
    <svg v-else :viewBox="`0 0 ${EMBLEM.width} ${EMBLEM.height}`" :width="EMBLEM.width * 4" :height="EMBLEM.height * 4" shape-rendering="crispEdges" aria-hidden="true">
      <g v-for="(it, i) in drawn" :key="`${theme.key}-${i}`" :transform="it.transform">
        <g :class="it.motion" :style="it.vars">
          <path v-for="p in it.paths" :key="p.fill" :d="p.d" :style="{ fill: p.fill }" />
        </g>
      </g>
    </svg>
  </span>
</template>

<script setup>
import '@/assets/css/shared-profile-page-scene+profile-profile-theme-aura+3more.css'
import '@/assets/css/profile-profile-theme-emblem.css'
import '@/assets/css/shared-profile-page-scene+profile-profile-theme-aura+2more.css'
import { computed, ref, watch } from 'vue'
import { EMBLEM, drawItems, emblemItems } from '@/data/themeScenes'

// Held up in the header, in a space of its own: the cape of a cape theme, or the fire of a campfire theme.
const props = defineProps({
  theme: { type: Object, required: true },
  // Only being tried on by the owner: it has not been earned.
  locked: { type: Boolean, default: false },
})
const broken = ref(false)
watch(() => props.theme.key, () => (broken.value = false))
const drawn = computed(() => drawItems(emblemItems(props.theme)))
</script>
