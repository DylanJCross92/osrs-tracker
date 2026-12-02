<template>
  <div class="wr-confetti" aria-hidden="true">
    <i v-for="(p, n) in PIECES" :key="n" :style="{ left: `${p.left}%`, width: `${p.size}px`, height: `${p.size * 1.6}px`, background: p.color, animationDelay: `${p.delay}s`, animationDuration: `${p.dur}s`, '--spin': `${p.spin}deg` }" />
  </div>
</template>

<script setup>
// Gold and green paper falling behind a slide that has something to celebrate. Fixed positions (no randomness), so it looks the same every time and costs nothing to render.
const COLORS = ['#f5d176', '#d9af52', '#6fd16f', '#fff3c4', '#e9b949']
const PIECES = Array.from({ length: 26 }, (_, i) => ({
  left: (i * 37 + 11) % 100,
  size: 5 + ((i * 7) % 6),
  color: COLORS[i % COLORS.length],
  delay: ((i * 13) % 20) / 10,
  dur: 3.4 + ((i * 5) % 18) / 10,
  spin: 360 + ((i * 53) % 360),
}))
</script>
