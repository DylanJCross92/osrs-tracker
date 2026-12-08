<template>
  <div v-if="page" class="calc-dir planner pg">
    <section class="card calc-dir-hero">
      <div class="calc-dir-hero-main">
        <nav class="calc-crumbs" aria-label="Breadcrumb">
          <RouterLink to="/methods">Training methods</RouterLink> <span aria-hidden="true">/</span>
          <RouterLink :to="`/methods/${page.skillSlug}`">{{ page.skill }}</RouterLink> <span aria-hidden="true">/</span> <span>{{ page.name }}</span>
        </nav>
        <h1>{{ page.h1 }}</h1>
        <p class="calc-lead">{{ page.lead }}</p>
        <div v-if="page.plannerHref" class="pg-cta">
          <RouterLink class="btn btn-primary" :to="page.plannerHref" @click="track('method_page_open_planner', { method: page.id })">Plan this method in the planner</RouterLink>
          <span class="pg-cta-note">Enter your username there and the hours are worked out from your own stats.</span>
        </div>
      </div>
    </section>

    <section class="pg-tiles" aria-label="At a glance">
      <div class="pg-tile"><span>XP per hour</span><b>{{ page.rateText }}</b><small>{{ page.ladder.length > 1 ? 'rises with your level' : 'a typical set-up' }}</small></div>
      <div class="pg-tile"><span>GP per hour</span><b>{{ page.gpText }}</b><small>net of supplies and loot</small></div>
      <div class="pg-tile"><span>Levels</span><b>{{ page.levels }}</b><small>{{ page.intensity }} effort</small></div>
    </section>

    <section v-if="page.requirements" class="card">
      <h2 class="sec-title">What it needs</h2>
      <p class="calc-lead">{{ page.requirements }}</p>
    </section>

    <section v-if="page.ladder.length > 1" class="card">
      <h2 class="sec-title">XP per hour by level</h2>
      <div class="planner-table-scroll">
        <table class="planner-table">
          <thead><tr><th>From level</th><th class="num">XP per hour</th></tr></thead>
          <tbody><tr v-for="l in page.ladder" :key="l.level"><td>{{ l.level }}</td><td class="num">{{ formatNum(l.rate) }}</td></tr></tbody>
        </table>
      </div>
    </section>

    <section v-if="page.rows.length" class="card">
      <h2 class="sec-title">How long it takes</h2>
      <div class="planner-table-scroll">
        <table class="planner-table">
          <thead><tr><th>Levels</th><th class="num">XP</th><th class="num">Time</th></tr></thead>
          <tbody><tr v-for="r in page.rows" :key="r.from"><td>{{ r.from }} to {{ r.to }}</td><td class="num">{{ formatNum(r.xp) }}</td><td class="num">{{ r.hoursText }}</td></tr></tbody>
        </table>
      </div>
      <p class="planner-hint">{{ page.faq[page.faq.length - 1].a }}</p>
    </section>

    <section v-if="page.alternatives.length" class="card">
      <h2 class="sec-title">Other {{ page.skill }} methods for these levels</h2>
      <div class="planner-table-scroll">
        <table class="planner-table">
          <thead><tr><th>Method</th><th>Levels</th><th class="num">XP per hour</th><th class="num">GP per hour</th></tr></thead>
          <tbody>
            <tr v-for="a in page.alternatives" :key="a.path">
              <td><RouterLink :to="a.path">{{ a.name }}</RouterLink></td><td>{{ a.levels }}</td><td class="num">{{ a.rateText }}</td><td class="num">{{ a.gpText }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="card goal-faq">
      <h2 class="sec-title">Common questions</h2>
      <div v-for="f in page.faq" :key="f.q" class="goal-faq-item"><h3>{{ f.q }}</h3><p>{{ f.a }}</p></div>
      <p class="calc-lead">
        <RouterLink :to="`/methods/${page.skillSlug}`">All {{ page.skill }} methods</RouterLink>
        <template v-if="page.hasCalc"> · <RouterLink :to="`/calculators/${page.skillSlug}`">{{ page.skill }} calculator</RouterLink></template>
        · <RouterLink to="/methods">Training methods</RouterLink>
      </p>
    </section>
  </div>

  <div v-else-if="hub" class="calc-dir planner">
    <section class="card calc-dir-hero">
      <div class="calc-dir-hero-main">
        <nav class="calc-crumbs" aria-label="Breadcrumb"><RouterLink to="/methods">Training methods</RouterLink> <span aria-hidden="true">/</span> <span>{{ hub.skill }}</span></nav>
        <h1>OSRS {{ hub.skill }} Training Methods</h1>
        <p class="calc-lead">{{ hub.methods.length }} ways to train {{ hub.skill }}, from level {{ hub.methods[0].minLevel }} to 99, with XP per hour, GP per hour and effort for each.</p>
      </div>
    </section>
    <section class="card">
      <div class="planner-table-scroll">
        <table class="planner-table">
          <thead><tr><th>Method</th><th>Levels</th><th class="num">XP per hour</th><th class="num">GP per hour</th><th>Effort</th></tr></thead>
          <tbody>
            <tr v-for="m in hub.methods" :key="m.path">
              <td><RouterLink :to="m.path">{{ m.name }}</RouterLink></td><td>{{ m.levels }}</td><td class="num">{{ m.rateText }}</td><td class="num">{{ m.gpText }}</td><td>{{ m.intensity }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="calc-lead">
        <template v-if="hub.hasCalc"><RouterLink :to="`/calculators/${hub.slug}`">{{ hub.skill }} calculator</RouterLink> · </template>
        <RouterLink to="/methods">All training methods</RouterLink> · <RouterLink to="/planner">Account Planner</RouterLink>
      </p>
    </section>
  </div>

  <div v-else class="calc-dir planner">
    <section class="card calc-dir-hero">
      <div class="calc-dir-hero-main">
        <span class="calc-eyebrow">{{ pages.length }} methods</span>
        <h1>OSRS <span class="home-accent">Training</span> Methods</h1>
        <p class="calc-lead">Every training method the Account Planner knows, by skill: XP per hour, GP per hour, the levels it covers and what it needs.</p>
      </div>
    </section>
    <section class="card">
      <ul class="calc-grid pg-grid">
        <li v-for="h in hubs" :key="h.slug">
          <RouterLink :to="h.path" class="calc-card pg-card">
            <span><b>{{ h.skill }}</b><small>{{ h.methods.length }} methods</small></span>
          </RouterLink>
        </li>
      </ul>
    </section>
  </div>
</template>

<script setup>
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { setPageMeta } from '@/utils/pageMeta'
import { track } from '@/utils/analytics'
import { allMethodPages, methodHubs } from '@/data/methodPages'
import { formatNum } from '@/utils/planner'

const route = useRoute()
const router = useRouter()

const pages = allMethodPages()
const hubs = methodHubs(pages)
const skillSlug = computed(() => String(route.params.skill || '').toLowerCase())
const hub = computed(() => (skillSlug.value ? hubs.find((h) => h.slug === skillSlug.value) || null : null))
const page = computed(() => (route.params.id ? pages.find((p) => p.skillSlug === skillSlug.value && p.id === String(route.params.id).toLowerCase()) || null : null))

watch(
  [page, hub, () => route.params.skill, () => route.params.id],
  () => {
    if (route.params.id && !page.value) return router.replace('/methods')
    if (route.params.skill && !hub.value) return router.replace('/methods')
    if (page.value) setPageMeta({ title: page.value.title.replace(' | TickGains', ''), description: page.value.description, path: page.value.path })
    else if (hub.value) setPageMeta({ title: `OSRS ${hub.value.skill} Training Methods: XP/hr & GP`, description: `Every OSRS ${hub.value.skill} training method with XP per hour, GP per hour, levels and effort.`, path: hub.value.path })
    else setPageMeta({ title: 'OSRS Training Methods: XP per Hour & GP', description: 'OSRS training methods for every skill: XP per hour, GP per hour, levels and requirements, from the same catalog the Account Planner uses.', path: '/methods' })
  },
  { immediate: true },
)
</script>
