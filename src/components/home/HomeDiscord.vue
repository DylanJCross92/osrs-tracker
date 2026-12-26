<template>
  <section class="home-section hwd" aria-label="The Discord bot">
    <figure class="hwd-fig">
      <!-- An example of a reply, drawn here: the name is a placeholder. -->
      <div class="hwd-chat" role="img" aria-label="Example: the gains command replies with the player's XP for the last 7 days">
        <p class="hwd-cmd"><span class="hwd-who">You</span> used <b>/gains</b> <span class="hwd-arg">player: yourname</span></p>
        <div class="hwd-embed">
          <p class="hwd-bot"><i aria-hidden="true">T</i> TickGains <em>BOT</em></p>
          <p class="hwd-title">yourname · last 7 days</p>
          <p class="hwd-big stat-gain">+1.24M XP</p>
          <ul class="hwd-rows">
            <li v-for="r in rows" :key="r.skill">
              <img :src="skillIconSrc(r.skill)" alt="" width="18" height="18" loading="lazy" />
              <span>{{ r.skill }}</span>
              <b class="stat-gain">+{{ r.xp }}</b>
            </li>
          </ul>
        </div>
      </div>
      <figcaption class="hwd-note">Example reply</figcaption>
    </figure>

    <div class="hwd-copy">
      <p class="hwd-eyebrow">Discord bot</p>
      <h2 class="hwd-h">Your stats, right in Discord.</h2>
      <p class="hwd-lead">Add the free bot to your server or use it in DMs. It never reads your messages, and you need no account.</p>
      <ul class="hwd-cmds" aria-label="Commands">
        <li v-for="c in commands" :key="c.name"><code>/{{ c.name }}</code><span>{{ c.text }}</span></li>
      </ul>
      <div class="hwd-actions">
        <a class="btn btn-primary" :href="DISCORD_BOT_URL" target="_blank" rel="noopener" @click="track('home_discord_cta')">Add to Discord</a>
        <RouterLink class="hwd-more" :to="{ name: 'releaseNotes' }">See what is new <span aria-hidden="true">→</span></RouterLink>
      </div>
    </div>
  </section>
</template>

<script setup>
import { skillIconSrc } from '@/utils/osrsSkills'
import { DISCORD_BOT_URL } from '@/config'
import { track } from '@/utils/analytics'

const rows = [
  { skill: 'Mining', xp: '420K' },
  { skill: 'Slayer', xp: '310K' },
  { skill: 'Farming', xp: '190K' },
]
const commands = [
  { name: 'gains', text: 'XP gained over any period' },
  { name: 'stats', text: 'levels, ranks and records' },
  { name: 'plan', text: 'your plan and what is next' },
  { name: 'wrapped', text: 'your year in review' },
  { name: 'quest', text: 'what a quest needs' },
  { name: 'price', text: 'live GE prices' },
  { name: 'xp', text: 'when you will hit a level' },
  { name: 'compare', text: 'players head to head' },
  { name: 'clan', text: 'your clan, races and bingo' },
]
</script>
