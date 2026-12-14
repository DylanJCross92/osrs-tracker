<template>
  <div class="calc-dir planner tr xt">
    <header class="tr-head">
      <h1>OSRS <span class="home-accent">XP</span> Table</h1>
      <p class="calc-lead">{{ page.lead }}</p>
    </header>

    <dl class="tr-figures tr-glance" aria-label="Key levels">
      <div v-for="k in page.keys" :key="k.level"><dt>Level {{ k.level }}</dt><dd>{{ formatNum(k.xp) }}</dd></div>
    </dl>

    <section class="card tr-calc" aria-labelledby="xt-calc-h">
      <h2 id="xt-calc-h" class="sec-title">How much XP do you still need?</h2>
      <label class="xt-skill">
        <span>Skill</span>
        <select v-model="skill" @change="onSkill"><option v-for="s in SKILL_NAMES" :key="s" :value="s">{{ s }}</option></select>
      </label>
      <CalcPlayerLookup :skill="skill" @loaded="onPlayer" @cleared="player = null" />
      <div class="xt-inputs">
        <label><span>Current level</span><NumberInput :model-value="level" :min="1" :max="126" @update:model-value="setLevel" /></label>
        <label><span>Current XP</span><NumberInput :model-value="xp" :min="0" :max="200000000" @update:model-value="setXp" /></label>
        <label><span>Target level</span><NumberInput :model-value="target" :min="1" :max="126" @update:model-value="setTarget" /></label>
      </div>
      <p class="xt-answer" role="status">
        <template v-if="needed > 0"><b>{{ formatNum(needed) }} XP</b> to go from {{ formatNum(xp) }} XP to level {{ target }}.</template>
        <template v-else>You already have the XP for level {{ target }}.</template>
      </p>
      <template v-if="needed > 0">
        <button class="btn btn-primary tr-cta" type="button" @click="openPlanner">Plan {{ skill }} to {{ target }} →</button>
        <p class="planner-hint">Free, no sign-up. The Account Planner shows the methods, hours and gp. Or try the <RouterLink :to="calcPath">{{ skill }} calculator</RouterLink>.</p>
      </template>
    </section>

    <section class="tr-sec" aria-labelledby="xt-table-h">
      <h2 id="xt-table-h">Every level from 1 to {{ MAX_VIRTUAL_LEVEL }}</h2>
      <nav class="tr-chips" aria-label="Jump to a level">
        <button v-for="j in JUMPS" :key="j" type="button" @click="jump(j)">{{ j }}</button>
        <button type="button" class="on" @click="jump(level)">Your level ({{ level }})</button>
      </nav>
      <table class="planner-table xt-table" :class="{ 'has-to-go': xp > 0 }">
        <caption class="sr-only">Experience needed for each level</caption>
        <thead><tr><th>Level</th><th class="num">Total XP</th><th class="num">To next</th><th class="num">Of level 99</th><th v-if="xp > 0" class="num">You need</th></tr></thead>
        <tbody>
          <tr v-for="r in page.rows" :id="`xp-level-${r.level}`" :key="r.level" :class="{ 'xt-key': KEY_LEVELS.has(r.level), 'xt-past': r.level > 99, 'xt-now': r.level === level, 'xt-goal': r.level === target }">
            <td>{{ r.level }}</td>
            <td class="num">{{ formatNum(r.xp) }}</td>
            <td class="num">{{ r.toNext == null ? '' : formatNum(r.toNext) }}</td>
            <td class="num">{{ r.level > 99 ? '' : `${r.pctOf99 < 10 ? r.pctOf99.toFixed(1) : Math.round(r.pctOf99)}%` }}</td>
            <td v-if="xp > 0" class="num">{{ r.xp > xp ? formatNum(r.xp - xp) : '✓' }}</td>
          </tr>
        </tbody>
      </table>
      <p class="planner-hint">Every skill uses this same table. Levels above 99 are virtual: they show on the hiscores but unlock nothing new.</p>
    </section>

    <section class="tr-sec goal-faq">
      <h2>Common questions</h2>
      <div v-for="f in page.faq" :key="f.q" class="goal-faq-item"><h3>{{ f.q }}</h3><p>{{ f.a }}</p></div>
    </section>

    <section class="tr-sec">
      <h2>How long will it take?</h2>
      <p>The same XP takes very different time in each skill. Pick a calculator for hours and gp.</p>
      <ul class="tr-skills">
        <li v-for="s in page.calculators" :key="s.path"><RouterLink :to="s.path"><img :src="skillIconSrc(s.name)" alt="" width="24" height="24" /><span>{{ s.name }}</span></RouterLink></li>
      </ul>
      <p>Planning a whole account? See the <RouterLink to="/plans">plan guides</RouterLink>, such as the <RouterLink to="/plans/max-cape">max cape plan</RouterLink>.</p>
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
import '@/assets/css/xp-table.css'
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import NumberInput from '@/components/NumberInput.vue'
import CalcPlayerLookup from '@/components/calculators/CalcPlayerLookup.vue'
import { setPageMeta } from '@/utils/pageMeta'
import { buildXpTable } from '@/data/xpTable'
import { MAX_VIRTUAL_LEVEL, MAX_XP, AUTO_FAST, formatNum, levelAtXp, xpAtLevel } from '@/utils/planner'
import { SKILL_NAMES, skillIconSrc } from '@/utils/osrsSkills'
import { addGoalToPlan } from '@/utils/addGoalToPlan'
import { trackGuide } from '@/utils/guideTrack'

const page = buildXpTable()
setPageMeta({ title: page.title.replace(' | TickGains', ''), description: page.description, path: page.path })

const KEY_LEVELS = new Set([50, 70, 80, 90, 92, 99, 126])
const JUMPS = [1, 30, 50, 70, 90, 99, 126]
const router = useRouter()
const guide = () => ({ template: 'xptable', skill: skill.value })

const skill = ref('Attack')
const player = ref(null)
const xp = ref(0)
const target = ref(99)
const level = computed(() => levelAtXp(xp.value, true))
const needed = computed(() => Math.max(Math.min(xpAtLevel(target.value), MAX_XP) - xp.value, 0))
const calcPath = computed(() => page.calculators.find((c) => c.name === skill.value)?.path || '/calculators')

// Their XP in the chosen skill, and a target still ahead of it.
function fill() {
  const theirs = player.value?.latest?.skills?.[skill.value]?.xp
  if (theirs == null) return
  xp.value = theirs
  if (xpAtLevel(target.value) <= theirs) target.value = level.value < 99 ? 99 : Math.min(level.value + 1, 126)
}
function onPlayer(p) {
  player.value = p
  fill()
  trackGuide('account_loaded', { template: 'xptable' })
}
function onSkill() {
  fill()
  trackGuide('calc_used', { template: 'xptable' })
}
const used = () => trackGuide('calc_used', { template: 'xptable' })
function setLevel(v) {
  if (v == null) return
  xp.value = xpAtLevel(Math.min(Math.max(v, 1), 126))
  used()
}
function setXp(v) {
  if (v == null) return
  xp.value = Math.min(Math.max(v, 0), MAX_XP)
  used()
}
function setTarget(v) {
  if (v == null) return
  target.value = Math.min(Math.max(v, 1), 126)
  used()
}
function jump(l) {
  document.getElementById(`xp-level-${l}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}
function openPlanner() {
  trackGuide('planner_open', { template: 'xptable' })
  router.push(addGoalToPlan({ goal: { skill: skill.value, currentXp: xp.value, targetXp: Math.min(xpAtLevel(target.value), MAX_XP), methodId: AUTO_FAST }, username: player.value?.username || '' }))
}

onMounted(() => trackGuide('view', { template: 'xptable' }))
</script>
