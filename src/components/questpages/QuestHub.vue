<template>
  <div class="calc-dir planner tr qpg">
    <nav class="qpg-crumbs" aria-label="Breadcrumb">
      <RouterLink to="/quests">Quests</RouterLink><span aria-hidden="true">/</span>
      <template v-if="kind === 'skill'"><RouterLink to="/quests/xp">XP rewards</RouterLink><span aria-hidden="true">/</span></template>
      <span aria-current="page">{{ kind === 'skill' ? hub.skill : hub.h1 }}</span>
    </nav>

    <header class="tr-head">
      <h1>
        <img v-if="kind === 'skill'" :src="skillIconSrc(hub.skill)" alt="" width="32" height="32" />
        {{ hub.h1 }}
      </h1>
      <p class="calc-lead">{{ hub.lead }}</p>
    </header>

    <!-- One skill: every quest that gives it XP -->
    <section v-if="kind === 'skill'" class="tr-sec" aria-labelledby="qpg-list">
      <h2 id="qpg-list">Every quest, biggest reward first</h2>
      <ol class="qpg-rows">
        <li v-for="r in hub.rows" :key="r.name">
          <RouterLink :to="r.path">{{ r.name }}</RouterLink>
          <span class="qpg-xp">{{ r.xpText }}</span>
          <span class="qpg-time">{{ r.timeText }}</span>
          <span class="qpg-sub">{{ rowSub(r) }}</span>
        </li>
      </ol>
      <p class="planner-hint">The time on the right is the quest alone, on a first run. "In all" adds the quests it needs first. A quest's page shows what its XP is worth in training time.</p>
    </section>

    <!-- The skills, and the lamps -->
    <template v-else-if="kind === 'xp'">
      <section class="tr-sec" aria-labelledby="qpg-skills">
        <h2 id="qpg-skills">Pick a skill</h2>
        <ul class="tr-skills">
          <li v-for="s in hub.skills" :key="s.path">
            <RouterLink :to="s.path">
              <img :src="skillIconSrc(s.skill)" alt="" width="24" height="24" />
              <span>{{ s.skill }}<small>{{ s.count }} quests · <b class="qpg-gain">+{{ formatNum(s.total) }} XP</b></small></span>
            </RouterLink>
          </li>
        </ul>
      </section>
      <section class="tr-sec" aria-labelledby="qpg-lamps">
        <h2 id="qpg-lamps">Quests that give XP lamps</h2>
        <p>These let you choose the skill, so they are the best XP for the skill you most want to train.</p>
        <ol class="qpg-rows">
          <li v-for="l in hub.lamps" :key="l.name">
            <RouterLink :to="l.path">{{ l.name }}</RouterLink><span class="qpg-time">{{ l.timeText }}</span>
            <span class="qpg-sub">{{ l.lamps }}</span>
          </li>
        </ol>
      </section>
    </template>

    <!-- Every quest -->
    <template v-else>
      <div class="qpg-find">
        <label class="qpg-search">
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
          <input v-model="search" type="search" placeholder="Search quests or a skill, like mining" aria-label="Search quests" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" data-1p-ignore data-lpignore="true" />
        </label>
        <p class="qpg-count" role="status">{{ search.trim() ? `${shown} of ${total} quests` : '' }}</p>
      </div>
      <p v-if="search.trim() && !shown" class="qpg-none">No quest matches "{{ search.trim() }}". Try a skill, like mining, or part of a name.</p>
      <section v-for="g in groups" :key="g.difficulty" class="tr-sec">
        <h2>{{ g.difficulty }} <small class="qpg-dim">{{ g.rows.length }}</small></h2>
        <ol class="qpg-rows">
          <li v-for="r in g.rows" :key="r.name">
            <RouterLink :to="r.path">{{ r.name }}</RouterLink>
            <span class="qpg-xp">{{ r.xpText }}</span>
            <span class="qpg-time">{{ r.timeText }}</span>
            <span class="qpg-sub">{{ allSub(r) }}</span>
          </li>
        </ol>
      </section>
    </template>

    <section class="tr-sec" aria-label="More">
      <p>
        <RouterLink to="/quests">Track your own quests</RouterLink> ·
        <RouterLink v-if="kind !== 'xp'" to="/quests/xp">Quest XP by skill</RouterLink><span v-if="kind !== 'xp' && kind !== 'all'"> · </span>
        <RouterLink v-if="kind !== 'all'" to="/quests/all">Every quest</RouterLink> ·
        <RouterLink to="/planner">Account Planner</RouterLink>
      </p>
    </section>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { formatNum } from '@/utils/planner'
import { skillIconSrc } from '@/utils/osrsSkills'

const props = defineProps({ hub: { type: Object, required: true }, kind: { type: String, required: true } })

// The quest list can be searched by name or by a skill (it asks for it or pays XP in it); groups with nothing left are hidden.
const search = ref('')
const words = computed(() => search.value.toLowerCase().replace(/['\u2019]/g, '').split(/\s+/).filter(Boolean))
const clean = (s) => s.replace(/['\u2019]/g, '')
const groups = computed(() => {
  if (props.kind !== 'all' || !words.value.length) return props.hub.groups || []
  return props.hub.groups.map((g) => ({ ...g, rows: g.rows.filter((r) => words.value.every((w) => clean(r.search).includes(w))) })).filter((g) => g.rows.length)
})
const shown = computed(() => groups.value.reduce((n, g) => n + g.rows.length, 0))
const total = computed(() => (props.hub.groups || []).reduce((n, g) => n + g.rows.length, 0))

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`
const rowSub = (r) => [r.needs ? `Needs ${r.needs}` : 'No skill levels needed', r.firsts ? `${plural(r.firsts, 'quest')} first, ${r.chainTimeText} in all` : '', r.perHour ? `${formatNum(r.perHour)} XP an hour in all` : ''].filter(Boolean).join(' · ')
const allSub = (r) => [r.length, r.members ? '' : 'Free to play', r.qp ? `${plural(r.qp, 'quest point')}` : '', r.needs ? `Needs ${r.needs}` : ''].filter(Boolean).join(' · ')
</script>
