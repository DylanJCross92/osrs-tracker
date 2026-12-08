<template>
  <span class="ph-aura" :class="`is-${kind}`" :style="paint" aria-hidden="true">
    <span class="ph-aura-frame" />
    <svg class="ph-aura-art" :viewBox="`0 0 ${AURA.size} ${AURA.size}`" shape-rendering="crispEdges">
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
import '@/assets/css/profile-profile-theme-aura.css'
import '@/assets/css/shared-profile-page-scene+profile-profile-theme-aura+2more.css'
import { computed } from 'vue'
import { AURA, auraItems } from '@/data/themeAuras'
import { drawItems } from '@/data/themeScenes'

// A theme's mark on the profile picture: a frame in its colours and something of its own moving around it.
// It sits over the picture's margins and takes no room. Put it inside the positioned wrapper of the picture.
const props = defineProps({
  theme: { type: Object, required: true },
})

const kind = computed(() => (props.theme.group === '200m' ? 'rare' : props.theme.group === '99' ? 'cape' : props.theme.group))
const paint = computed(() => {
  const cape = props.theme.cape
  return {
    '--cape': cape?.cloth || 'var(--gold)',
    '--cape-dark': 'color-mix(in srgb, var(--cape) 68%, #000)',
    '--cape-trim': cape?.trim || 'var(--gold-bright)',
    '--frame': cape?.cloth || 'var(--gold)',
    '--frame-edge': cape?.trim || 'var(--gold-bright)',
  }
})
const drawn = computed(() => drawItems(auraItems(props.theme)))
</script>
