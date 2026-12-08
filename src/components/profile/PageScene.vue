<template>
  <Teleport to="body">
    <!-- Room under the footer, so that at the very bottom of the page nothing is written over the scene. -->
    <div ref="room" class="pp-room" aria-hidden="true" />
    <div class="pp-scene" :style="{ '--reveal': reveal }" aria-hidden="true"><ProfileThemeScene :theme="theme" page /></div>
  </Teleport>
</template>

<script setup>
import '@/assets/css/shared-profile-page-scene+profile-profile-theme-aura+3more.css'
import '@/assets/css/profile-page-scene.css'
import '@/assets/css/profile-page-scene+profile-profile-theme-scene.css'
import '@/assets/css/shared-profile-page-scene+profile-profile-theme-aura+2more.css'
import { onBeforeUnmount, onMounted, ref } from 'vue'
import ProfileThemeScene from './ProfileThemeScene.vue'

// The scene of the theme a profile wears, fixed along the bottom of the window. It stays faint behind the page, and comes fully into view as
// the bottom of the page is reached.
defineProps({ theme: { type: Object, required: true } })

const room = ref(null)
// 0 while the page is over it, 1 at the very bottom.
const reveal = ref(0)
let frame = 0
let observer = null

function measure() {
  frame = 0
  const height = room.value?.offsetHeight
  if (!height) return
  const below = document.documentElement.scrollHeight - window.innerHeight - window.scrollY
  const near = Math.min(1, Math.max(0, 1 - below / height))
  // Slowly at first, while the footer is still over most of it.
  reveal.value = Math.round(near * near * 1000) / 1000
}
function look() {
  frame ||= requestAnimationFrame(measure)
}

onMounted(() => {
  window.addEventListener('scroll', look, { passive: true })
  window.addEventListener('resize', look)
  // The page grows as its parts arrive, without anyone scrolling.
  if (typeof ResizeObserver === 'function') {
    observer = new ResizeObserver(look)
    observer.observe(document.body)
  }
  look()
})
onBeforeUnmount(() => {
  window.removeEventListener('scroll', look)
  window.removeEventListener('resize', look)
  observer?.disconnect()
  cancelAnimationFrame(frame)
})
</script>
