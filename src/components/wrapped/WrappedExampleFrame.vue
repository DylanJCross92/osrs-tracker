<template>
  <!-- One slide drawn at the story's own size and shrunk by --s, with made-up figures or a player's own. It is a picture of a slide: nothing in it can be pressed or read out. -->
  <div class="wlx-frame" aria-hidden="true" inert>
    <div class="wr-stage" :class="`is-${slide}`" :style="stageStyle(slide, data.persona?.key, theme)">
      <WrappedBackdrop :slide="slide" :data="data" />
      <header class="wr-head">
        <span class="wr-eyebrow">{{ name }}</span>
        <span v-if="!mine" class="wlx-eg">Example</span>
      </header>
      <div class="wr-slide"><WrappedSlide :slide="slide" :data="data" still /></div>
    </div>
  </div>
</template>

<script setup>
import '@/assets/css/wrapped.css'
import '@/assets/css/wrapped-examples.css'
import WrappedBackdrop from '@/components/wrapped/WrappedBackdrop.vue'
import WrappedSlide from '@/components/wrapped/WrappedSlide.vue'
import { stageStyle } from '@/utils/wrappedLooks'

defineProps({
  slide: { type: String, required: true },
  name: { type: String, required: true },
  data: { type: Object, required: true },
  mine: { type: Boolean, default: false },
  theme: { type: String, default: '' },
})
</script>
