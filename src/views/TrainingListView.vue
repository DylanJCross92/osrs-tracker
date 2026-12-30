<template>
  <div class="calc-dir planner tr">
    <header class="tr-head">
      <nav v-if="page.kind === 'topic'" class="calc-crumbs" aria-label="Breadcrumb"><RouterLink to="/afk">AFK training</RouterLink> <span aria-hidden="true">/</span> <span>{{ page.label.replace('AFK ', '') }}</span></nav>
      <h1>{{ page.h1 }}</h1>
      <p class="calc-lead">{{ page.intro }}</p>
    </header>

    <nav class="tr-jump" aria-label="AFK guides and money making">
      <RouterLink v-for="l in others" :key="l.path" :to="l.path">{{ l.label }}</RouterLink>
    </nav>

    <section class="tr-sec" aria-labelledby="tr-list-h">
      <h2 id="tr-list-h">{{ page.kind === 'money' ? 'Ranked by gp an hour' : 'AFK methods' }}</h2>
      <div class="tr-filters">
        <label v-if="skills.length > 1">
          <span>Skill</span>
          <select v-model="skill"><option value="">All skills</option><option v-for="s in skills" :key="s" :value="s">{{ s }}</option></select>
        </label>
        <label><span>Your level</span><NumberInput v-model="level" :min="1" :max="99" allow-empty /></label>
        <label v-if="page.kind === 'money'" class="tr-check"><input v-model="afkOnly" type="checkbox" /> <span>AFK only</span></label>
      </div>
      <p class="planner-hint" role="status">Showing {{ rows.length }} of {{ page.rows.length }} methods.</p>
      <table class="planner-table tr-table">
        <thead>
          <tr>
            <th v-for="c in COLUMNS" :key="c.key" :class="c.cls" :aria-sort="sort === c.key ? (dir > 0 ? 'ascending' : 'descending') : 'none'">
              <button type="button" @click="toggleSort(c.key)">{{ c.label }}<span aria-hidden="true">{{ sort === c.key ? (dir > 0 ? ' ▲' : ' ▼') : '' }}</span></button>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in rows" :key="r.key">
            <td class="tr-name"><RouterLink :to="r.path">{{ r.name }}</RouterLink><small v-if="r.needs">Needs {{ r.needs }}</small></td>
            <td data-label="Skill">{{ r.skill }}</td>
            <td data-label="Levels">{{ r.levels }}</td>
            <td class="num" data-label="XP/h">{{ r.rateText }}</td>
            <td class="num" data-label="GP/h">{{ r.gpText }}</td>
            <td data-label="Effort">{{ r.intensity }}</td>
          </tr>
        </tbody>
      </table>
      <p v-if="!rows.length" class="empty-hint">No method matches. <button class="btn-text" type="button" @click="reset">Show them all</button></p>
    </section>

    <section v-if="page.low.length" class="tr-sec" aria-labelledby="tr-low-h">
      <h2 id="tr-low-h">Low effort, if you can click more often</h2>
      <ul class="tr-list">
        <li v-for="r in page.low" :key="r.key"><RouterLink :to="r.path"><span>{{ r.name }}</span><small>Levels {{ r.levels }} · {{ r.rateText }} XP/h · {{ r.gpText }}</small></RouterLink></li>
      </ul>
    </section>

    <section class="tr-sec" aria-labelledby="tr-faq-h">
      <h2 id="tr-faq-h">Common questions</h2>
      <template v-for="f in page.faq" :key="f.q">
        <h3>{{ f.q }}</h3>
        <p>{{ f.a }}</p>
      </template>
    </section>

    <section class="tr-sec tr-about">
      <p>{{ RATE_NOTE }}</p>
      <p><RouterLink to="/methods">All training methods</RouterLink> · <RouterLink to="/planner">Account Planner</RouterLink></p>
    </section>
  </div>
</template>

<script setup>
import '@/assets/css/shared-planner+player-detail+3more.css'
import '@/assets/css/shared-item+planner+4more.css'
import '@/assets/css/planner+skill-calculator+skill-goal.css'
import '@/assets/css/shared-dashboard+planner+4more.css'
import '@/assets/css/skill-calculator+skill-goal.css'
import '@/assets/css/training.css'
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import NumberInput from '@/components/NumberInput.vue'
import { allTrainingLists, AFK_PATH } from '@/data/trainingLists'
import { RATE_NOTE } from '@/data/methodPages'
import { useLivePrices } from '@/composables/useLivePrices'
import { setPageMeta } from '@/utils/pageMeta'
import { trackGuide } from '@/utils/guideTrack'

const route = useRoute()
const router = useRouter()
useLivePrices()

// Worked out again when live prices arrive, so the gp figures match the method pages.
const lists = computed(() => allTrainingLists())
const found = computed(() => lists.value.find((l) => l.path === (route.name === 'moneyMaking' ? '/money-making' : route.params.topic ? `${AFK_PATH}/${String(route.params.topic).toLowerCase()}` : AFK_PATH)))
// An unknown topic shows the hub while the address is put right.
const page = computed(() => found.value || lists.value[0])
const others = computed(() => lists.value.filter((l) => l.path !== page.value.path))

const skill = ref('')
const level = ref(null)
const afkOnly = ref(false)
const sort = ref('')
const dir = ref(1)
function reset() {
  skill.value = ''
  level.value = null
  afkOnly.value = false
  sort.value = ''
  dir.value = 1
}

watch(
  () => route.path,
  () => {
    if (route.name !== 'afk' && route.name !== 'moneyMaking') return
    if (!found.value) return router.replace(AFK_PATH)
    reset()
    const { title, description, path } = page.value
    setPageMeta({ title: title.replace(' | TickGains', ''), description, path })
    trackGuide('view', { template: page.value.kind === 'money' ? 'money' : 'afk', skill: page.value.slug })
  },
  { immediate: true },
)

const skills = computed(() => [...new Set(page.value.rows.map((r) => r.skill))])
const COLUMNS = [
  { key: 'name', label: 'Method' },
  { key: 'skill', label: 'Skill' },
  { key: 'level', label: 'Levels' },
  { key: 'xp', label: 'XP/h', cls: 'num' },
  { key: 'gp', label: 'GP/h', cls: 'num' },
  { key: 'effort', label: 'Effort' },
]
const VALUES = { name: (r) => r.name.toLowerCase(), skill: (r) => r.skill, level: (r) => r.minLevel, xp: (r) => r.xp, gp: (r) => r.gp ?? -Infinity, effort: (r) => ['AFK', 'Low', 'Medium', 'High'].indexOf(r.intensity) }
function toggleSort(key) {
  trackGuide('calc_used', { template: page.value.kind === 'money' ? 'money' : 'afk', skill: page.value.slug })
  if (sort.value === key) dir.value = -dir.value
  else {
    sort.value = key
    // XP and gp read best from the top.
    dir.value = key === 'xp' || key === 'gp' ? -1 : 1
  }
}
const rows = computed(() => {
  const at = level.value
  const list = page.value.rows.filter((r) => (!skill.value || r.skill === skill.value) && (!at || (r.minLevel <= at && (r.maxLevel == null || at <= r.maxLevel))) && (!afkOnly.value || r.intensity === 'AFK'))
  if (!sort.value) return list
  const value = VALUES[sort.value]
  return list.slice().sort((a, b) => {
    const x = value(a)
    const y = value(b)
    return (x < y ? -1 : x > y ? 1 : a.minLevel - b.minLevel) * dir.value
  })
})
</script>
