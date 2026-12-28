<template>
  <div class="cwy cwx" aria-label="An example Clan Wrapped, with made-up numbers">
    <header class="cwx-head">
      <span class="cwx-tag">Example</span>
      <b>{{ c.name }}</b>
      <span>Clan Wrapped {{ c.year }}</span>
    </header>

    <section class="cwx-hero">
      <div class="cwy-big">
        <span class="cwy-kicker">{{ c.name }} gained</span>
        <b class="cwy-num">{{ big }}</b>
        <span class="cwy-unit">XP together in {{ c.year }}</span>
        <p class="cwy-equiv">{{ maxedLine(c.totalXp) }}</p>
        <dl class="cwy-facts">
          <div v-for="f in c.facts" :key="f.label"><dd>{{ f.n }}<small v-if="f.of"> of {{ f.of }}</small></dd><dt>{{ f.label }}</dt></div>
        </dl>
      </div>
      <ol class="cwy-podium cwx-podium" aria-label="The top three">
        <li v-for="g in order" :key="g.place" :class="`p${g.place}`">
          <span class="cwy-medal">{{ g.place }}</span>
          <span class="cwy-face big"><b class="cwx-initial" :style="{ '--h': g.hue }">{{ g.name[0] }}</b></span>
          <span class="cwy-name">{{ g.name }}</span>
          <b class="cwy-val">{{ g.xp }}</b>
          <span class="cwy-chip"><img :src="skillIconSrc(g.skill)" alt="" width="16" height="16" />{{ g.skill }}</span>
          <i class="cwy-step" aria-hidden="true" />
        </li>
      </ol>
    </section>

    <section class="cwx-sec">
      <h3 class="sec-title">The awards</h3>
      <ul class="cwy-awards">
        <li v-for="a in c.awards" :key="a.title" class="cwy-award">
          <span class="cwy-award-ico"><ClanWrappedIcon :name="a.icon" /></span>
          <span class="cwy-award-main">
            <b>{{ a.title }}</b>
            <span class="cwy-award-blurb">{{ a.blurb }}</span>
            <span class="cwy-award-who"><span class="cwy-face"><b class="cwx-initial" :style="{ '--h': a.hue }">{{ a.who[0] }}</b></span><span class="cwy-name">{{ a.who }}</span></span>
            <span class="cwy-award-val">{{ a.value }}</span>
          </span>
        </li>
      </ul>
    </section>

    <section class="cwx-sec">
      <h3 class="sec-title">Clan achievements</h3>
      <p class="cwy-tally"><b>{{ c.tiers.won }}</b> of {{ c.tiers.all }} tiers unlocked<span class="cwy-tally-bar" aria-hidden="true"><i :style="{ width: `${Math.round((c.tiers.won / c.tiers.all) * 100)}%` }" /></span></p>
      <ul class="cwy-ach">
        <li v-for="a in c.achievements" :key="a.title" class="cwy-ach-item" :class="{ locked: !a.level, maxed: a.level === 5 }">
          <span class="cwy-ach-ico"><ClanWrappedIcon :name="a.icon" /></span>
          <span class="cwy-ach-main">
            <b>{{ a.title }}</b>
            <span class="cwy-ach-tier">{{ a.tier ? `${a.tier} · ` : '' }}{{ a.line }}</span>
            <span class="cwy-pips"><i v-for="n in 5" :key="n" :class="{ on: n <= a.level }" /></span>
            <span class="cwy-ach-next">{{ a.next }}</span>
          </span>
        </li>
      </ul>
    </section>

    <section class="cwx-sec">
      <h3 class="sec-title">The year at a glance</h3>
      <ClanWrappedYear :year="c.year" :calendar="c.calendar" :months="c.months" :weekdays="c.weekdays" />
    </section>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import ClanWrappedIcon from '@/components/clans/ClanWrappedIcon.vue'
import ClanWrappedYear from '@/components/clans/ClanWrappedYear.vue'
import { EXAMPLE_CLAN } from '@/data/clanWrappedExample'
import { formatXp, skillIconSrc } from '@/utils/osrsSkills'
import { maxedLine } from '@/utils/clanWrappedText'
import '@/assets/css/clan.css'
import '@/assets/css/clan-wrapped.css'

// A sample clan's Wrapped with made-up numbers, drawn with the same pieces as a real one, so a visitor sees what their clan would get.
const c = EXAMPLE_CLAN
const big = formatXp(c.totalXp)
// Silver on the left, gold in the middle, bronze on the right.
const order = computed(() => [c.podium[1], c.podium[0], c.podium[2]])
</script>
