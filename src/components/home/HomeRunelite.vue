<template>
  <section v-if="!page.live" class="home-section hrl" aria-label="The RuneLite plugin">
    <div class="hrl-copy">
      <p class="hrl-eyebrow">{{ page.badge }}</p>
      <h2 class="hrl-h">TickGains for RuneLite</h2>
      <p class="hrl-lead">Your quests, farm timers and stats, kept up to date from the game itself.</p>
      <ul class="hrl-list">
        <li v-for="f in page.features" :key="f.key">{{ f.soon }}</li>
      </ul>
      <RouterLink class="hrl-more" :to="{ name: 'runelitePlugin' }" @click="track('home_runelite_cta')">See what it will do <span aria-hidden="true">→</span></RouterLink>
    </div>
    <div class="hrl-art" aria-hidden="true">
      <img v-for="src in CAPES" :key="src" :src="src" alt="" loading="lazy" />
    </div>
  </section>
</template>

<script setup>
import { RUNELITE_PLUGIN as page } from '@/data/runelitePlugin'
import { gameImage } from '@/utils/gameImage'
import { track } from '@/utils/analytics'

const CAPES = [gameImage('render', 'Quest_point_cape_detail.png'), gameImage('render', 'Achievement_diary_cape_detail.png')]
</script>
