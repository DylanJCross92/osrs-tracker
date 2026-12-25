<template>
  <article class="obp">
    <header class="obp-head">
      <h1>{{ page.h1 }}</h1>
      <p class="obp-lead">{{ page.lead }}</p>
      <div class="obp-cta">
        <RouterLink class="btn btn-primary" :to="page.cta.to" @click="track('osrs_bingo_cta', { where: 'top' })">{{ page.cta.label }} <span aria-hidden="true">→</span></RouterLink>
        <RouterLink class="obp-link" :to="page.more.to">{{ page.more.label }}</RouterLink>
      </div>
    </header>

    <section class="obp-sample" aria-labelledby="obp-sample-h">
      <h2 id="obp-sample-h">A bingo board, ticking itself</h2>
      <p class="obp-sub">An example 5x5 board. Boss kills, XP and levels are counted from the hiscores, and the tiles marked by hand are ticked by a leader.</p>
      <ol class="obp-board" :style="{ '--n': page.sample.size }">
        <li v-for="(t, i) in page.sample.tiles" :key="i" class="obp-tile" :class="{ 'is-free': t.kind === 'free', 'is-hand': t.kind === 'manual' }">
          <img v-if="icon(t)" :src="icon(t)" alt="" width="26" height="26" loading="lazy" />
          <span>{{ t.text }}</span>
        </li>
      </ol>
    </section>

    <section aria-labelledby="obp-how-h">
      <h2 id="obp-how-h">How to run an OSRS bingo</h2>
      <ol class="obp-steps">
        <li v-for="(s, i) in page.steps" :key="s.title">
          <span class="obp-n" aria-hidden="true">{{ i + 1 }}</span>
          <div><h3>{{ s.title }}</h3><p>{{ s.text }}</p></div>
        </li>
      </ol>
    </section>

    <section aria-labelledby="obp-tiles-h">
      <h2 id="obp-tiles-h">What a tile can be</h2>
      <dl class="obp-kinds">
        <div v-for="k in page.tileKinds" :key="k.name">
          <dt>{{ k.name }} <span class="obp-badge" :class="{ 'is-auto': k.auto }">{{ k.auto ? 'Ticks itself' : 'Ticked by a leader' }}</span></dt>
          <dd><b>{{ k.example }}</b><br />{{ k.text }}</dd>
        </div>
      </dl>
    </section>

    <section aria-labelledby="obp-presets-h">
      <h2 id="obp-presets-h">{{ page.presets.heading }}</h2>
      <p class="obp-sub">{{ page.presets.lead }}</p>
      <ul class="obp-themes">
        <li v-for="t in page.presets.themes" :key="t.name"><b>{{ t.name }}</b><span>{{ t.text }}</span></li>
      </ul>
      <p class="obp-sub">{{ page.presets.levels }}</p>
    </section>

    <section aria-labelledby="obp-ideas-h">
      <h2 id="obp-ideas-h">{{ page.ideas.heading }}</h2>
      <p class="obp-sub">{{ page.ideas.lead }}</p>
      <ul class="obp-ideas">
        <li v-for="i in page.ideas.items" :key="i.name"><b>{{ i.name }}</b><span>{{ i.text }}</span></li>
      </ul>
    </section>

    <section aria-labelledby="obp-fair-h">
      <h2 id="obp-fair-h">{{ page.fair.heading }}</h2>
      <ul class="obp-fair"><li v-for="p in page.fair.points" :key="p">{{ p }}</li></ul>
    </section>

    <section class="obp-faq" aria-labelledby="obp-faq-h">
      <h2 id="obp-faq-h">Common questions</h2>
      <details v-for="f in page.faq" :key="f.q">
        <summary>{{ f.q }}</summary>
        <p>{{ f.a }}</p>
      </details>
    </section>

    <section class="obp-end">
      <h2>Ready to start?</h2>
      <p class="obp-sub">Make a clan, open Start a competition and choose Bingo. It is free.</p>
      <div class="obp-cta">
        <RouterLink class="btn btn-primary" :to="page.cta.to" @click="track('osrs_bingo_cta', { where: 'bottom' })">{{ page.cta.label }} <span aria-hidden="true">→</span></RouterLink>
        <RouterLink class="obp-link" :to="{ name: 'clans' }">See how clans work</RouterLink>
      </div>
    </section>
  </article>
</template>

<script setup>
import '@/assets/css/osrs-bingo.css'
import { OSRS_BINGO } from '@/data/osrsBingo'
import { track } from '@/utils/analytics'
import { tileIcon } from '@/utils/bingoBoard'
import { setPageMeta } from '@/utils/pageMeta'

const page = OSRS_BINGO
setPageMeta({ title: page.title.replace(' | TickGains', ''), description: page.description, path: page.path })
// Picture for a sample tile; a free square and the ones a leader ticks have none.
const icon = (t) => (t.kind === 'free' || t.kind === 'manual' ? null : tileIcon({ kind: t.kind, name: t.name }))
</script>
