<template>
  <article class="rlp">
    <header class="rlp-head">
      <div class="rlp-head-text">
        <div class="rlp-eyebrow">
          <p class="rlp-badge"><i aria-hidden="true" />{{ page.badge }}</p>
          <span class="rlp-status">{{ page.status }}</span>
        </div>
        <h1>{{ headStart }} <span>{{ headEnd }}</span></h1>
        <p class="rlp-lead">{{ page.hook }}</p>
        <div class="rlp-cta">
          <button class="btn btn-primary" type="button" @click="jump('rlp-do', 'top')">What it will do <span aria-hidden="true">↓</span></button>
          <a class="rlp-link" href="#rlp-notify" @click.prevent="jump('rlp-notify', 'top_notify')">Tell me when it is out</a>
        </div>
        <ul class="rlp-ticks" aria-label="Good to know">
          <li v-for="t in page.ticks" :key="t">{{ t }}</li>
        </ul>
      </div>

      <!-- The plugin's job in one picture: what happens in the game, and what shows up on TickGains. Only an example, so it is hidden from screen readers. -->
      <figure class="rlp-flow" aria-hidden="true">
        <div class="rlp-flow-head">
          <p class="rlp-flow-label">In the game</p>
          <span class="rlp-flow-chip">RuneLite</span>
          <p class="rlp-flow-label is-gold">On TickGains</p>
        </div>
        <ul class="rlp-flow-rows">
          <li v-for="(r, i) in FLOW" :key="r.game" :style="{ '--i': i }">
            <div class="rlp-flow-in">
              <img v-if="r.cape" :src="CAPES[0]" alt="" />
              <i v-else class="rlp-flow-glyph">{{ r.glyph }}</i>
              <span><b>{{ r.game }}</b><small>{{ r.gameSub }}</small></span>
            </div>
            <i class="rlp-flow-link" />
            <div class="rlp-flow-out">
              <em>✓</em>
              <span><b>{{ r.site }}</b><small>{{ r.siteSub }}</small></span>
            </div>
          </li>
        </ul>
      </figure>
    </header>

    <section id="rlp-do" class="rlp-shows" aria-labelledby="rlp-do-h">
      <header class="rlp-intro">
        <h2 id="rlp-do-h">What it will do</h2>
        <p class="rlp-intro-lead">{{ page.featuresLead }}</p>
      </header>
      <div v-for="(f, i) in page.features" :key="f.key" class="rlp-show" :class="{ 'is-flip': i % 2 === 1 }">
        <div class="rlp-show-text">
          <span class="rlp-n" aria-hidden="true">{{ i + 1 }}</span>
          <h3>{{ f.title }}</h3>
          <p>{{ f.text }}</p>
        </div>

        <!-- A drawn example of each, in the style of the site. -->
        <div v-if="f.key === 'quests'" class="rlp-vis" role="img" aria-label="Example: a quest ticking itself off in the quest tracker">
          <div class="rlp-vis-head">
            <img :src="CAPES[0]" alt="" />
            <div><b>Quest tracker</b><span>187 of 213 quests</span></div>
            <em class="rlp-live"><i aria-hidden="true" />Synced 12s ago</em>
          </div>
          <div class="rlp-bar"><i style="width: 88%" /></div>
          <ul class="rlp-rows">
            <li v-for="q in QUESTS" :key="q.name" :class="{ 'is-new': q.fresh }">
              <span class="rlp-tick" :class="{ 'is-off': !q.done }">{{ q.done ? '✓' : '' }}</span>
              <span class="rlp-row-name">{{ q.name }}</span>
              <small v-if="q.fresh">Just now</small>
            </li>
          </ul>
          <div class="rlp-vis-foot"><img :src="CAPES[1]" alt="" /><span>Ardougne Hard diary <b>ticked</b></span></div>
        </div>

        <div v-else-if="f.key === 'timers'" class="rlp-vis" role="img" aria-label="Example: farm and bird house timers that started by themselves">
          <div class="rlp-vis-head">
            <div><b>Timers</b><span>On every device you are signed in on</span></div>
            <em class="rlp-live"><i aria-hidden="true" />Started by RuneLite</em>
          </div>
          <ul class="rlp-timers">
            <li v-for="t in TIMERS" :key="t.name">
              <img :src="skillIconSrc(t.skill)" alt="" width="26" height="26" />
              <div>
                <p><b>{{ t.name }}</b><span>{{ t.left }}</span></p>
                <div class="rlp-bar is-thin"><i :style="{ width: t.pct + '%' }" /></div>
              </div>
            </li>
          </ul>
        </div>

        <div v-else-if="f.key === 'stats'" class="rlp-vis" role="img" aria-label="Example: gains appearing the moment a player logs out">
          <div class="rlp-vis-head">
            <div><b>yourname</b><span>Updated just now</span></div>
            <em class="rlp-live"><i aria-hidden="true" />You logged out</em>
          </div>
          <p class="rlp-big stat-gain">+212K XP</p>
          <ul class="rlp-rows rlp-gains">
            <li v-for="g in GAINS" :key="g.skill">
              <img :src="skillIconSrc(g.skill)" alt="" width="20" height="20" />
              <span class="rlp-row-name">{{ g.skill }}</span>
              <b class="stat-gain">+{{ g.xp }}</b>
            </li>
          </ul>
          <ol class="rlp-line">
            <li><i />Log out</li>
            <li><i />TickGains is told</li>
            <li class="is-last"><i />Hiscores fetched</li>
          </ol>
        </div>

        <div v-else-if="f.key === 'rename'" class="rlp-vis" role="img" aria-label="Example: a profile moving to a new name after a name change in the game">
          <div class="rlp-vis-head">
            <div><b>Name change</b><span>Picked up from the game</span></div>
            <em class="rlp-live"><i aria-hidden="true" />Moved by RuneLite</em>
          </div>
          <div class="rlp-names">
            <span class="rlp-name is-old">oldname</span>
            <span class="rlp-arrow" aria-hidden="true">→</span>
            <span class="rlp-name is-new">newname</span>
          </div>
          <ul class="rlp-keeps">
            <li v-for="k in KEPT" :key="k"><span class="rlp-tick">✓</span>{{ k }}</li>
          </ul>
        </div>

        <div v-else class="rlp-vis rlp-chat" role="img" aria-label="Example: typing the claim command in the game chat">
          <p class="rlp-chat-line"><b>yourname:</b> ::tickgains claim</p>
          <p class="rlp-chat-line is-bot">TickGains: checking with the hiscores...</p>
          <p class="rlp-chat-line is-bot">TickGains: claim started. Stay logged in for 2 minutes without gaining any XP. I'll tell you when to log out.</p>
          <p class="rlp-chat-line is-bot is-ok">TickGains: now log out. Your profile will be yours on tickgains.com within a few minutes.</p>
          <div class="rlp-chat-input"><span>yourname:</span> ::tickgains claim<i aria-hidden="true" /></div>
        </div>
      </div>
    </section>

    <section aria-labelledby="rlp-how-h">
      <header class="rlp-intro">
        <h2 id="rlp-how-h">How it will work</h2>
        <p class="rlp-intro-lead">{{ page.intros.how }}</p>
      </header>
      <ol class="rlp-steps">
        <li v-for="(s, i) in page.steps" :key="s.title">
          <span class="rlp-n" aria-hidden="true">{{ i + 1 }}</span>
          <h3>{{ s.title }}</h3>
          <p>{{ s.text }}</p>
        </li>
      </ol>
    </section>

    <section aria-labelledby="rlp-priv-h">
      <header class="rlp-intro">
        <h2 id="rlp-priv-h">{{ page.private.heading }}</h2>
        <p class="rlp-intro-lead">{{ page.intros.private }}</p>
        <p class="rlp-intro-sub">{{ page.private.lead }}</p>
      </header>
      <div class="rlp-data">
        <div>
          <h3>What it sends</h3>
          <ul class="rlp-yes"><li v-for="t in page.private.sends" :key="t">{{ t }}</li></ul>
        </div>
        <div>
          <h3>What it never sends</h3>
          <ul class="rlp-no"><li v-for="t in page.private.never" :key="t">{{ t }}</li></ul>
        </div>
      </div>
      <p class="rlp-sub rlp-priv-note">More in the <RouterLink :to="{ name: 'privacy' }">privacy policy</RouterLink>.</p>
    </section>

    <section class="rlp-faq" aria-labelledby="rlp-faq-h">
      <header class="rlp-intro">
        <h2 id="rlp-faq-h">Common questions</h2>
        <p class="rlp-intro-lead">{{ page.intros.faq }}</p>
      </header>
      <details v-for="f in page.faq" :key="f.q">
        <summary>{{ f.q }}</summary>
        <p>{{ f.a }}</p>
      </details>
    </section>

    <section id="rlp-notify" class="rlp-end" aria-labelledby="rlp-end-h">
      <header class="rlp-intro">
        <h2 id="rlp-end-h">Be the first to know</h2>
        <p class="rlp-intro-lead">{{ page.intros.end }}</p>
      </header>
      <!-- Where it is up to: done steps filled in, the one it is on marked -->
      <ol class="rlp-road" aria-label="Where the plugin is up to">
        <li v-for="(s, i) in page.stages" :key="s.title" :class="{ 'is-done': i < stageNow, 'is-now': i === stageNow }" :aria-current="i === stageNow ? 'step' : null">
          <span class="rlp-road-dot" aria-hidden="true">{{ i < stageNow ? '✓' : i + 1 }}</span>
          <b>{{ s.title }}</b>
          <small>{{ s.text }}</small>
          <em v-if="i === stageNow">We are here</em>
        </li>
      </ol>
      <EmailSignup source="runelite" variant="card" heading="Tell me when the plugin is out" blurb="One email the day it is on the Plugin Hub, and news of new features after that." />
      <p v-if="loggedIn" class="rlp-sub">You are signed in, so the RuneLite tab in <RouterLink :to="{ name: 'account' }">My account</RouterLink> is where it will appear, and you can follow the <RouterLink :to="{ name: 'releaseNotes' }">release notes</RouterLink> for the day it opens.</p>
      <p class="rlp-sub">Until then you can tick quests and diaries by hand in the <RouterLink :to="{ name: 'quests' }" @click="track('runelite_page_cta', { where: 'quests' })">quest tracker</RouterLink>, and everything else on TickGains works the same without it.</p>
    </section>
  </article>
</template>

<script setup>
import '@/assets/css/runelite-page.css'
import EmailSignup from '@/components/EmailSignup.vue'
import { RUNELITE_PLUGIN } from '@/data/runelitePlugin'
import { useAuth } from '@/composables/useAuth'
import { gameImage } from '@/utils/gameImage'
import { skillIconSrc } from '@/utils/osrsSkills'
import { setPageMeta } from '@/utils/pageMeta'
import { track } from '@/utils/analytics'

// The hero picture: one thing that happens in the game beside what it does on TickGains.
const FLOW = [
  { cape: true, game: 'Quest finished', gameSub: 'Dragon Slayer II', site: 'Quest ticked', siteSub: '188 of 213 quests' },
  { glyph: '::', game: 'Claim it', gameSub: '::tickgains claim', site: 'Profile claimed', siteSub: 'No password' },
  { glyph: 'Aa', game: 'Name changed', gameSub: 'oldname → new', site: 'Profile moved', siteSub: 'History kept' },
]
const CAPES = [gameImage('render', 'Quest_point_cape_detail.png'), gameImage('render', 'Achievement_diary_cape_detail.png')]
// The examples drawn on the page. Names are placeholders: nothing here is anyone's real data.
const QUESTS = [
  { name: 'Desert Treasure II - The Fallen Empire', done: true, fresh: true },
  { name: 'Song of the Elves', done: true },
  { name: 'Monkey Madness II', done: true },
  { name: 'Dragon Slayer II', done: false },
]
const TIMERS = [
  { name: 'Herb patch: ranarr', skill: 'Farming', left: 'Ready in 1h 12m', pct: 64 },
  { name: 'Bird house: oak', skill: 'Hunter', left: 'Ready in 38m', pct: 36 },
  { name: 'Fruit tree: palm', skill: 'Farming', left: 'Ready now', pct: 100 },
]
const KEPT = ['Your XP history and graphs', 'Your goals and plans', 'The players who follow you']
const GAINS = [
  { skill: 'Mining', xp: '118K' },
  { skill: 'Smithing', xp: '64K' },
  { skill: 'Agility', xp: '30K' },
]

const page = RUNELITE_PLUGIN
// Every step is done once it is on the Plugin Hub.
const stageNow = page.live ? page.stages.length : page.stage
// The heading with its last word set apart, so it can wear the gold.
const headWords = page.h1.split(' ')
const headEnd = headWords.pop()
const headStart = headWords.join(' ')
const { loggedIn } = useAuth()
setPageMeta({ title: page.title.replace(' | TickGains', ''), description: page.description, path: page.path })

function jump(id, where) {
  track('runelite_page_cta', { where })
  document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}
</script>
