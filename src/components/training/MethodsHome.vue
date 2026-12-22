<template>
  <div class="calc-dir planner tr">
    <header class="tr-head">
      <h1>Find your next <span class="home-accent">training method</span></h1>
      <p class="calc-lead">{{ pages.length }} OSRS training methods across {{ hubs.length }} skills, with XP per hour, GP per hour, levels and requirements for each.</p>
      <input v-model="search" class="tr-search" type="search" placeholder="Search skills, methods or activities…" aria-label="Search training methods" autocomplete="off" @input="used" />
      <p class="tr-jump"><RouterLink to="/afk">AFK training guide</RouterLink> <RouterLink to="/money-making">Skilling money makers</RouterLink> <RouterLink to="/guides">Skill guide maps</RouterLink> <RouterLink to="/vs">Method comparisons</RouterLink></p>
    </header>

    <section v-if="term" class="tr-sec" aria-live="polite">
      <h2>Search results</h2>
      <ul v-if="results.length" class="tr-list">
        <li v-for="r in results" :key="r.path"><RouterLink :to="r.path"><span>{{ r.name }}</span><small>{{ r.note }}</small></RouterLink></li>
      </ul>
      <p v-else class="empty-hint">Nothing matches "{{ search.trim() }}". Try a skill, a monster or an item.</p>
    </section>

    <section class="tr-sec" aria-labelledby="tr-col-h">
      <h2 id="tr-col-h">Explore collections</h2>
      <div class="tr-chips" role="group" aria-label="Collections">
        <button v-for="c in collections" :key="c.id" type="button" :class="{ on: collection === c.id }" :aria-pressed="collection === c.id" @click="openCollection(c.id)">{{ c.label }}</button>
      </div>
      <template v-if="shown">
        <p class="planner-hint">{{ shown.note }}</p>
        <ul class="tr-list">
          <li v-for="r in shown.rows" :key="r.path"><RouterLink :to="r.path"><span>{{ r.name }}</span><small>{{ r.skill }} · {{ r.value }}</small></RouterLink></li>
        </ul>
      </template>
    </section>

    <section class="tr-sec" aria-labelledby="tr-skill-h">
      <h2 id="tr-skill-h">Explore by skill</h2>
      <ul class="tr-skills">
        <li v-for="h in hubs" :key="h.slug">
          <RouterLink :to="h.path">
            <img :src="skillIconSrc(h.skill)" alt="" width="24" height="24" loading="lazy" />
            <span><b>{{ h.skill }}</b><small>{{ h.methods.length }} methods</small></span>
          </RouterLink>
        </li>
      </ul>
    </section>

    <section class="tr-sec" aria-labelledby="tr-mine-h">
      <h2 id="tr-mine-h">Not sure what to train?</h2>
      <p>Load your account to see the fastest method you can start on in each skill.</p>
      <CalcPlayerLookup skill="Overall" @loaded="onPlayer" @cleared="player = null" />
      <ul v-if="mine.length" class="tr-list">
        <li v-for="m in mine" :key="m.skill">
          <RouterLink :to="m.path"><span>{{ m.skill }} {{ m.level }}: {{ m.name }}</span><small>{{ m.value }} · {{ m.status }}</small></RouterLink>
        </li>
      </ul>
      <RouterLink class="btn btn-primary tr-cta" to="/planner" @click="openPlanner">Plan it in the Account Planner →</RouterLink>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import CalcPlayerLookup from '@/components/calculators/CalcPlayerLookup.vue'
import { getMethod, methodsForSkill } from '@/data/trainingMethods'
import { hasMethodPage, methodCollections, methodPath } from '@/data/methodPages'
import { useRequirements } from '@/composables/useRequirements'
import { eligibility, pickMethods, supplyNames } from '@/utils/trainingGuide'
import { shortRate } from '@/utils/methodRates'
import { levelAtXp } from '@/utils/planner'
import { skillIconSrc } from '@/utils/osrsSkills'
import { trackGuide } from '@/utils/guideTrack'

const props = defineProps({ pages: { type: Array, required: true }, hubs: { type: Array, required: true } })
const { confirmations } = useRequirements()
const guide = { template: 'directory' }
const used = () => trackGuide('calc_used', guide)
const openPlanner = () => trackGuide('planner_open', guide)

// --- Search over method names, skills, places and what a method uses ---
const search = ref('')
const term = computed(() => search.value.trim().toLowerCase())
const searchable = computed(() =>
  props.pages.map((p) => ({
    path: p.path,
    name: p.name,
    note: `${p.skill} · ${p.levels} · ${p.rateText} XP/h`,
    text: [p.name, p.skill, ...p.places.map((x) => x.name), ...supplyNames(getMethod(p.id))].join(' ').toLowerCase(),
  })),
)
const results = computed(() => {
  const words = term.value.split(/\s+/)
  return searchable.value.filter((r) => words.every((w) => r.text.includes(w))).slice(0, 30)
})

// --- Collections, shown on this page: they are not addresses of their own ---
const collections = methodCollections()
const collection = ref('')
const shown = computed(() => collections.find((c) => c.id === collection.value) || null)
function openCollection(id) {
  used()
  collection.value = collection.value === id ? '' : id
}

// --- What the loaded account can start on ---
const player = ref(null)
function onPlayer(p) {
  player.value = p
  trackGuide('account_loaded', guide)
}
const mine = computed(() => {
  const skills = player.value?.latest?.skills
  if (!skills) return []
  const levels = Object.fromEntries(Object.entries(skills).map(([skill, s]) => [skill, levelAtXp(s.xp, true)]))
  const ctx = { levels, confirmations: confirmations.value }
  return props.hubs.flatMap((h) => {
    const level = levels[h.skill]
    if (!level || level >= 99) return []
    const pick = pickMethods(methodsForSkill(h.skill).filter(hasMethodPage), { level, ctx })[0]
    return pick ? [{ skill: h.skill, level, name: pick.method.name, path: methodPath(pick.method), value: `${shortRate(pick.rate)} XP/h`, status: eligibility(pick.method, ctx).text }] : []
  })
})

onMounted(() => trackGuide('view', guide))
</script>
