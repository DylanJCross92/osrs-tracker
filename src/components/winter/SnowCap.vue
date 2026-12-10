<template>
  <!-- A little snow resting along the top of a picture, drawn inside its own SVG (100 units square). -->
  <g class="snowcap" shape-rendering="geometricPrecision">
    <path :d="SHAPE" transform="translate(0 3)" fill="#9fb8d8" opacity="0.75" />
    <path :d="SHAPE" fill="#f2f7fd" />
  </g>
</template>

<script setup>
// A rounded drift, deeper in two places where it is slipping off.
const SHAPE = 'M0 0H100V23C94 32 89 28 86 21C80 12 72 16 66 21C58 28 52 23 47 18C42 15 38 19 36 28C33 39 25 38 23 26C21 17 14 16 9 21C5 25 2 25 0 22Z'
</script>
