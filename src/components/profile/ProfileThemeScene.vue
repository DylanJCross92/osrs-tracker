<template>
  <div class="tb" :class="[`tb-${theme.scene.toLowerCase()}`, { 'tb-compact': compact, 'tb-page': page }]" :style="paint" role="img" :aria-label="`${theme.name} scene`">
    <div class="tb-glow" />
    <svg class="tb-scene" :viewBox="`0 0 ${SCENE.width} ${SCENE.height}`" :width="SCENE.width * 4" :height="SCENE.height * 4" shape-rendering="crispEdges">
      <g v-for="(it, i) in drawn" :key="`${theme.key}-${i}`" :transform="it.transform" :opacity="it.opacity">
        <g :class="it.motion" :style="it.vars">
          <path v-for="p in it.paths" :key="p.fill" :d="p.d" :style="{ fill: p.fill }" />
        </g>
      </g>
    </svg>
    <img v-if="theme.cape && !page && !noRender" class="tb-cape" :class="{ 'is-mastery': theme.cape.tier === 'mastery' }" :src="theme.cape.render" alt="" referrerpolicy="no-referrer" @error="noRender = true" />
  </div>
</template>

<script setup>
import '@/assets/css/shared-profile-page-scene+profile-profile-theme-aura+3more.css'
import '@/assets/css/profile-page-scene+profile-profile-theme-scene.css'
import '@/assets/css/shared-profile-page-scene+profile-profile-theme-aura+2more.css'
import { computed, ref, watch } from 'vue'
import { SCENE, drawItems, sceneItems } from '@/data/themeScenes'

// The scene of an earned theme: for a skill, someone training it in its cape, with the cape itself held up beside them.
const props = defineProps({
  theme: { type: Object, required: true },
  // The small one inside the theme picker.
  compact: { type: Boolean, default: false },
  // The faint one along the bottom of the window. The cape is in the header there, so it is not repeated.
  page: { type: Boolean, default: false },
})

const noRender = ref(false)
watch(() => props.theme.key, () => (noRender.value = false))

const paint = computed(() => ({
  '--cape': props.theme.cape?.cloth || 'var(--gold)',
  '--cape-dark': 'color-mix(in srgb, var(--cape) 68%, #000)',
  '--cape-trim': props.theme.cape?.trim || 'var(--gold-bright)',
}))
const drawn = computed(() => drawItems(sceneItems(props.theme)))
</script>
