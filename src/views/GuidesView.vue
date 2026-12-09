<template>
  <div class="gd planner">
    <!-- The hub: every skill that has a guide -->
    <template v-if="!guide">
      <header class="gd-hero">
        <span class="calc-eyebrow">{{ GUIDES.length }} skill guides</span>
        <h1>OSRS skill <span class="gd-accent">guide maps</span></h1>
        <p class="calc-lead">Where to train each skill on a map, which spots your account can use, and what each gives at your level.</p>
      </header>
      <ul class="gd-hub">
        <li v-for="c in hubCards" :key="c.guide.slug">
          <RouterLink :to="guidePath(c.guide)" class="gd-card">
            <svg class="gd-card-map" :viewBox="`${VIEWS.mainland.x} ${VIEWS.mainland.y} ${VIEWS.mainland.w} ${VIEWS.mainland.h}`" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
              <!-- the map and its dots zoom together, around one point -->
              <g class="gd-card-zoom" :style="{ transformOrigin: `${VIEWS.mainland.x + VIEWS.mainland.w * 0.4}px ${VIEWS.mainland.y + VIEWS.mainland.h * 0.5}px` }">
                <image :href="IMAGE.src" x="0" y="0" :width="MAP.width" :height="MAP.height" preserveAspectRatio="none" />
                <circle v-for="p in c.pins" :key="p.id" :cx="p.x" :cy="p.y" r="15" :class="`is-${p.state}`" />
              </g>
            </svg>
            <span class="gd-card-body">
              <span class="gd-card-kind">{{ c.guide.skill }}</span>
              <b>{{ c.guide.title }}</b>
              <span class="gd-card-lead">{{ c.guide.lead }}</span>
              <span class="gd-card-facts">
                <span v-if="c.open !== null" class="gd-card-you">{{ c.open }} of {{ c.guide.spots.length }} spots open to you</span>
                <span v-else>{{ c.guide.spots.length }} spots</span>
                <span v-if="c.guide.routes.length">{{ c.guide.routes.length }} ready-made runs</span>
              </span>
              <span class="gd-card-go">Open the map <i aria-hidden="true">&rarr;</i></span>
            </span>
          </RouterLink>
        </li>
      </ul>
    </template>

    <template v-else>
      <nav class="calc-crumbs" aria-label="Breadcrumb"><RouterLink to="/guides">Guides</RouterLink> <span aria-hidden="true">/</span> <span>{{ guide.skill }}</span></nav>
      <div class="gd-top">
      <h1 class="gd-title">OSRS <span class="gd-accent">{{ guide.skill }}</span> map</h1>
      <div class="gd-controls">
        <div class="gd-who">
          <QtPlayerBox mode="select" compact placeholder="Your OSRS name, to use your stats" />
        </div>
        <p v-if="ownLevel" class="gd-level gd-level-own">
          <span>Your {{ guide.skill }} level</span>
          <output>{{ ownLevel }}</output>
        </p>
        <label v-else class="gd-level">
          <span>Your {{ guide.skill }} level</span>
          <input v-model.number="level" type="range" @input="slid" min="1" max="99" step="1" :aria-label="`Your ${guide.skill} level`" />
          <output>{{ level }}</output>
        </label>
      </div>
      </div>

      <div class="gd-body">
        <GuidePlan
          v-model="routeId"
          class="gd-plan"
          :guide="guide"
          :plan="plan"
          :level="level"
          :start-level="level"
          :selected="selectedId"
          :other-view="otherView"
          @select="select"
        />

        <div ref="mapEl" class="gd-map-col">
          <GuideMap :views="views" :stops="plan.steps" :selected="selectedId" :focus="focus" :dim-others="plan.steps.length > 0" :draw-line="plan.kind === 'run'" @select="select" />
          <p class="gd-legend">
            <span><i class="gd-key is-open" aria-hidden="true" />You can use it</span>
            <span><i class="gd-key is-unconfirmed" aria-hidden="true" />Check what it needs</span>
            <span><i class="gd-key is-locked" aria-hidden="true" />Not open yet</span>
            <span class="gd-zoom" role="group" aria-label="How much of the map">
              <button type="button" :class="{ on: mode === 'fit' }" :aria-pressed="mode === 'fit'" @click="mode = 'fit'">The whole run</button>
              <button type="button" :class="{ on: mode === 'all' }" :aria-pressed="mode === 'all'" @click="mode = 'all'">Whole map</button>
              <button type="button" :class="{ on: mode === 'spot' }" :aria-pressed="mode === 'spot'" :disabled="!selectedId" @click="mode = 'spot'">Close up</button>
            </span>
          </p>
          <p class="gd-fine gd-credit">Drag the map to move it, scroll or use + and − to zoom. The map is the game's own, from the OSRS Wiki; pins are placed by hand, so they are close rather than exact.</p>
        </div>
      </div>

      <details class="gd-all">
        <summary>All {{ guide.spots.length }} spots, and which you can use</summary>
        <GuideSpotList :guide="guide" :views="views" :selected="selectedId" @select="select" />
      </details>
    </template>
  </div>
</template>

<script setup>
import { computed, nextTick, provide, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import QtPlayerBox from '@/components/tools/QtPlayerBox.vue'
import GuideMap from '@/components/guides/GuideMap.vue'
import GuidePlan from '@/components/guides/GuidePlan.vue'
import GuideSpotList from '@/components/guides/GuideSpotList.vue'
import { GUIDES, guideBySlug, guidePath } from '@/data/guides'
import { IMAGE, MAP, VIEWS, inView, project } from '@/data/guides/baseMap'
import { planFor, spotViews } from '@/utils/guides'
import { setPageMeta } from '@/utils/pageMeta'
import { track } from '@/utils/analytics'
import { useRequirements } from '@/composables/useRequirements'
import { plannerRequirementContext } from '@/composables/plannerRequirementContext'
import { useTrackerPlayer } from '@/composables/useTrackerPlayer'
import '@/assets/css/requirements.css'
import '@/assets/css/guides.css'

const route = useRoute()
const router = useRouter()
const guide = computed(() => guideBySlug(route.params.skill))

// The player: their tracked levels fill the level slider, and the quests and diaries they have said they did decide what is open.
const tracker = useTrackerPlayer()
const { confirmations, setCharacter } = useRequirements()
watch(() => tracker.player.value?.displayName, (n) => n && setCharacter(n), { immediate: true })

const DEFAULT_LEVEL = 50
const fromQuery = (v) => {
  const n = Number(v)
  return Number.isInteger(n) && n >= 1 && n <= 99 ? n : null
}
const level = ref(fromQuery(route.query.level) ?? DEFAULT_LEVEL)
// Their own level is used until the slider has been moved by hand (a level in the address is only where the slider starts, for someone with no player).
let manual = false
const slid = () => { manual = true }
const ownLevel = computed(() => {
  const own = tracker.levels.value?.[guide.value?.skill]
  return Number.isFinite(own) ? own : 0
})
// Looking a different player up starts from their level again.
watch(() => tracker.player.value?.displayName, () => { manual = false })
watch(
  () => [guide.value?.skill, tracker.levels.value],
  () => {
    const own = tracker.levels.value?.[guide.value?.skill]
    if (!manual && Number.isFinite(own)) {
      level.value = own
      manual = false
    }
  },
  { immediate: true },
)

const ctx = computed(() => ({ levels: { ...(tracker.levels.value || {}), [guide.value?.skill]: level.value }, confirmations: confirmations.value }))
// The requirement lists inside the panel say "you are level 90" from this.
provide(plannerRequirementContext, ctx)
const views = computed(() => (guide.value ? spotViews(guide.value, ctx.value) : []))

// The hub: a card per guide, with a map of its spots and, for a player who is loaded, how many are open to them.
const hubCards = computed(() =>
  GUIDES.map((g) => {
    const hasPlayer = Number.isFinite(tracker.levels.value?.[g.skill])
    const vs = spotViews(g, { levels: tracker.levels.value || {}, confirmations: confirmations.value })
    return {
      guide: g,
      open: hasPlayer ? vs.filter((v) => v.state === 'open').length : null,
      pins: vs.filter((v) => inView(VIEWS.mainland, v.spot.x, v.spot.y)).map((v) => { const [x, y] = project(v.spot.x, v.spot.y); return { id: v.spot.id, x, y, state: hasPlayer ? v.state : 'open' } }),
    }
  }),
)

const routeId = ref(String(route.query.route || ''))
watch(guide, (g) => {
  if (g && !g.routes.some((r) => r.id === routeId.value)) routeId.value = g.routes[1]?.id || g.routes[0]?.id || ''
}, { immediate: true })
const plan = computed(() => (guide.value ? planFor(guide.value, { ctx: ctx.value, level: level.value, routeId: routeId.value }) : { kind: 'run', steps: [], skipped: [] }))

// A small screen starts zoomed in on the mainland, where most spots are and the pins crowd: the pins are easier to tell apart and tap.
// What the map shows: the part that holds every step ('fit'), the whole world, or a close-up of the picked spot.
const mode = ref('fit')
const focus = computed(() => {
  if (mode.value === 'spot' && selectedId.value) return 'spot'
  if (mode.value === 'all') return 'all'
  const spots = plan.value.steps.length ? plan.value.steps.map((s) => s.spot) : guide.value?.spots || []
  return spots.every((sp) => inView(VIEWS.mainland, sp.x, sp.y)) ? 'mainland' : 'all'
})
const selectedId = ref(String(route.query.spot || ''))
const mapEl = ref(null)
const selectedView = computed(() => views.value.find((v) => v.spot.id === selectedId.value) || null)
// A spot picked on the map that is not one of the steps opens above them.
const otherView = computed(() => (selectedView.value && !plan.value.steps.some((s) => s.spot.id === selectedId.value) ? selectedView.value : null))
function select(id) {
  selectedId.value = selectedId.value === id ? '' : id
  // The map follows: a picked spot is shown close up, and picking it again goes back to the whole run.
  mode.value = selectedId.value ? 'spot' : 'fit'
  if (selectedId.value) {
    track('guide_spot_select', { guide: guide.value?.slug, spot: id })
    // Stacked above the steps on a small screen, the map is out of sight: bring it into view.
    if (typeof window !== 'undefined' && window.innerWidth <= 860) nextTick(() => mapEl.value?.scrollIntoView?.({ block: 'start', behavior: 'smooth' }))
  }
}

// The state of the page is in the address, so a link can open it on a level, a run and a spot.
watch([level, routeId, selectedId], () => {
  if (!guide.value) return
  const query = { ...route.query, level: manual ? String(level.value) : undefined, route: guide.value.routes.length ? routeId.value : undefined, spot: selectedId.value || undefined }
  router.replace({ query })
})

watch(
  guide,
  (g) => {
    if (route.params.skill && !g) return router.replace('/guides')
    if (g) {
      setPageMeta({ title: g.seoTitle, description: g.seoDescription, path: guidePath(g) })
      track('guide_open', { guide: g.slug })
    } else setPageMeta({ title: 'OSRS Skill Guide Maps', description: 'Where to train each OSRS skill on a map, which spots your account can use, and what each gives at your level.', path: '/guides' })
  },
  { immediate: true },
)
</script>
