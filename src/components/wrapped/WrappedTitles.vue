<template>
  <ul class="wlt">
    <li v-for="p in TITLES" :key="p.key" :class="`is-${p.key}`">
      <!-- Each title's emblem draws the habit that earns it; the words carry the meaning, so the art is hidden from screen readers -->
      <div class="wlt-art" aria-hidden="true">
        <img v-if="p.key === 'completionist'" class="wlt-max" :src="capeImage('Max', { detail: true })" alt="" loading="lazy" @error="hide" />

        <span v-else-if="p.key === 'maxer'" class="wlt-capes">
          <img v-for="skill in ['Attack', 'Strength', 'Fishing']" :key="skill" :src="capeImage(skill, { detail: true })" alt="" loading="lazy" @error="hide" />
        </span>

        <span v-else-if="p.key === 'marathoner'" class="wlt-days is-run"><i v-for="n in 30" :key="n" :style="{ '--i': n }" /></span>

        <span v-else-if="p.key === 'grinder'" class="wlt-days is-cal"><i v-for="n in 28" :key="n" :class="{ off: DAYS_OFF.includes(n) }" :style="{ '--i': n }" /></span>

        <span v-else-if="p.key === 'specialist'" class="wlt-donut"><img :src="skillIconSrc('Mining')" alt="" width="30" height="30" /></span>

        <span v-else-if="p.key === 'sprinter'" class="wlt-bars is-spike"><i v-for="(h, n) in SPIKE" :key="n" :class="{ peak: h === 100 }" :style="{ height: `${h}%`, '--i': n }" /></span>

        <span v-else-if="p.key === 'allrounder'" class="wlt-ring"><img v-for="(skill, n) in AROUND" :key="skill" :src="skillIconSrc(skill)" alt="" width="20" height="20" :style="{ '--i': n }" /></span>

        <span v-else class="wlt-bars is-climb"><i v-for="(h, n) in CLIMB" :key="n" :class="{ peak: h === 100 }" :style="{ height: `${h}%`, '--i': n }" /></span>
      </div>
      <b>{{ p.title }}</b>
      <span class="wlt-line">{{ p.line }}</span>
    </li>
  </ul>
</template>

<script setup>
import '@/assets/css/wrapped-titles.css'
import { capeImage } from '@/utils/capeImage'
import { skillIconSrc } from '@/utils/osrsSkills'

// The titles a year can earn, rarest rule first, as server/src/utils/wrapped.js hands them out.
const TITLES = [
  { key: 'completionist', title: 'The Completionist', line: 'Every skill at 99.' },
  { key: 'maxer', title: 'The Maxer', line: 'Three or more new 99s.' },
  { key: 'marathoner', title: 'The Marathoner', line: '30 days in a row.' },
  { key: 'grinder', title: 'The Grinder', line: 'Trained almost every day.' },
  { key: 'specialist', title: 'The Specialist', line: 'One skill took the year.' },
  { key: 'sprinter', title: 'The Sprinter', line: 'One huge day.' },
  { key: 'allrounder', title: 'The All-Rounder', line: 'Ten or more skills, evenly.' },
  { key: 'adventurer', title: 'The Adventurer', line: 'Every level counts.' },
]
const DAYS_OFF = [6, 17, 23]
const SPIKE = [14, 22, 12, 18, 100, 16, 24, 14, 20]
const CLIMB = [18, 28, 36, 48, 58, 70, 84, 100]
const AROUND = ['Attack', 'Mining', 'Cooking', 'Agility', 'Fishing', 'Magic', 'Woodcutting', 'Slayer', 'Farming', 'Smithing']
// A cape picture that does not arrive leaves no broken-image mark behind.
const hide = (e) => (e.target.style.visibility = 'hidden')
</script>
