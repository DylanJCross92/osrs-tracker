<template>
  <article class="cip">
    <!-- Top: a centered pitch, then the move itself (group in, clan out), then jump links into the features -->
    <header class="cip-hero">
      <div class="cip-hero-text">
        <p class="cip-kicker">Competitions · Bingo · Clan Wrapped · Discord · Free</p>
        <h1>{{ page.h1 }}</h1>
        <p class="cip-lead">{{ page.lead }}</p>
        <div class="cip-cta">
          <RouterLink class="btn btn-primary" :to="page.cta.to" @click="track('clan_import_cta', { where: 'top' })">{{ page.cta.label }} <span aria-hidden="true">→</span></RouterLink>
          <RouterLink class="cip-link" :to="page.more.to">{{ page.more.label }}</RouterLink>
        </div>
        <ul class="cip-ticks" aria-label="Good to know">
          <li>Free</li>
          <li>About a minute</li>
          <li>Your group is not changed</li>
        </ul>
      </div>

      <div class="cip-bridge" aria-hidden="true">
        <span class="cip-demo-tag">Example</span>
        <div class="cip-from">
          <p class="cip-side-label">Your Wise Old Man group</p>
          <ul>
            <li v-for="m in DEMO_MEMBERS" :key="m.name">{{ m.name }}</li>
            <li class="is-more">+ 44 more</li>
          </ul>
        </div>
        <div class="cip-stream">
          <span class="cip-stream-line" />
          <i /><i /><i />
          <small>About a minute</small>
        </div>
        <div class="cip-to">
          <p class="cip-side-label is-gold">Your clan on TickGains</p>
          <ul class="cip-demo-rows">
            <li v-for="m in DEMO_MEMBERS" :key="m.name">
              <span class="cip-demo-name">{{ m.name }}</span>
              <span class="cip-demo-rank" :class="{ 'is-mod': m.mod }">{{ m.rank }}</span>
              <span class="cip-demo-meta">Joined {{ m.joined }}</span>
            </li>
          </ul>
          <div class="cip-demo-bar"><i /></div>
          <small>Adding your members… 31 of 48</small>
        </div>
      </div>

      <nav class="cip-jump" aria-label="What your clan gets">
        <span>Then your clan can</span>
        <button v-for="f in featured" :key="f.kind" type="button" @click="jump(f.kind)">{{ f.chip }}</button>
        <svg class="cip-jump-down" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v14 M6 13l6 6 6-6" /></svg>
      </nav>
    </header>

    <!-- What a clan can do here: three with a picture, the rest as short tiles -->
    <section aria-labelledby="cip-gets-h">
      <h2 id="cip-gets-h" class="cip-center">{{ page.gets.heading }}</h2>
      <p class="cip-sub cip-center">{{ page.gets.lead }}</p>

      <div v-for="f in featured" :id="'cip-f-' + f.kind" :key="f.name" class="cip-feature" :class="{ 'is-flip': f.flip }">
        <div class="cip-feature-text">
          <h3>{{ f.name }}</h3>
          <p>{{ f.text }}</p>
          <RouterLink v-if="f.more" class="cip-link" :to="f.more.to">{{ f.more.label }}</RouterLink>
        </div>

        <div v-if="f.kind === 'race'" class="cip-art cip-race" aria-hidden="true">
          <span class="cip-demo-tag">Example</span>
          <p class="cip-art-title"><img :src="skillIconSrc('Mining')" alt="" width="20" height="20" /> Mining race · 2 days left</p>
          <ol>
            <li v-for="r in DEMO_RACE" :key="r.name">
              <span class="cip-race-name">{{ r.name }}</span>
              <span class="cip-race-bar"><i :style="{ width: r.pct + '%' }" /></span>
              <b>{{ r.gain }}</b>
            </li>
          </ol>
        </div>

        <div v-else-if="f.kind === 'bingo'" class="cip-art cip-bingo" aria-hidden="true">
          <span class="cip-demo-tag">Example</span>
          <ol class="cip-bingo-grid">
            <li v-for="(t, i) in DEMO_BINGO" :key="i" :class="{ 'is-done': t.done, 'is-free': t.free }">
              <img v-if="icon(t)" :src="icon(t)" alt="" width="26" height="26" />
              <span v-else>{{ t.free ? 'Free' : t.text }}</span>
              <svg v-if="t.done" class="cip-bingo-tick" viewBox="0 0 24 24"><path d="M5 12l5 5 9-10" /></svg>
            </li>
          </ol>
          <p class="cip-art-note">Teams or solo. Tiles tick themselves from the hiscores.</p>
        </div>

        <div v-else-if="f.kind === 'wrapped'" class="cip-art cip-wrapped" aria-hidden="true">
          <span class="cip-demo-tag">Example</span>
          <p class="cip-art-title">Clan achievements · 2026</p>
          <ul>
            <li v-for="a in DEMO_ACHIEVEMENTS" :key="a.name">
              <span class="cip-ach-name">{{ a.name }}</span>
              <span class="cip-ach-tiers"><i v-for="n in 5" :key="n" :class="{ on: n <= a.tier }" /></span>
              <small>Tier {{ a.tier }} of 5</small>
            </li>
          </ul>
          <p class="cip-art-note">Plus a podium, awards and a calendar of every day.</p>
        </div>

        <div v-else-if="f.kind === 'requirements'" class="cip-art cip-reqs" aria-hidden="true">
          <span class="cip-demo-tag">Example</span>
          <p class="cip-art-title">To join Sample Clan</p>
          <ul>
            <li v-for="r in DEMO_REQS" :key="r.name" :class="{ 'is-met': r.met }">
              <svg viewBox="0 0 24 24" class="cip-req-mark"><path :d="r.met ? 'M5 12l5 5 9-10' : 'M6 6l12 12M18 6L6 18'" /></svg>
              <span class="cip-req-name">{{ r.name }}</span>
              <small>{{ r.you }}</small>
            </li>
          </ul>
          <p class="cip-art-note">People see how they measure up before they ask.</p>
        </div>

        <div v-else class="cip-art cip-discord" aria-hidden="true">
          <span class="cip-demo-tag">Example</span>
          <div class="cip-dc-msg">
            <span class="cip-dc-avatar"><svg viewBox="0 0 24 24"><path d="M3 17l6-6 4 4 8-8 M15 7h6v6" /></svg></span>
            <div>
              <p class="cip-dc-name">TickGains <small>APP</small></p>
              <div class="cip-dc-embed">
                <b>Sample Clan: Mining race</b>
                <span>1. Ironbob  +2.1M XP</span>
                <span>2. Zulrah_Fan  +1.8M XP</span>
                <span>3. Mossy  +1.2M XP</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <ul class="cip-tiles is-small">
        <li v-for="i in rest" :key="i.name">
          <span class="cip-tile-ico" aria-hidden="true"><svg viewBox="0 0 24 24" class="cip-ico"><path v-for="d in ICONS[GET_ICONS[i.name] || 'info']" :key="d" :d="d" /></svg></span>
          <div><b>{{ i.name }}</b><span>{{ i.text }}</span></div>
        </li>
      </ul>
    </section>

    <!-- How: four steps on one line -->
    <section aria-labelledby="cip-how-h">
      <h2 id="cip-how-h">How to import your clan</h2>
      <ol class="cip-flow">
        <li v-for="(s, i) in page.steps" :key="s.title">
          <span class="cip-flow-ico" aria-hidden="true">
            <svg viewBox="0 0 24 24" class="cip-ico"><path v-for="d in ICONS[STEP_ICONS[i]]" :key="d" :d="d" /></svg>
            <i>{{ i + 1 }}</i>
          </span>
          <h3>{{ s.title }}</h3>
          <p>{{ s.text }}</p>
        </li>
      </ol>
    </section>

    <!-- What comes over -->
    <section aria-labelledby="cip-brings-h">
      <h2 id="cip-brings-h">{{ page.brings.heading }}</h2>
      <p class="cip-sub">{{ page.brings.lead }}</p>
      <ul class="cip-tiles">
        <li v-for="i in page.brings.items" :key="i.name">
          <span class="cip-tile-ico" aria-hidden="true"><svg viewBox="0 0 24 24" class="cip-ico"><path v-for="d in ICONS[BRING_ICONS[i.name] || 'info']" :key="d" :d="d" /></svg></span>
          <div><b>{{ i.name }}</b><span>{{ i.text }}</span></div>
        </li>
      </ul>
    </section>

    <!-- What does not -->
    <section aria-labelledby="cip-stays-h">
      <h2 id="cip-stays-h">{{ page.stays.heading }}</h2>
      <ul class="cip-stays">
        <li v-for="(p, i) in page.stays.points" :key="p">
          <span class="cip-stay-ico" aria-hidden="true"><svg viewBox="0 0 24 24" class="cip-ico"><path v-for="d in ICONS[STAY_ICONS[i] || 'info']" :key="d" :d="d" /></svg></span>
          <p>{{ p }}</p>
        </li>
      </ul>
    </section>

    <!-- Questions: closed by default, every one is still on the page for search -->
    <section class="cip-faq" aria-labelledby="cip-faq-h">
      <h2 id="cip-faq-h">Common questions</h2>
      <details v-for="f in page.faq" :key="f.q">
        <summary>{{ f.q }}</summary>
        <p>{{ f.a }}</p>
      </details>
    </section>

    <section class="cip-end">
      <h2>Ready to move your clan?</h2>
      <p class="cip-sub">It takes about a minute, and your Wise Old Man group stays exactly as it is.</p>
      <div class="cip-cta">
        <RouterLink class="btn btn-primary" :to="page.cta.to" @click="track('clan_import_cta', { where: 'bottom' })">{{ page.cta.label }} <span aria-hidden="true">→</span></RouterLink>
        <RouterLink class="cip-link" :to="{ name: 'clans' }">Browse clans</RouterLink>
      </div>
    </section>
  </article>
</template>

<script setup>
import { computed } from 'vue'
import '@/assets/css/clan-import.css'
import { CLAN_IMPORT } from '@/data/clanImport'
import { track } from '@/utils/analytics'
import { tileIcon } from '@/utils/bingoBoard'
import { skillIconSrc } from '@/utils/osrsSkills'
import { setPageMeta } from '@/utils/pageMeta'

const page = CLAN_IMPORT
setPageMeta({ title: page.title.replace(' | TickGains', ''), description: page.description, path: page.path })

// Small line icons (24 x 24, drawn as strokes).
const ICONS = {
  link: ['M10 13a5 5 0 0 0 7.07 0l3-3a5 5 0 0 0-7.07-7.07l-1.5 1.5', 'M14 11a5 5 0 0 0-7.07 0l-3 3a5 5 0 0 0 7.07 7.07l1.5-1.5'],
  eye: ['M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z', 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z'],
  play: ['M6 3l14 9-14 9V3z'],
  people: ['M17 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2', 'M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8', 'M21 21v-2a4 4 0 0 0-3-3.87', 'M15 3.13a4 4 0 0 1 0 7.75'],
  shield: ['M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5l8-3z'],
  calendar: ['M3 5h18v16H3z', 'M3 10h18', 'M8 2v4', 'M16 2v4'],
  user: ['M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2', 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8'],
  gauge: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18', 'M12 8v4l3 2'],
  info: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18', 'M12 16v-4', 'M12 8h.01'],
  pulse: ['M22 12h-4l-3 9L9 3l-3 9H2'],
  trophy: ['M8 21h8', 'M12 17v4', 'M7 4h10v5a5 5 0 0 1-10 0V4z', 'M17 5h3v2a3 3 0 0 1-3 3', 'M7 5H4v2a3 3 0 0 0 3 3'],
  globe: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18', 'M3 12h18', 'M12 3a14 14 0 0 1 0 18', 'M12 3a14 14 0 0 0 0 18'],
  minus: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18', 'M8 12h8'],
  slash: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18', 'M5.6 5.6l12.8 12.8'],
  lock: ['M5 11h14v10H5z', 'M8 11V7a4 4 0 0 1 8 0v4'],
}
// Each step, each thing that comes over, and each thing a clan can do, by its name on the page's own list (data/clanImport.js).
const STEP_ICONS = ['link', 'eye', 'play', 'people']
const BRING_ICONS = { 'Every member': 'people', Ranks: 'shield', 'Join dates': 'calendar', 'Account type and build': 'user', 'EHP and EHB': 'gauge', 'Clan details': 'info' }
const STAY_ICONS = ['minus', 'slash', 'lock']
const GET_ICONS = { 'Follow the activity': 'pulse', 'Take part in the weekly race': 'trophy', 'Be found': 'globe', 'Look after your members': 'people', 'Invite with a link': 'link', 'Make it yours': 'info' }

// The five with a picture; the others follow as short tiles.
const FEATURED_KINDS = {
  'Run competitions': { kind: 'race', chip: 'run competitions', more: null },
  'Run a bingo': { kind: 'bingo', chip: 'run a bingo', more: { label: 'See how bingo works', to: { name: 'osrsBingo' } } },
  'Clan Wrapped': { kind: 'wrapped', chip: 'get a year in review', more: { label: 'See an example', to: { name: 'clanWrappedLanding' } } },
  'Choose who can join': { kind: 'requirements', chip: 'choose who can join', more: null },
  'Post to Discord': { kind: 'discord', chip: 'post to Discord', more: null },
}
const featured = computed(() => page.gets.items.filter((i) => FEATURED_KINDS[i.name]).map((i, n) => ({ ...i, ...FEATURED_KINDS[i.name], flip: n % 2 === 1 })))
const rest = computed(() => page.gets.items.filter((i) => !FEATURED_KINDS[i.name]))

// The chips under the hero scroll to the matching feature.
function jump(kind) {
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  document.getElementById(`cip-f-${kind}`)?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' })
}

// Made-up examples for the pictures: none of these are real clans or players.
const DEMO_MEMBERS = [
  { name: 'Ironbob', rank: 'Owner', mod: true, type: 'Ironman', joined: 'Mar 2021' },
  { name: 'Zulrah_Fan', rank: 'General', mod: true, type: 'Main', joined: 'Jun 2021' },
  { name: 'Mossy', rank: 'Captain', mod: false, type: 'Hardcore', joined: 'Jan 2022' },
  { name: 'Gnome Child', rank: 'Recruit', mod: false, type: 'Main', joined: 'Nov 2026' },
]
const DEMO_RACE = [
  { name: 'Ironbob', gain: '+2.1M', pct: 100 },
  { name: 'Zulrah_Fan', gain: '+1.8M', pct: 86 },
  { name: 'Mossy', gain: '+1.2M', pct: 57 },
  { name: 'Gnome Child', gain: '+640K', pct: 30 },
]
const DEMO_ACHIEVEMENTS = [
  { name: 'XP hoard', tier: 4 },
  { name: 'Boss squad', tier: 3 },
  { name: '99 club', tier: 3 },
  { name: 'Clue hunters', tier: 2 },
]
const DEMO_REQS = [
  { name: 'Total level 1,500 or more', you: 'You: 1,742', met: true },
  { name: 'Zulrah 100 kills or more', you: 'You: 64, 36 to go', met: false },
  { name: 'Not an ironman', you: 'You: main', met: true },
]
const DEMO_BINGO = [
  { kind: 'activity', name: 'Zulrah', done: true },
  { kind: 'skill_xp', name: 'Mining', done: true },
  { kind: 'skill_level', name: 'Slayer' },
  { kind: 'activity', name: 'Vorkath' },
  { free: true, done: true },
  { kind: 'skill_xp', name: 'Fishing', done: true },
  { kind: 'skill_level', name: 'Herblore' },
  { kind: 'activity', name: 'Zulrah' },
  { kind: 'skill_xp', name: 'Woodcutting' },
]
const icon = (t) => (t.free ? null : tileIcon({ kind: t.kind, name: t.name }))
</script>
