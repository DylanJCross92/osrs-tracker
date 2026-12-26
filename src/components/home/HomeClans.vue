<template>
  <section class="home-section hwc" aria-label="Clans and competitions">
    <div class="hwc-copy">
      <p class="hwc-eyebrow">Clans &amp; competitions</p>
      <h2 class="hwc-h">Race your clan. Run a bingo.</h2>
      <p class="hwc-lead">Start a clan in a minute, then give it something to play for. Everything is counted from the hiscores, so nobody has to send screenshots.</p>
      <ul class="hwc-list">
        <li v-for="p in points" :key="p.title"><b>{{ p.title }}</b> {{ p.text }}</li>
      </ul>
      <div class="hwc-actions">
        <RouterLink class="btn btn-primary" :to="{ name: 'clans' }" @click="track('home_clans_cta', { target: 'clans' })">Start a clan</RouterLink>
        <RouterLink class="btn btn-ghost" :to="{ name: 'osrsBingo' }" @click="track('home_clans_cta', { target: 'bingo' })">Make a bingo board</RouterLink>
      </div>
    </div>

    <!-- A small example board: two teams, a free centre, and what is done so far. Pictures only; the real board has the words. -->
    <figure class="hwc-fig">
      <div class="hwc-board" role="img" :aria-label="`Example bingo board: ${gold} tiles for the Gold team and ${blue} for the Blue team`">
        <span v-for="(t, i) in tiles" :key="i" class="hwc-tile" :class="{ done: t.team !== null, free: t.free }" :style="t.team !== null ? { '--team': TEAM_COLOURS[t.team] } : null">
          <img v-if="t.icon" :src="t.icon" alt="" width="26" height="26" loading="lazy" />
          <svg v-else viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M12 3l2.6 5.6 6.1.7-4.5 4.2 1.2 6L12 16.5 6.6 19.5l1.2-6L3.3 9.3l6.1-.7z" /></svg>
        </span>
      </div>
      <figcaption class="hwc-legend">
        <span><i class="hwc-dot" :style="{ background: TEAM_COLOURS[0] }" />Gold team <b>{{ gold }}</b></span>
        <span><i class="hwc-dot" :style="{ background: TEAM_COLOURS[1] }" />Blue team <b>{{ blue }}</b></span>
        <small>Example board</small>
      </figcaption>
      <RouterLink v-if="running" class="hwc-live" :to="{ name: 'competition', params: { id: running.id } }" @click="track('home_competition')">
        <span class="disc-live-dot" /> Running now: <b>{{ running.title }}</b> <small>{{ running.clan.name }} · {{ running.entrants }} {{ running.entrants === 1 ? 'player' : 'players' }}</small>
      </RouterLink>
    </figure>
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { TEAM_COLOURS } from '@/utils/bingoBoard'
import { iconForName } from '@/utils/competitionMetric'
import { track } from '@/utils/analytics'

// The competitions running now, from the home request; the first one is mentioned under the board.
const props = defineProps({ competitions: { type: Array, default: () => [] } })
const running = computed(() => props.competitions.find((c) => c.status === 'running') || props.competitions[0] || null)

const points = [
  { title: 'Races on any skill, boss or clue.', text: 'A live leaderboard while it runs and a result when it ends.' },
  { title: 'Bingo for teams or solo.', text: 'Tiles tick themselves off from boss kills, XP and levels.' },
  { title: 'A breakdown by team.', text: 'See who is carrying and who needs a nudge.' },
  { title: 'Bring your clan from Wise Old Man', text: 'in one go, with the history it already has.' },
  { title: 'Posts to your Discord', text: 'when something starts, a tile is done or a winner is crowned.' },
]

// 5x5, rows of names from the hiscores (their pictures are the real ones). 0 is the Gold team, 1 the Blue team, null not done yet.
const LAYOUT = [
  ['Zulrah', 0], ['Mining', 1], ['Slayer', 0], ['Clue Scrolls (hard)', null], ['Vorkath', 1],
  ['Fishing', 0], ['Barrows Chests', null], ['Agility', 1], ['Tempoross', 0], ['Cooking', null],
  ['Wintertodt', 1], ['Prayer', null], null, ['Farming', 0], ['Giant Mole', null],
  ['Runecraft', null], ['Kraken', 0], ['Woodcutting', null], ['Hunter', 1], ['Thieving', null],
  ['Corporeal Beast', null], ['Smithing', 1], ['Construction', null], ['Crafting', 0], ['Herblore', null],
]
const tiles = LAYOUT.map((t) => (t ? { icon: iconForName(t[0]), team: t[1] } : { icon: '', team: null, free: true }))
const gold = LAYOUT.filter((t) => t && t[1] === 0).length
const blue = LAYOUT.filter((t) => t && t[1] === 1).length
</script>
