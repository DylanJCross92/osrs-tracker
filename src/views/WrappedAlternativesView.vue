<template>
  <article class="walt">
    <header class="walt-head">
      <h1>{{ page.h1 }}</h1>
      <p class="walt-lead">{{ page.lead }}</p>
    </header>

    <section aria-labelledby="walt-quick">
      <h2 id="walt-quick">The short answer</h2>
      <ul class="walt-picks">
        <li v-for="p in page.picks" :key="p.id">
          <a :href="`#${p.id}`" @click.prevent="jump(p.id)">
            <span>{{ p.want }}</span>
            <b>{{ p.use }}</b>
          </a>
        </li>
      </ul>
    </section>

    <section v-for="(o, i) in page.options" :id="o.id" :key="o.id" class="walt-opt" :aria-labelledby="`walt-${o.id}`">
      <span class="walt-n" aria-hidden="true">{{ i + 1 }}</span>
      <div class="walt-body">
        <p class="walt-best">{{ o.best }}<template v-if="o.ours"> · made by us</template></p>
        <h2 :id="`walt-${o.id}`">{{ o.name }}</h2>
        <p class="walt-sum">{{ o.summary }}</p>
        <div class="walt-cols">
          <div>
            <h3>Good</h3>
            <ul class="is-good"><li v-for="g in o.good" :key="g">{{ g }}</li></ul>
          </div>
          <div>
            <h3>Keep in mind</h3>
            <ul class="is-mind"><li v-for="m in o.mind" :key="m">{{ m }}</li></ul>
          </div>
        </div>
        <RouterLink v-if="o.link.to" class="btn btn-primary walt-cta" :to="o.link.to" @click="track('wrapped_alternatives_go')">{{ o.link.label }} <span aria-hidden="true">→</span></RouterLink>
        <a v-else class="walt-out" :href="o.link.href" target="_blank" rel="noopener">{{ o.link.label }} <span aria-hidden="true">↗</span></a>
      </div>
    </section>

    <section class="walt-faq" aria-labelledby="walt-q">
      <h2 id="walt-q">Common questions</h2>
      <details v-for="f in page.faq" :key="f.q">
        <summary>{{ f.q }}</summary>
        <p>{{ f.a }}</p>
      </details>
    </section>

    <p class="walt-fine">TickGains is ours, so weigh that how you like. {{ page.checked }}. Other tools change, so tell us if something here is out of date. Not affiliated with Jagex, Wise Old Man, TempleOSRS or RuneLite.</p>
  </article>
</template>

<script setup>
import '@/assets/css/wrapped-alternatives.css'
import { WRAPPED_ALTERNATIVES } from '@/data/wrappedAlternatives'
import { fillYear } from '@/data/wrappedFaq'
import { track } from '@/utils/analytics'
import { setPageMeta } from '@/utils/pageMeta'
import { wrappedSeason } from '@/utils/wrapped'

const page = fillYear(WRAPPED_ALTERNATIVES, wrappedSeason().year)
setPageMeta({ title: page.title.replace(' | TickGains', ''), description: page.description, path: page.path })

// The short answer jumps down the page without putting a # in the address.
function jump(id) {
  const smooth = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  document.getElementById(id)?.scrollIntoView({ behavior: smooth ? 'smooth' : 'auto', block: 'start' })
}
</script>
