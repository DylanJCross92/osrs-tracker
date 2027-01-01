<template>
  <div class="frc">
    <header class="frc-head">
      <h1>Friends compared</h1>
      <p class="frc-lead">You and your most active friends, skill by skill.</p>
    </header>

    <div v-if="loading" class="dash-sk frc-sk" aria-busy="true" aria-label="Loading your friends">
      <p class="sk frc-sk-line">Skill and every friend's level</p>
      <p class="sk frc-sk-line">Skill and every friend's level</p>
      <p class="sk frc-sk-line">Skill and every friend's level</p>
      <p class="sk frc-sk-line">Skill and every friend's level</p>
    </div>
    <p v-else-if="failed" class="acc-empty">Could not load your friends right now. <button type="button" class="btn-text" @click="load">Try again</button></p>
    <p v-else-if="!data.me" class="acc-empty">Claim your profile first, then add friends to compare. <RouterLink :to="{ name: 'players' }">Find your profile</RouterLink></p>
    <p v-else-if="data.people.length < 2" class="acc-empty">Add a friend to compare skills with. <RouterLink :to="{ name: 'players' }">Open your Friends on the home page</RouterLink></p>

    <template v-else>
      <!-- Three things worth knowing -->
      <section v-if="spots.length" class="frc-spots" aria-label="Where you stand">
        <div v-for="s in spots" :key="s.key" class="frc-spot" :data-spot="s.key">
          <span class="frc-spot-label">{{ s.label }}</span>
          <span class="frc-spot-main">
            <img :src="skillIconSrc(s.skill)" alt="" width="22" height="22" />
            <b class="frc-spot-skill">{{ s.skill }}</b>
            <span class="frc-spot-line" :class="s.up ? 'is-up' : 'is-down'"><ArrowIcon :up="s.up" /><b>{{ gapText(s.diff) }}</b> {{ s.up ? 'ahead of' : 'behind' }} {{ s.name }}</span>
          </span>
        </div>
      </section>

      <div class="frc-bar">
        <div class="frc-modes" role="group" aria-label="What to compare">
          <button v-for="m in MODES" :key="m.key" type="button" :class="{ on: mode === m.key }" :aria-pressed="mode === m.key" :data-mode="m.key" @click="mode = m.key">{{ m.label }}</button>
        </div>
        <span v-if="data.total > data.people.length - 1" class="frc-note">Showing your {{ data.people.length - 1 }} most active of {{ data.total }} friends.</span>
      </div>

      <table class="frc-table" :style="{ '--frc-n': data.people.length }">
        <thead>
          <tr>
            <th scope="col" class="frc-skill-h">Skill</th>
            <th v-for="(p, i) in data.people" :key="p.username" scope="col" class="frc-who" :class="{ 'is-me': i === 0 }">
              <RouterLink :to="profileTo(p)">
                <span class="frc-nm">{{ i === 0 ? 'You' : p.displayName }}</span>
                <span class="frc-av"><PlayerAvatar :name="p.username" /></span>
              </RouterLink>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="r in shown" :key="r.name" :data-row="r.name" :class="{ 'is-overall': r.name === 'Overall' }">
            <th scope="row"><span class="frc-sk-name"><img v-if="r.icon" :src="r.icon" alt="" width="18" height="18" /><span v-else class="frc-ic-all" aria-hidden="true">Σ</span>{{ r.name }}</span></th>
            <td v-for="(c, i) in r.cells" :key="i" :data-label="label(i)" :class="cellClass(c, i)">
              <span class="frc-val">{{ c.text }}</span>
              <span v-if="i > 0 && c.vs && c.vs !== 'tied' && c.diff" class="frc-vs" :class="c.vs === 'ahead' ? 'is-up' : 'is-down'" :title="vsTitle(c, i)" :data-vs="c.vs"><ArrowIcon :up="c.vs === 'ahead'" /></span>
            </td>
          </tr>
        </tbody>
      </table>
    </template>
  </div>
</template>

<script setup>
import '@/assets/css/friends-compare.css'
import { computed, onMounted, ref } from 'vue'
import ArrowIcon from '@/components/friends/CompareArrow.vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import { friendsApi } from '@/api/friends'
import { useAuth } from '@/composables/useAuth'
import { SKILL_NAMES, formatXp, skillIconSrc } from '@/utils/osrsSkills'
import { compareRows, insights } from '@/utils/friendsCompare'
import { setPageMeta } from '@/utils/pageMeta'
import { track } from '@/utils/analytics'

// You and your friends in one page: a dense table, a one-line row for each skill and a column for each person, so it all fits on a page. Beside each friend's
// figure is a small arrow (green, up: you are ahead of them; red, down: they are ahead of you); nothing beside yours. Three things worth
// knowing sit above it. Reached from the Friends window.
setPageMeta({ title: 'Friends compared', description: 'You and your friends, skill by skill.', path: '/friends', noindex: true })

const MODES = [
  { key: 'level', label: 'Level' },
  { key: 'xp', label: 'XP' },
  { key: 'week', label: 'This week' },
]
const mode = ref('level')
const data = ref({ me: null, total: 0, people: [] })
const loading = ref(true)
const failed = ref(false)
const { selectedProfile } = useAuth()

async function load() {
  loading.value = true
  failed.value = false
  try {
    data.value = await friendsApi.compare(selectedProfile?.value?.username || '')
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}
onMounted(() => {
  load()
  track('friends_compare_open')
})

const profileTo = (p) => ({ name: 'playerDetail', params: { username: p.username }, query: p.mode === 'hardcore' ? { mode: 'hardcore' } : {} })
// Each person's name on a narrow screen, where the table is a list.
const label = (i) => (i === 0 ? `${data.value.people[0].displayName} (you)` : data.value.people[i].displayName)

function figure(value) {
  if (!value) return '-'
  if (mode.value === 'week') return `+${formatXp(value)}`
  if (mode.value === 'xp') return formatXp(value)
  return value.toLocaleString('en-US')
}
const gapText = (diff) => (mode.value === 'level' ? `${diff.toLocaleString('en-US')} ${diff === 1 ? 'level' : 'levels'}` : `${formatXp(diff)} XP`)
const shortGap = (diff) => (mode.value === 'level' ? diff.toLocaleString('en-US') : formatXp(diff))
function vsTitle(c, i) {
  const them = data.value.people[i].displayName
  return c.vs === 'ahead' ? `You are ahead of ${them} by ${shortGap(c.diff)}` : `${them} is ahead of you by ${shortGap(c.diff)}`
}

const rows = computed(() =>
  compareRows(data.value.people, mode.value, ['Overall', ...SKILL_NAMES]).map((r) => ({
    ...r,
    icon: r.name === 'Overall' ? '' : skillIconSrc(r.name),
    cells: r.cells.map((c) => ({ ...c, text: figure(c.value) })),
  })),
)
// Overall on top, then the skills in the game's order.
const shown = computed(() => rows.value)
const cellClass = (c, i) => ({ 'is-me': i === 0, 'is-best': c.best, 'is-none': !c.value, 'is-gain': mode.value === 'week' && c.value > 0 })

const spots = computed(() => {
  const found = insights(rows.value)
  const one = (key, label, s, up) => (s ? { key, label, skill: s.skill, diff: s.diff, up, name: data.value.people[s.friend].displayName } : null)
  return [one('closest', 'Closest to overtaking', found.closest, false), one('strongest', 'Your biggest lead', found.strongest, true), one('furthest', 'Furthest behind', found.furthest, false)].filter(Boolean)
})
</script>
