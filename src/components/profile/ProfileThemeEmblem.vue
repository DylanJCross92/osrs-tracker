<template>
  <span class="ph-emblem" :class="{ 'is-mastery': mastery }" :title="locked ? `${theme.how} to unlock ${theme.name}` : theme.earned" role="img" :aria-label="theme.name">
    <img v-if="theme.cape" :src="broken ? theme.cape.icon : theme.cape.render" :class="{ 'is-icon': broken }" alt="" referrerpolicy="no-referrer" @error="broken = true" />
    <svg v-else :viewBox="`0 0 ${EMBLEM.width} ${EMBLEM.height}`" :width="EMBLEM.width * 4" :height="EMBLEM.height * 4" shape-rendering="crispEdges" aria-hidden="true">
      <g v-for="(it, i) in drawn" :key="`${theme.key}-${i}`" :transform="it.transform">
        <g :class="it.motion" :style="it.vars">
          <path v-for="p in it.paths" :key="p.fill" :d="p.d" :style="{ fill: p.fill }" />
        </g>
      </g>
    </svg>
    <template v-if="mastery">
      <i class="ph-rays" aria-hidden="true" />
      <svg class="ph-wreath" viewBox="0 0 88 124" aria-hidden="true">
        <ellipse v-for="(l, i) in LEAVES" :key="i" :cx="l.x" :cy="l.y" rx="6.2" ry="2.5" :transform="`rotate(${l.turn} ${l.x} ${l.y})`" fill="url(#ph-leaf)" />
        <defs><linearGradient id="ph-leaf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0b0" /><stop offset="1" stop-color="#d49a2a" /></linearGradient></defs>
      </svg>
      <i class="ph-spark ph-spark-1" aria-hidden="true" /><i class="ph-spark ph-spark-2" aria-hidden="true" /><i class="ph-spark ph-spark-3" aria-hidden="true" /><i class="ph-spark ph-spark-4" aria-hidden="true" /><i class="ph-spark ph-spark-5" aria-hidden="true" />
      <b class="ph-mastery-tag" aria-hidden="true">200M</b>
    </template>
  </span>
</template>

<script setup>
import '@/assets/css/shared-profile-page-scene+profile-profile-theme-aura+3more.css'
import '@/assets/css/profile-profile-theme-emblem.css'
import '@/assets/css/shared-profile-page-scene+profile-profile-theme-aura+2more.css'
import { computed, ref, watch } from 'vue'
import { EMBLEM, drawItems, emblemItems } from '@/data/themeScenes'

// A wreath of gold leaves up both sides of the cape for 200M XP: leaves along an arc around the cape's middle, fanned out either side of the line.
const LEAVES = [-1, 1].flatMap((side) =>
  Array.from({ length: 7 }, (_, i) => {
    const t = ((18 + i * 16) * Math.PI) / 180 // from straight down, up the side
    const r = 41
    const along = (Math.atan2(-Math.sin(t), side * Math.cos(t)) * 180) / Math.PI
    return { x: +(44 + side * r * Math.sin(t)).toFixed(1), y: +(66 + r * Math.cos(t)).toFixed(1), turn: Math.round(along + (i % 2 ? 24 : -24)) }
  }),
)
// Held up in the header, in a space of its own: the cape of a cape theme, or the fire of a campfire theme.
const props = defineProps({
  theme: { type: Object, required: true },
  // Only being tried on by the owner: it has not been earned.
  locked: { type: Boolean, default: false },
})
const broken = ref(false)
watch(() => props.theme.key, () => (broken.value = false))
// 200M XP in the skill: the cape gets a gold glow, a few sparkles and a small 200M tag.
const mastery = computed(() => props.theme.cape?.tier === 'mastery')
const drawn = computed(() => drawItems(emblemItems(props.theme)))
</script>
