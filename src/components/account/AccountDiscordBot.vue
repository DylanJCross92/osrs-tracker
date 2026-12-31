<template>
  <div class="adb">
    <header class="adb-head">
      <h2>TickGains for Discord</h2>
      <p>Check gains, plans, your year in review and Grand Exchange prices with a slash command, in any server or DM. It is free, only answers commands and cannot read your messages.</p>
      <div class="adb-actions">
        <a class="btn btn-primary" :href="DISCORD_BOT_URL" target="_blank" rel="noopener" @click="added">Add to Discord</a>
        <small>Pick a server, or <b>Add to my apps</b> to use it everywhere, even in DMs.</small>
      </div>
    </header>

    <section class="adb-part" aria-labelledby="adb-setup-h">
      <h3 id="adb-setup-h">Set it up in a minute</h3>
      <ol class="adb-steps">
        <li><span class="adb-num" aria-hidden="true">1</span><div><b>Add the bot</b><p>Press Add to Discord above and choose where. It only needs permission to add commands.</p></div></li>
        <li>
          <span class="adb-num" aria-hidden="true">2</span>
          <div>
            <b>Tell it who you are</b>
            <p>In Discord, type <code>/me set</code> and put <b v-if="ownName" class="adb-name">{{ ownName }}</b><template v-else>your player name</template> in the player box. Do it once, and every command works without typing your name.</p>
            <div v-if="ownName" class="adb-code"><code>{{ ownName }}</code><CopyButton class="btn btn-ghost" :action="copyName">Copy name</CopyButton></div>
          </div>
        </li>
        <li><span class="adb-num" aria-hidden="true">3</span><div><b>Try it</b><p>Type <code>/gains</code> for your week, or <code>/wrapped</code> for your year.</p></div></li>
      </ol>
    </section>

    <section class="adb-part" aria-labelledby="adb-cmds-h">
      <h3 id="adb-cmds-h">What it can do</h3>
      <dl class="adb-cmds">
        <div v-for="c in COMMANDS" :key="c.name"><dt><code>{{ c.name }}</code></dt><dd>{{ c.text }}</dd></div>
      </dl>
    </section>

    <p class="adb-fine">
      <code>/me set</code> saves your Discord user id next to the player name you give it, so the other commands know who you are. <code>/me clear</code> removes it.
      Nothing else about you is kept. Questions or ideas? Ask in the <a :href="DISCORD_URL" target="_blank" rel="noopener">community Discord</a>.
    </p>
  </div>
</template>

<script setup>
import '@/assets/css/account-discord.css'
import CopyButton from '@/components/CopyButton.vue'
import { useAuth } from '@/composables/useAuth'
import { DISCORD_BOT_URL, DISCORD_URL } from '@/config'
import { track } from '@/utils/analytics'

// The commands the bot has (server/src/utils/discordBot.js), in the words a person would look for.
const COMMANDS = [
  { name: '/gains', text: 'XP gained today, this week or in 30 days, with the top skills and a picture to share.' },
  { name: '/stats', text: 'Levels, total XP and rank for any player.' },
  { name: '/plan', text: 'The plans and goals a player shows from the Account Planner, with progress and the XP left.' },
  { name: '/wrapped', text: 'Your year in review: playstyle, best day, longest streak and the 99s you earned.' },
  { name: '/resolutions', text: 'Your New Year resolutions: the goals you saved on the site as a short list, or a link to set them up.' },
  { name: '/quest', text: 'What a quest needs: skill levels (checked against your own), quests to finish first, other requirements and rewards.' },
  { name: '/price', text: 'Live Grand Exchange prices and how they moved, with item names suggested as you type.' },
  { name: '/xp', text: 'The XP to any level and how long it takes at your own recent pace.' },
  { name: '/compare', text: 'Two players side by side.' },
  { name: '/invite', text: 'A message with your invite link to post in a channel. Friends who join from it and claim their profile follow you back.' },
  { name: '/me', text: 'Link or forget your player name (set, show, clear).' },
]

// Your claimed player when you have one, else the name saved as yours in this browser.
const { ownName } = useAuth()

async function copyName() {
  try {
    await navigator.clipboard.writeText(ownName.value)
    return true
  } catch {
    return false
  }
}
const added = () => track('discord_bot_add', { place: 'account' })
</script>
