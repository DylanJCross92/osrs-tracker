<template>
  <div class="gd planner">
    <!-- The hub: who is playing, where to look first, a tile for every skill -->
    <GuideHub v-if="!guide && !isWorld" />
    <!-- Every skill's spots on one map -->
    <GuideWorld v-else-if="isWorld" />

    <template v-else-if="guide">
      <nav class="calc-crumbs" aria-label="Breadcrumb"><RouterLink to="/guides">Guides</RouterLink> <span aria-hidden="true">/</span> <span>{{ guide.skill }}</span></nav>
      <div class="gd-top">
      <h1 class="gd-title">OSRS <span class="gd-accent">{{ guide.skill }}</span> map</h1>
      <GuideWho v-model="level" :skill="guide.skill" @slide="slid" />
      </div>

      <!-- Narrow the pins and the other-methods list; the steps of the plan always stay -->
      <form class="gv-filters gd-filters" role="search" @submit.prevent>
        <label class="gv-search">
          <span class="gv-sr">Search {{ guide.skill }} locations or methods</span>
          <input v-model.trim="q" type="search" :placeholder="`Search ${guide.skill} locations or methods`" autocomplete="off" />
        </label>
        <label class="gv-check" title="Only the spots you can use right now. Spots that need something you have not confirmed are left out."><input v-model="availableOnly" type="checkbox" /> Available only</label>
        <span v-if="narrowed" class="gv-count" aria-live="polite">{{ shownViews.length }} of {{ views.length }} spots</span>
        <button v-if="narrowed" type="button" class="gv-link" @click="q = ''; availableOnly = false">Clear</button>
      </form>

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
          :detail="selectedView"
          :others="others"
          @select="select"
        />

        <div ref="mapEl" class="gd-map-col">
          <GuideMap :views="shownViews" :stops="plan.steps" :selected="selectedId" :focus="focus" :dim-others="plan.steps.length > 0" :draw-line="plan.kind === 'run'" @select="select" />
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
          <p class="gd-fine gd-credit">Drag the map to move it, and use + and − to zoom. The map is the game's own, from the OSRS Wiki; pins are placed by hand, so they are close rather than exact.</p>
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
import GuideMap from '@/components/guides/GuideMap.vue'
import GuideWho from '@/components/guides/GuideWho.vue'
import GuidePlan from '@/components/guides/GuidePlan.vue'
import GuideSpotList from '@/components/guides/GuideSpotList.vue'
import GuideHub from '@/components/guides/GuideHub.vue'
import GuideWorld from '@/components/guides/GuideWorld.vue'
import { guideBySlug, guidePath } from '@/data/guides'
import { VIEWS, inView } from '@/data/guides/baseMap'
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
// /guides/all: the map of every skill's spots together.
const isWorld = computed(() => String(route.params.skill || '').toLowerCase() === 'all')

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

// The search and "available only" boxes: they narrow the pins and the other-methods list. A step of the plan and the picked spot always stay.
const q = ref(String(route.query.q || ''))
const availableOnly = ref(route.query.open === '1')
const narrowed = computed(() => !!q.value || availableOnly.value)
const shownViews = computed(() => {
  if (!narrowed.value) return views.value
  const words = q.value.toLowerCase().split(/\s+/).filter(Boolean)
  const keep = new Set([...(plan.value.steps || []).map((s) => s.spot.id), selectedId.value])
  return views.value.filter((v) => {
    if (keep.has(v.spot.id)) return true
    const text = [v.spot.name, v.spot.region, ...v.ways.filter((w) => w.method).map((w) => w.method.name)].join(' ').toLowerCase()
    return words.every((w) => text.includes(w)) && (!availableOnly.value || v.state === 'open')
  })
})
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
// The spots that are not one of a path's best methods, the ones that can be used first.
const RANK = { open: 0, unconfirmed: 1, locked: 2 }
const others = computed(() => {
  const inPlan = new Set((plan.value.list || plan.value.steps).map((s) => s.spot.id))
  return shownViews.value.filter((v) => !inPlan.has(v.spot.id)).map((v, i) => ({ v, i })).sort((a, b) => RANK[a.v.state] - RANK[b.v.state] || a.i - b.i).map((x) => x.v)
})
const otherView = computed(() => (selectedView.value && !(plan.value.list || plan.value.steps).some((s) => s.spot.id === selectedId.value) ? selectedView.value : null))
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
watch([level, routeId, selectedId, q, availableOnly], () => {
  if (!guide.value) return
  const query = { ...route.query, level: manual ? String(level.value) : undefined, route: guide.value.routes.length ? routeId.value : undefined, spot: selectedId.value || undefined, q: q.value || undefined, open: availableOnly.value ? '1' : undefined }
  router.replace({ query })
})

watch(
  [guide, isWorld],
  ([g]) => {
    if (isWorld.value) return setPageMeta({ title: 'OSRS Training Locations Map', description: 'Every OSRS training spot from Farming, Agility, Mining, Woodcutting, Fishing, Hunter, Thieving and Runecraft on one map: search, filter by what you can use, and compare XP and GP an hour.', path: '/guides/all' })
    if (route.params.skill && !g) return router.replace('/guides')
    if (g) {
      setPageMeta({ title: g.seoTitle, description: g.seoDescription, path: guidePath(g) })
      track('guide_open', { guide: g.slug })
    } else setPageMeta({ title: 'OSRS Skill Guide Maps', description: 'Where to train each OSRS skill on a map, which spots your account can use, and what each gives at your level.', path: '/guides' })
  },
  { immediate: true },
)
</script>
