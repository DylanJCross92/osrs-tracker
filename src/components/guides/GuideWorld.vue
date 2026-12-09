<template>
  <div class="gv">
    <nav class="calc-crumbs" aria-label="Breadcrumb"><RouterLink to="/guides">Guides</RouterLink> <span aria-hidden="true">/</span> <span>All locations</span></nav>
    <div class="gd-top">
      <h1 class="gd-title">OSRS training <span class="gd-accent">locations</span> map</h1>
      <GuideWho />
    </div>

    <!-- Filters: every one narrows the list and the map together -->
    <form class="gv-filters" role="search" @submit.prevent>
      <label class="gv-search">
        <span class="gv-sr">Search locations or methods</span>
        <input v-model.trim="query" type="search" placeholder="Search a location or method" autocomplete="off" />
      </label>
      <label class="gv-check" title="Only the spots you can use right now. Spots that need something you have not confirmed are left out."><input v-model="availableOnly" type="checkbox" /> Available only</label>
      <label class="gv-select">
        <span>Intensity</span>
        <select v-model="intensity"><option value="">Any</option><option v-for="i in INTENSITIES" :key="i" :value="i">{{ i }}</option></select>
      </label>
      <label class="gv-select">
        <span>Sort by</span>
        <select v-model="sort"><option value="state">Open first</option><option value="xp">XP/hr</option><option value="gp">GP/hr</option><option value="name">Name</option></select>
      </label>
    </form>
    <div class="gv-layers" role="group" aria-label="Skills on the map">
      <button v-for="g in GUIDES" :key="g.slug" type="button" :class="{ on: layers.has(g.slug) }" :aria-pressed="layers.has(g.slug)" :style="{ '--accent': g.accent }" @click="toggle(g.slug)">
        <img :src="skillIconSrc(g.skill)" alt="" width="16" height="16" />{{ g.skill }}
      </button>
    </div>

    <div class="gv-switch" role="group" aria-label="Show the list or the map">
      <button type="button" :class="{ on: pane === 'list' }" :aria-pressed="pane === 'list'" @click="pane = 'list'">List</button>
      <button type="button" :class="{ on: pane === 'map' }" :aria-pressed="pane === 'map'" @click="pane = 'map'">Map</button>
    </div>

    <p class="gv-count" aria-live="polite">{{ rows.length }} of {{ entries.length }} locations<template v-if="rows.length !== entries.length"> match</template></p>

    <div class="gv-body">
      <section class="gv-list" :class="{ 'is-hidden': pane !== 'list' }" aria-label="Locations">
        <p v-if="!rows.length" class="gv-empty">
          No locations match. <button type="button" class="gv-link" @click="clear">Clear the filters</button>
        </p>
        <ul v-else>
          <li v-for="r in rows" :key="r.key">
            <button type="button" class="gv-row" :class="[`is-${r.v.state}`, { on: r.key === selectedKey }]" :aria-pressed="r.key === selectedKey" @click="select(r.key)">
              <span class="gd-row-dot" aria-hidden="true" />
              <span class="gv-row-main">
                <b>{{ r.v.spot.name }}</b>
                <small>{{ r.guide.skill }} · {{ r.v.spot.region }}</small>
              </span>
              <span class="gv-row-state">
                <span>{{ stateText(r.v) }}</span>
                <small v-if="r.xp">{{ formatNum(r.xp) }} XP/hr</small>
              </span>
            </button>
          </li>
        </ul>
      </section>

      <div class="gv-mapcol" :class="{ 'is-hidden': pane !== 'map' }">
        <GuideMap :views="mapViews" :selected="selectedKey" :best-ids="bestIds" focus="all" :draw-line="false" @select="select" />
        <p class="gd-legend">
          <span><i class="gd-key is-open" aria-hidden="true" />You can use it</span>
          <span><i class="gd-key is-unconfirmed" aria-hidden="true" />Check what it needs</span>
          <span><i class="gd-key is-locked" aria-hidden="true" />Not open yet</span>
          <span v-if="bestIds.length"><i class="gd-key is-best" aria-hidden="true" />Best for you</span>
        </p>
        <p class="gd-fine gd-credit">Drag the map to move it, and use + and − to zoom. The map is the game's own, from the OSRS Wiki; pins are placed by hand, so they are close rather than exact.</p>
      </div>
    </div>

    <!-- The picked location in full, under the map and list (the bottom of the page on a phone) -->
    <div v-if="selected" ref="detailEl" class="gv-detail">
      <p class="gv-detail-skill"><img :src="skillIconSrc(selected.guide.skill)" alt="" width="18" height="18" />{{ selected.guide.skill }} <RouterLink :to="{ path: guidePath(selected.guide), query: { spot: selected.v.spot.id } }">Open the {{ selected.guide.skill }} guide →</RouterLink></p>
      <GuideSpotDetail :view="selected.v" :level="selected.level || 1" />
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, provide, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import GuideMap from '@/components/guides/GuideMap.vue'
import GuideSpotDetail from '@/components/guides/GuideSpotDetail.vue'
import GuideWho from '@/components/guides/GuideWho.vue'
import { GUIDES, guidePath } from '@/data/guides'
import { LOCKED, OPEN, levelOf, spotViews } from '@/utils/guides'
import { recommendFor } from '@/utils/guideHub'
import { rateAt } from '@/utils/methodRates'
import { gpPerHourAt } from '@/utils/methodPricing'
import { formatNum } from '@/utils/planner'
import { skillIconSrc } from '@/utils/osrsSkills'
import { track } from '@/utils/analytics'
import { useRequirements } from '@/composables/useRequirements'
import { plannerRequirementContext } from '@/composables/plannerRequirementContext'
import { useTrackerPlayer } from '@/composables/useTrackerPlayer'
import '@/assets/css/requirements.css'

// Every spot of every guide on one map. The guides' own data and the planner's rules decide what is open; the layers, search and filters only choose what to show.
const route = useRoute()
const router = useRouter()
const tracker = useTrackerPlayer()
const { confirmations, setCharacter } = useRequirements()
watch(() => tracker.player.value?.displayName, (n) => n && setCharacter(n), { immediate: true })
const ctx = computed(() => ({ levels: tracker.levels.value || {}, confirmations: confirmations.value }))
provide(plannerRequirementContext, ctx)

const INTENSITIES = ['AFK', 'Low', 'Medium', 'High']
// Everything starts in the address, so a filtered view can be linked.
const query = ref(String(route.query.q || ''))
const availableOnly = ref(route.query.open === '1')
const intensity = ref(INTENSITIES.includes(route.query.intensity) ? route.query.intensity : '')
const sort = ref(['state', 'xp', 'gp', 'name'].includes(route.query.sort) ? route.query.sort : 'state')
const fromLayers = String(route.query.skills || '').split(',').filter((s) => GUIDES.some((g) => g.slug === s))
const layers = ref(new Set(fromLayers.length ? fromLayers : GUIDES.map((g) => g.slug)))
const pane = ref('list')
const selectedKey = ref(String(route.query.spot || ''))

const clamp = (m, level) => Math.min(Math.max(level, m.minLevel), m.maxLevel ?? 99)
// A key is "skill:spot", since two guides may use the same spot id.
const keyOf = (g, spot) => `${g.slug}:${spot.id}`
const entries = computed(() =>
  GUIDES.flatMap((guide) => {
    const level = levelOf(guide, ctx.value)
    return spotViews(guide, ctx.value).map((v) => {
      const ways = v.ways.filter((w) => w.method && w.state !== LOCKED)
      const all = v.ways.filter((w) => w.method)
      const at = (m) => clamp(m, level || 1)
      return {
        key: keyOf(guide, v.spot),
        guide,
        level,
        v,
        xp: ways.length ? Math.max(...ways.map((w) => rateAt(w.method, at(w.method)))) : 0,
        gp: ways.length ? Math.max(...ways.map((w) => gpPerHourAt(w.method, at(w.method)) ?? -Infinity)) : -Infinity,
        intensities: new Set(all.map((w) => w.method.intensity)),
        text: [v.spot.name, v.spot.region, guide.skill, ...all.map((w) => w.method.name)].join(' ').toLowerCase(),
      }
    })
  }),
)

const ORDER = { open: 0, unconfirmed: 1, locked: 2 }
const rows = computed(() => {
  const q = query.value.toLowerCase()
  const list = entries.value.filter((e) => layers.value.has(e.guide.slug) && (!q || q.split(/\s+/).every((w) => e.text.includes(w))) && (!availableOnly.value || e.v.state === OPEN) && (!intensity.value || e.intensities.has(intensity.value)))
  const by = {
    state: (a, b) => ORDER[a.v.state] - ORDER[b.v.state],
    xp: (a, b) => b.xp - a.xp,
    gp: (a, b) => b.gp - a.gp,
    name: (a, b) => a.v.spot.name.localeCompare(b.v.spot.name),
  }[sort.value]
  // Ties keep the guides' own order, so the list does not shuffle as filters change.
  return list.map((e, i) => ({ e, i })).sort((a, b) => by(a.e, b.e) || a.i - b.i).map((x) => x.e)
})
// The map shows the same rows, with each pin keyed the same way (a pin's id is the key, so two guides' ids cannot clash).
const mapViews = computed(() => rows.value.map((r) => ({ ...r.v, spot: { ...r.v.spot, id: r.key, accent: r.guide.accent } })))
const selected = computed(() => entries.value.find((e) => e.key === selectedKey.value) || null)
// The best place for each skill the player has a level in.
const bestIds = computed(() => (tracker.player.value ? GUIDES.map((g) => { const r = recommendFor(g, ctx.value); return r ? `${g.slug}:${r.spotId}` : '' }).filter(Boolean) : []))

const stateText = (v) => (v.state === OPEN ? 'Available' : v.state === LOCKED ? `Needs ${v.items.find((i) => i.status === 'unmet')?.req.label || 'more'}` : 'Check what it needs')
const detailEl = ref(null)
function select(key) {
  selectedKey.value = selectedKey.value === key ? '' : key
  if (selectedKey.value) {
    track('guide_spot_select', { guide: selected.value?.guide.slug, spot: selected.value?.v.spot.id, from: 'world' })
    nextTick(() => detailEl.value?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' }))
  }
}
function toggle(slug) {
  const next = new Set(layers.value)
  if (next.has(slug)) next.delete(slug)
  else next.add(slug)
  layers.value = next
}
function clear() {
  query.value = ''
  availableOnly.value = false
  intensity.value = ''
  layers.value = new Set(GUIDES.map((g) => g.slug))
}

// A filter used is an action (the page opening by itself is not): counted once per change of the filter, not on every key.
let filterTimer = 0
watch([query, availableOnly, intensity, sort, layers], () => {
  clearTimeout(filterTimer)
  filterTimer = setTimeout(() => track('guide_world_filter', { open: availableOnly.value, intensity: intensity.value || undefined, search: !!query.value, layers: layers.value.size }), 800)
})
watch([query, availableOnly, intensity, sort, layers, selectedKey], () => {
  const all = layers.value.size === GUIDES.length
  router.replace({ query: { q: query.value || undefined, open: availableOnly.value ? '1' : undefined, intensity: intensity.value || undefined, sort: sort.value !== 'state' ? sort.value : undefined, skills: all ? undefined : [...layers.value].join(',') || undefined, spot: selectedKey.value || undefined } })
})
</script>
